const mongoose = require("mongoose");
const Expense = require("../models/expense.model");
const Group = require("../models/group.model");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { calculateSplits, roundMoney } = require("../utils/debtSimplifier");
const { DEFAULT_BUDGETS, EXPENSE_CATEGORIES } = require("../utils/constants");

function escapeCsvCell(value) {
    const str = String(value ?? "");
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
}

async function getUserGroupIds(userId) {
    const groups = await Group.find({ "members.user": userId }).select("_id").lean();
    return groups.map((g) => g._id);
}

function buildTenantFilter(userId, groupIds) {
    const clauses = [
        { paidBy: userId },
        { "splits.user": userId },
        { settlementTo: userId }
    ];
    if (groupIds.length > 0) {
        clauses.push({ group: { $in: groupIds } });
    }
    return { $or: clauses };
}

exports.listExpenses = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const groupIds = await getUserGroupIds(userId);
    const { group, category, search, includeSettlements = "true", limit = "100" } = req.query;

    const filter = buildTenantFilter(userId, groupIds);

    if (group) {
        if (!mongoose.isValidObjectId(group)) throw ApiError.badRequest("Invalid group id");
        if (!groupIds.some((gid) => String(gid) === String(group))) {
            throw ApiError.forbidden("You do not have access to this group");
        }
        filter.group = new mongoose.Types.ObjectId(group);
    }

    if (category && EXPENSE_CATEGORIES.includes(category)) {
        filter.category = category;
    }

    if (includeSettlements === "false") {
        filter.isSettlement = false;
    }

    if (search && String(search).trim()) {
        const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$and = [
            {
                $or: [
                    { title: { $regex: escaped, $options: "i" } },
                    { vendor: { $regex: escaped, $options: "i" } },
                    { notes: { $regex: escaped, $options: "i" } }
                ]
            }
        ];
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);

    const expenses = await Expense.find(filter)
        .populate("paidBy", "username email")
        .populate("settlementTo", "username email")
        .populate("group", "name inviteCode")
        .populate("splits.user", "username email")
        .sort({ date: -1, createdAt: -1 })
        .limit(parsedLimit)
        .lean();

    return new ApiResponse(200, "Expenses fetched", { expenses }).send(res);
});

exports.createExpense = asyncHandler(async (req, res) => {
    const {
        title,
        vendor,
        amount,
        taxAmount,
        category,
        date,
        paidBy,
        group: groupId,
        splitMode,
        splits,
        receiptItems,
        receiptScanned,
        notes
    } = req.body;

    const currentUserId = String(req.user._id);
    let payerId = paidBy || currentUserId;
    let computedSplits = [];

    if (groupId) {
        const group = await Group.findById(groupId).lean();
        if (!group) throw ApiError.notFound("Group not found");

        const memberIds = new Set(group.members.map((m) => String(m.user)));
        if (!memberIds.has(currentUserId)) {
            throw ApiError.forbidden("You are not a member of this group");
        }
        if (!memberIds.has(String(payerId))) {
            throw ApiError.badRequest("Payer must be a member of the group");
        }

        const participants =
            splits && splits.length > 0
                ? splits
                : Array.from(memberIds).map((id) => ({ user: id }));

        for (const p of participants) {
            if (!memberIds.has(String(p.user))) {
                throw ApiError.badRequest("All split participants must belong to the group");
            }
        }

        try {
            computedSplits = calculateSplits({
                totalAmount: amount,
                splitMode,
                participants
            });
        } catch (err) {
            throw ApiError.badRequest(err.message);
        }
    } else {
        payerId = currentUserId;
        computedSplits = [
            { user: currentUserId, amount: roundMoney(amount), percentage: 100, shares: 1 }
        ];
    }

    const parsedDate = date ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
        throw ApiError.badRequest("Invalid expense date");
    }

    const expense = await Expense.create({
        title,
        vendor: vendor || title,
        amount: roundMoney(amount),
        taxAmount: roundMoney(taxAmount || 0),
        category,
        date: parsedDate,
        paidBy: payerId,
        group: groupId || null,
        splitMode: groupId ? splitMode : "equal",
        splits: computedSplits,
        isSettlement: false,
        receiptItems,
        receiptScanned: Boolean(receiptScanned),
        notes
    });

    await expense.populate([
        { path: "paidBy", select: "username email" },
        { path: "group", select: "name inviteCode" },
        { path: "splits.user", select: "username email" }
    ]);

    return new ApiResponse(201, "Expense created", { expense }).send(res);
});

exports.settleExpense = asyncHandler(async (req, res) => {
    const { group: groupId, fromUser, toUser, amount, notes } = req.body;

    const group = await Group.findById(groupId).lean();
    if (!group) throw ApiError.notFound("Group not found");

    const memberIds = new Set(group.members.map((m) => String(m.user)));
    if (!memberIds.has(String(req.user._id))) {
        throw ApiError.forbidden("You do not have access to this group");
    }
    if (!memberIds.has(fromUser) || !memberIds.has(toUser)) {
        throw ApiError.badRequest("Both users must be members of the group");
    }

    const settlement = await Expense.create({
        title: "Settlement payment",
        vendor: "Settlement",
        amount: roundMoney(amount),
        category: "Other",
        date: new Date(),
        paidBy: fromUser,
        settlementTo: toUser,
        group: groupId,
        isSettlement: true,
        notes
    });

    await settlement.populate([
        { path: "paidBy", select: "username email" },
        { path: "settlementTo", select: "username email" },
        { path: "group", select: "name inviteCode" }
    ]);

    return new ApiResponse(201, "Settlement recorded", { expense: settlement }).send(res);
});

exports.deleteExpense = asyncHandler(async (req, res) => {
    const expense = await Expense.findById(req.params.id);
    if (!expense) throw ApiError.notFound("Expense not found");

    const userId = String(req.user._id);
    let canDelete = String(expense.paidBy) === userId;

    if (!canDelete && expense.group) {
        const group = await Group.findById(expense.group).lean();
        const role = group?.members?.find((m) => String(m.user) === userId)?.role;
        canDelete = role === "admin";
    }

    if (!canDelete) {
        throw ApiError.forbidden("You can only delete your own expenses or as group admin");
    }

    await Expense.findByIdAndDelete(expense._id);
    return new ApiResponse(200, "Expense deleted").send(res);
});

exports.getAnalytics = asyncHandler(async (req, res) => {
    const userId = new mongoose.Types.ObjectId(req.user._id);
    const userIdStr = String(userId);
    const groupIds = await getUserGroupIds(userId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    // Strictly multi-tenant scoped: only expenses involving the user or their groups
    const scopedMatch = {
        ...buildTenantFilter(userId, groupIds),
        isSettlement: false,
        date: { $gte: sixMonthsAgo, $lte: endOfMonth }
    };

    const userExpenses = await Expense.find(scopedMatch)
        .select("amount category date paidBy splits group isSettlement")
        .lean();

    const categoryTotals = {};
    for (const cat of EXPENSE_CATEGORIES) categoryTotals[cat] = 0;

    const monthlyMap = new Map();
    const monthLabels = [];
    for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleString("en-US", { month: "short" });
        monthlyMap.set(key, { key, month: label, spent: 0 });
        monthLabels.push(key);
    }

    let currentMonthSpend = 0;
    let totalOwedToYou = 0;
    let totalYouOwe = 0;

    for (const exp of userExpenses) {
        const expDate = new Date(exp.date);
        const monthKey = `${expDate.getFullYear()}-${String(expDate.getMonth() + 1).padStart(2, "0")}`;

        // Personal share of this expense
        let userShare = 0;
        const mySplit = (exp.splits || []).find((s) => String(s.user) === userIdStr);
        if (mySplit) {
            userShare = Number(mySplit.amount) || 0;
        } else if (!exp.group && String(exp.paidBy) === userIdStr) {
            userShare = Number(exp.amount) || 0;
        }

        if (monthlyMap.has(monthKey)) {
            monthlyMap.get(monthKey).spent = roundMoney(monthlyMap.get(monthKey).spent + userShare);
        }

        if (expDate >= startOfMonth && expDate <= endOfMonth && userShare > 0) {
            currentMonthSpend = roundMoney(currentMonthSpend + userShare);
            const cat = EXPENSE_CATEGORIES.includes(exp.category) ? exp.category : "Other";
            categoryTotals[cat] = roundMoney((categoryTotals[cat] || 0) + userShare);
        }
    }

    // Compute accurate net owed/owing across all active groups (including settlements)
    if (groupIds.length > 0) {
        const groupExpenses = await Expense.find({ group: { $in: groupIds } })
            .select("group amount paidBy splits isSettlement settlementTo")
            .lean();

        const perGroup = new Map();
        for (const ge of groupExpenses) {
            const gid = String(ge.group);
            if (!perGroup.has(gid)) perGroup.set(gid, []);
            perGroup.get(gid).push(ge);
        }

        for (const gList of perGroup.values()) {
            let myNet = 0;
            for (const ge of gList) {
                const payerId = String(ge.paidBy);
                const amt = Number(ge.amount) || 0;
                if (ge.isSettlement && ge.settlementTo) {
                    if (payerId === userIdStr) myNet += amt;
                    if (String(ge.settlementTo) === userIdStr) myNet -= amt;
                } else {
                    if (payerId === userIdStr) myNet += amt;
                    const mySplit = (ge.splits || []).find((s) => String(s.user) === userIdStr);
                    if (mySplit) myNet -= Number(mySplit.amount) || 0;
                }
            }
            myNet = roundMoney(myNet);
            if (myNet > 0.01) totalOwedToYou = roundMoney(totalOwedToYou + myNet);
            else if (myNet < -0.01) totalYouOwe = roundMoney(totalYouOwe + Math.abs(myNet));
        }
    }

    const userBudgets =
        req.user.monthlyBudgets instanceof Map
            ? Object.fromEntries(req.user.monthlyBudgets.entries())
            : req.user.monthlyBudgets || DEFAULT_BUDGETS;

    const budgetStatus = EXPENSE_CATEGORIES.map((category) => {
        const limit = Number(userBudgets[category] ?? DEFAULT_BUDGETS[category] ?? 0);
        const spent = roundMoney(categoryTotals[category] || 0);
        const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const alert = percent >= 90 ? "critical" : percent >= 70 ? "warning" : "ok";
        return { category, limit, spent, percent, alert };
    });

    const categoryBreakdown = Object.entries(categoryTotals)
        .filter(([, value]) => value > 0)
        .map(([name, value]) => ({ name, value: roundMoney(value) }))
        .sort((a, b) => b.value - a.value);

    const monthlyTrend = monthLabels.map((k) => monthlyMap.get(k));

    return new ApiResponse(200, "Analytics fetched", {
        summary: {
            currentMonthSpend,
            totalOwedToYou,
            totalYouOwe,
            netBalance: roundMoney(totalOwedToYou - totalYouOwe),
            monthlySavingsGoal: req.user.monthlySavingsGoal ?? 10000,
            groupCount: groupIds.length
        },
        categoryBreakdown,
        budgetStatus,
        monthlyTrend
    }).send(res);
});

exports.exportCsv = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const groupIds = await getUserGroupIds(userId);
    const expenses = await Expense.find(buildTenantFilter(userId, groupIds))
        .populate("paidBy", "username email")
        .populate("group", "name")
        .sort({ date: -1 })
        .lean();

    const headers = ["Date", "Title", "Vendor", "Category", "Group", "Paid By", "Amount", "Tax", "Type", "Notes"];
    const rows = expenses.map((e) => [
        new Date(e.date).toISOString().slice(0, 10),
        e.title,
        e.vendor || "",
        e.category,
        e.group?.name || "Personal",
        e.paidBy?.username || "",
        roundMoney(e.amount).toFixed(2),
        roundMoney(e.taxAmount || 0).toFixed(2),
        e.isSettlement ? "Settlement" : "Expense",
        e.notes || ""
    ]);

    const csv = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((r) => r.map(escapeCsvCell).join(","))
    ].join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="splitflow-expenses.csv"');
    return res.status(200).send(csv);
});

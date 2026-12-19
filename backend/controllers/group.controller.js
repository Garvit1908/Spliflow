const Group = require("../models/group.model");
const Expense = require("../models/expense.model");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { generateInviteCode } = require("../utils/crypto");
const { computeNetBalances, simplifyDebts, roundMoney } = require("../utils/debtSimplifier");

function getMemberRole(group, userId) {
    const entry = group.members.find((m) => String(m.user?._id || m.user) === String(userId));
    return entry ? entry.role : null;
}

exports.listGroups = asyncHandler(async (req, res) => {
    const userId = String(req.user._id);

    const groups = await Group.find({ "members.user": req.user._id })
        .populate("members.user", "username email")
        .sort({ updatedAt: -1 })
        .lean();

    if (groups.length === 0) {
        return new ApiResponse(200, "Groups fetched", { groups: [] }).send(res);
    }

    const groupIds = groups.map((g) => g._id);
    // Single batch query — avoids N+1 queries per group
    const allExpenses = await Expense.find({ group: { $in: groupIds } })
        .select("group amount paidBy splits isSettlement settlementTo")
        .lean();

    const expensesByGroup = new Map();
    for (const exp of allExpenses) {
        const gid = String(exp.group);
        if (!expensesByGroup.has(gid)) expensesByGroup.set(gid, []);
        expensesByGroup.get(gid).push(exp);
    }

    const enriched = groups.map((group) => {
        const gid = String(group._id);
        const gExpenses = expensesByGroup.get(gid) || [];
        const memberIds = group.members.map((m) => String(m.user?._id || m.user));
        const netBalances = computeNetBalances(gExpenses, memberIds);
        const totalSpend = roundMoney(
            gExpenses.filter((e) => !e.isSettlement).reduce((acc, e) => acc + Number(e.amount || 0), 0)
        );
        const simplified = simplifyDebts(netBalances);

        return {
            ...group,
            role: getMemberRole(group, userId),
            totalSpend,
            expenseCount: gExpenses.filter((e) => !e.isSettlement).length,
            yourBalance: roundMoney(netBalances.get(userId) || 0),
            pendingSettlements: simplified.length
        };
    });

    return new ApiResponse(200, "Groups fetched", { groups: enriched }).send(res);
});

exports.createGroup = asyncHandler(async (req, res) => {
    const { name, description } = req.body;

    let inviteCode = generateInviteCode();
    let attempts = 0;
    while (attempts < 5 && (await Group.exists({ inviteCode }))) {
        inviteCode = generateInviteCode();
        attempts += 1;
    }

    const group = await Group.create({
        name,
        description,
        inviteCode,
        createdBy: req.user._id,
        members: [{ user: req.user._id, role: "admin" }]
    });

    await group.populate("members.user", "username email");

    return new ApiResponse(201, "Group created", { group }).send(res);
});

exports.joinGroup = asyncHandler(async (req, res) => {
    const { inviteCode } = req.body;

    // Atomic membership insertion prevents duplicate entries under concurrent joins
    const group = await Group.findOneAndUpdate(
        {
            inviteCode: inviteCode.toUpperCase(),
            "members.user": { $ne: req.user._id }
        },
        {
            $addToSet: {
                members: { user: req.user._id, role: "member", joinedAt: new Date() }
            }
        },
        { new: true }
    ).populate("members.user", "username email");

    if (!group) {
        const existing = await Group.findOne({ inviteCode: inviteCode.toUpperCase() }).populate(
            "members.user",
            "username email"
        );
        if (!existing) {
            throw ApiError.notFound("No group found with that invite code");
        }
        return new ApiResponse(200, "You are already a member of this group", {
            group: existing
        }).send(res);
    }

    return new ApiResponse(200, "Joined group successfully", { group }).send(res);
});

exports.getGroupDetail = asyncHandler(async (req, res) => {
    const group = await Group.findById(req.params.id)
        .populate("members.user", "username email")
        .lean();

    if (!group) throw ApiError.notFound("Group not found");

    const userId = String(req.user._id);
    const role = getMemberRole(group, userId);
    if (!role) throw ApiError.forbidden("You do not have access to this group");

    const expenses = await Expense.find({ group: group._id })
        .populate("paidBy", "username email")
        .populate("settlementTo", "username email")
        .populate("splits.user", "username email")
        .sort({ date: -1, createdAt: -1 })
        .lean();

    const userMap = new Map();
    for (const m of group.members) {
        if (m.user) {
            userMap.set(String(m.user._id), {
                id: m.user._id,
                username: m.user.username,
                email: m.user.email,
                role: m.role
            });
        }
    }

    const memberIds = Array.from(userMap.keys());
    const netMap = computeNetBalances(expenses, memberIds);

    const balances = memberIds.map((id) => ({
        user: userMap.get(id),
        balance: roundMoney(netMap.get(id) || 0)
    }));

    const simplifiedDebts = simplifyDebts(netMap).map((tx) => ({
        from: userMap.get(tx.from) || { id: tx.from, username: "Member" },
        to: userMap.get(tx.to) || { id: tx.to, username: "Member" },
        amount: tx.amount
    }));

    const totalSpend = roundMoney(
        expenses.filter((e) => !e.isSettlement).reduce((acc, e) => acc + Number(e.amount || 0), 0)
    );

    return new ApiResponse(200, "Group details fetched", {
        group: { ...group, role, totalSpend },
        expenses,
        balances,
        simplifiedDebts
    }).send(res);
});

exports.deleteGroup = asyncHandler(async (req, res) => {
    const group = await Group.findById(req.params.id);
    if (!group) throw ApiError.notFound("Group not found");

    const role = getMemberRole(group, req.user._id);
    if (role !== "admin") {
        throw ApiError.forbidden("Only group admins can delete this group");
    }

    await Expense.deleteMany({ group: group._id });
    await Group.findByIdAndDelete(group._id);

    return new ApiResponse(200, "Group deleted").send(res);
});

exports.removeMember = asyncHandler(async (req, res) => {
    const { id, memberId } = req.params;
    const group = await Group.findById(id);
    if (!group) throw ApiError.notFound("Group not found");

    const requesterId = String(req.user._id);
    const requesterRole = getMemberRole(group, requesterId);
    if (!requesterRole) throw ApiError.forbidden("You do not have access to this group");

    if (requesterId !== memberId && requesterRole !== "admin") {
        throw ApiError.forbidden("Only admins can remove other members");
    }

    const updated = await Group.findByIdAndUpdate(
        id,
        { $pull: { members: { user: memberId } } },
        { new: true }
    ).populate("members.user", "username email");

    if (!updated.members.length) {
        await Expense.deleteMany({ group: id });
        await Group.findByIdAndDelete(id);
        return new ApiResponse(200, "Last member left; group deleted").send(res);
    }

    return new ApiResponse(200, "Member removed", { group: updated }).send(res);
});

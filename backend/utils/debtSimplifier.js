const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

/**
 * Computes net balance per member from a list of group expenses and settlements.
 * Positive balance => member is owed money.
 * Negative balance => member owes money.
 *
 * @param {Array} expenses - Group expenses (including settlements)
 * @param {Array} memberIds - Optional list of member ID strings to initialize at 0
 * @returns {Map<string, number>}
 */
function computeNetBalances(expenses = [], memberIds = []) {
    const balances = new Map();

    for (const id of memberIds) {
        balances.set(String(id), 0);
    }

    for (const expense of expenses) {
        const payerId = String(expense.paidBy?._id || expense.paidBy);
        const amount = Number(expense.amount) || 0;

        if (!balances.has(payerId)) balances.set(payerId, 0);

        if (expense.isSettlement && expense.settlementTo) {
            const receiverId = String(expense.settlementTo?._id || expense.settlementTo);
            if (!balances.has(receiverId)) balances.set(receiverId, 0);
            balances.set(payerId, balances.get(payerId) + amount);
            balances.set(receiverId, balances.get(receiverId) - amount);
            continue;
        }

        balances.set(payerId, balances.get(payerId) + amount);

        const splits = Array.isArray(expense.splits) ? expense.splits : [];
        for (const split of splits) {
            const uid = String(split.user?._id || split.user);
            const share = Number(split.amount) || 0;
            if (!balances.has(uid)) balances.set(uid, 0);
            balances.set(uid, balances.get(uid) - share);
        }
    }

    for (const [uid, bal] of balances.entries()) {
        const rounded = roundMoney(bal);
        balances.set(uid, Math.abs(rounded) < 0.01 ? 0 : rounded);
    }

    return balances;
}

/**
 * Greedy minimum-cash-flow debt simplification.
 * Matches the largest debtor with the largest creditor until all balances settle.
 *
 * @param {Map<string, number>|Object} netBalances
 * @returns {Array<{ from: string, to: string, amount: number }>}
 */
function simplifyDebts(netBalances) {
    const entries = netBalances instanceof Map
        ? Array.from(netBalances.entries())
        : Object.entries(netBalances || {});

    const debtors = [];
    const creditors = [];

    for (const [userId, rawBalance] of entries) {
        const balance = roundMoney(rawBalance);
        if (balance < -0.01) {
            debtors.push({ userId: String(userId), amount: Math.abs(balance) });
        } else if (balance > 0.01) {
            creditors.push({ userId: String(userId), amount: balance });
        }
    }

    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);

    const transactions = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i];
        const creditor = creditors[j];
        const settled = roundMoney(Math.min(debtor.amount, creditor.amount));

        if (settled >= 0.01) {
            transactions.push({
                from: debtor.userId,
                to: creditor.userId,
                amount: settled
            });
        }

        debtor.amount = roundMoney(debtor.amount - settled);
        creditor.amount = roundMoney(creditor.amount - settled);

        if (debtor.amount < 0.01) i += 1;
        if (creditor.amount < 0.01) j += 1;
    }

    return transactions;
}

/**
 * Computes exact per-user split amounts for a given splitMode, distributing
 * rounding remainder cents deterministically to the first participants.
 */
function calculateSplits({ totalAmount, splitMode, participants }) {
    const total = roundMoney(totalAmount);
    if (!Array.isArray(participants) || participants.length === 0) {
        throw new Error("At least one participant is required");
    }

    const totalCents = Math.round(total * 100);

    if (splitMode === "equal") {
        const baseCents = Math.floor(totalCents / participants.length);
        let remainder = totalCents - baseCents * participants.length;
        return participants.map((p) => {
            const cents = baseCents + (remainder > 0 ? 1 : 0);
            if (remainder > 0) remainder -= 1;
            return {
                user: String(p.user),
                amount: cents / 100,
                percentage: roundMoney((cents / totalCents) * 100),
                shares: 1
            };
        });
    }

    if (splitMode === "exact") {
        const sum = roundMoney(participants.reduce((acc, p) => acc + Number(p.amount || 0), 0));
        if (Math.abs(sum - total) > 0.01) {
            throw new Error(`Exact splits sum (${sum.toFixed(2)}) must equal total (${total.toFixed(2)})`);
        }
        return participants.map((p) => ({
            user: String(p.user),
            amount: roundMoney(p.amount),
            percentage: total > 0 ? roundMoney((Number(p.amount) / total) * 100) : 0,
            shares: 0
        }));
    }

    if (splitMode === "percentage") {
        const pctSum = roundMoney(participants.reduce((acc, p) => acc + Number(p.percentage || 0), 0));
        if (Math.abs(pctSum - 100) > 0.01) {
            throw new Error(`Percentages (${pctSum.toFixed(2)}%) must sum to 100%`);
        }
        let allocatedCents = 0;
        const result = participants.map((p) => {
            const cents = Math.floor((totalCents * Number(p.percentage)) / 100);
            allocatedCents += cents;
            return {
                user: String(p.user),
                amount: cents / 100,
                percentage: roundMoney(p.percentage),
                shares: 0
            };
        });
        let remainder = totalCents - allocatedCents;
        for (let k = 0; k < result.length && remainder > 0; k += 1) {
            result[k].amount = roundMoney(result[k].amount + 0.01);
            remainder -= 1;
        }
        return result;
    }

    if (splitMode === "shares") {
        const totalShares = participants.reduce((acc, p) => acc + Number(p.shares || 0), 0);
        if (totalShares <= 0) {
            throw new Error("Total shares must be greater than zero");
        }
        let allocatedCents = 0;
        const result = participants.map((p) => {
            const shareVal = Number(p.shares || 0);
            const cents = Math.floor((totalCents * shareVal) / totalShares);
            allocatedCents += cents;
            return {
                user: String(p.user),
                amount: cents / 100,
                percentage: roundMoney((shareVal / totalShares) * 100),
                shares: shareVal
            };
        });
        let remainder = totalCents - allocatedCents;
        for (let k = 0; k < result.length && remainder > 0; k += 1) {
            result[k].amount = roundMoney(result[k].amount + 0.01);
            remainder -= 1;
        }
        return result;
    }

    throw new Error(`Unsupported split mode: ${splitMode}`);
}

module.exports = {
    roundMoney,
    computeNetBalances,
    simplifyDebts,
    calculateSplits
};

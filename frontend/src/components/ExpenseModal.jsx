import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { Modal } from "./ui/Modal";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CATEGORIES, formatMoney, getErrorMessage } from "../lib/format";

const SPLIT_MODES = [
    { key: "equal", label: "Equal" },
    { key: "exact", label: "Exact" },
    { key: "percentage", label: "Percent" },
    { key: "shares", label: "Shares" }
];

export function ExpenseModal({ open, onClose, initialDraft, onSaved }) {
    const { user } = useAuth();
    const { showToast } = useToast();

    const [groups, setGroups] = useState([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [title, setTitle] = useState("");
    const [vendor, setVendor] = useState("");
    const [amount, setAmount] = useState("");
    const [taxAmount, setTaxAmount] = useState("0");
    const [category, setCategory] = useState("Food");
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [groupId, setGroupId] = useState("");
    const [paidBy, setPaidBy] = useState("");
    const [splitMode, setSplitMode] = useState("equal");
    const [customValues, setCustomValues] = useState({});
    const [notes, setNotes] = useState("");
    const [receiptItems, setReceiptItems] = useState([]);
    const [receiptScanned, setReceiptScanned] = useState(false);

    useEffect(() => {
        if (!open) return;
        api.get("/groups")
            .then(({ data }) => setGroups(data.groups || []))
            .catch(() => setGroups([]));

        setError("");
        setTitle(initialDraft?.title || "");
        setVendor(initialDraft?.vendor || "");
        setAmount(initialDraft?.amount ? String(initialDraft.amount) : "");
        setTaxAmount(initialDraft?.taxAmount ? String(initialDraft.taxAmount) : "0");
        setCategory(initialDraft?.category || "Food");
        setDate(initialDraft?.date || new Date().toISOString().slice(0, 10));
        setGroupId(initialDraft?.group || "");
        setPaidBy(user?.id || "");
        setSplitMode("equal");
        setCustomValues({});
        setNotes(initialDraft?.notes || "");
        setReceiptItems(initialDraft?.receiptItems || []);
        setReceiptScanned(Boolean(initialDraft?.receiptScanned));
    }, [open, initialDraft, user?.id]);

    const activeGroup = useMemo(
        () => groups.find((g) => g._id === groupId) || null,
        [groups, groupId]
    );

    const members = useMemo(
        () => (activeGroup?.members || []).map((m) => m.user).filter(Boolean),
        [activeGroup]
    );

    useEffect(() => {
        if (!members.length) return;
        if (!paidBy || !members.some((m) => String(m._id) === String(paidBy))) {
            setPaidBy(String(user?.id || members[0]._id));
        }
        const defaults = {};
        const total = Number(amount) || 0;
        members.forEach((m, idx) => {
            if (splitMode === "exact") {
                defaults[m._id] = total > 0 ? (total / members.length).toFixed(2) : "";
            } else if (splitMode === "percentage") {
                const base = Math.floor(10000 / members.length) / 100;
                const val = idx === 0 ? (100 - base * (members.length - 1)).toFixed(2) : base.toFixed(2);
                defaults[m._id] = val;
            } else if (splitMode === "shares") {
                defaults[m._id] = "1";
            }
        });
        setCustomValues(defaults);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupId, splitMode, members.length]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const numAmount = Number(amount);
        if (!title.trim()) return setError("Enter an expense title.");
        if (!numAmount || numAmount <= 0) return setError("Enter an amount greater than zero.");

        const payload = {
            title: title.trim(),
            vendor: vendor.trim() || title.trim(),
            amount: numAmount,
            taxAmount: Math.max(Number(taxAmount) || 0, 0),
            category,
            date,
            group: groupId || null,
            notes: notes.trim(),
            receiptItems,
            receiptScanned
        };

        if (groupId && members.length > 0) {
            payload.paidBy = paidBy || user?.id;
            payload.splitMode = splitMode;
            payload.splits = members.map((m) => {
                const val = Number(customValues[m._id] || 0);
                if (splitMode === "exact") return { user: String(m._id), amount: val };
                if (splitMode === "percentage") return { user: String(m._id), percentage: val };
                if (splitMode === "shares") return { user: String(m._id), shares: val };
                return { user: String(m._id) };
            });
        }

        setSaving(true);
        try {
            await api.post("/expenses", payload);
            confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });
            showToast("Expense saved");
            onSaved?.();
        } catch (err) {
            setError(getErrorMessage(err, "Could not save expense."));
        } finally {
            setSaving(false);
        }
    };

    const splitSum = useMemo(() => {
        if (!members.length || splitMode === "equal") return 0;
        return members.reduce((acc, m) => acc + (Number(customValues[m._id]) || 0), 0);
    }, [members, customValues, splitMode]);

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={receiptScanned ? "Save scanned expense" : "Add expense"}
            description="Record a personal spend or split a bill with a group."
            maxWidth="max-w-xl"
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Title</label>
                        <input
                            className="input-field"
                            placeholder="Dinner at Bistro"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Amount</label>
                        <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            className="input-field tabular"
                            placeholder="0.00"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Date</label>
                        <input
                            type="date"
                            className="input-field tabular"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Category</label>
                        <select
                            className="input-field"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                        >
                            {CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Group</label>
                        <select
                            className="input-field"
                            value={groupId}
                            onChange={(e) => setGroupId(e.target.value)}
                        >
                            <option value="">Personal (no split)</option>
                            {groups.map((g) => (
                                <option key={g._id} value={g._id}>
                                    {g.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {activeGroup && members.length > 0 && (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted)] mb-1">Paid by</label>
                                <select
                                    className="input-field"
                                    value={paidBy}
                                    onChange={(e) => setPaidBy(e.target.value)}
                                >
                                    {members.map((m) => (
                                        <option key={m._id} value={m._id}>
                                            {m.username}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[var(--muted)] mb-1">Split mode</label>
                                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg border border-[var(--border)]">
                                    {SPLIT_MODES.map((m) => (
                                        <button
                                            key={m.key}
                                            type="button"
                                            onClick={() => setSplitMode(m.key)}
                                            className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                                splitMode === m.key
                                                    ? "bg-orange-500 text-white"
                                                    : "text-[var(--muted)] hover:text-[var(--text)]"
                                            }`}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {splitMode === "equal" ? (
                            <p className="text-xs text-[var(--muted)]">
                                Split equally among {members.length} members:{" "}
                                <span className="tabular font-semibold text-[var(--text)]">
                                    {formatMoney((Number(amount) || 0) / members.length, user?.currency)}
                                </span>{" "}
                                each.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {members.map((m) => (
                                    <div key={m._id} className="flex items-center justify-between gap-3 text-sm">
                                        <span className="truncate">{m.username}</span>
                                        <div className="flex items-center gap-1.5 w-32">
                                            <input
                                                type="number"
                                                step={splitMode === "shares" ? "1" : "0.01"}
                                                min="0"
                                                className="input-field tabular py-1.5 px-2.5 text-right"
                                                value={customValues[m._id] ?? ""}
                                                onChange={(e) =>
                                                    setCustomValues((prev) => ({
                                                        ...prev,
                                                        [m._id]: e.target.value
                                                    }))
                                                }
                                            />
                                            <span className="text-xs text-[var(--muted)] w-6">
                                                {splitMode === "percentage" ? "%" : splitMode === "shares" ? "sh" : ""}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                <div className="pt-2 border-t border-[var(--border)] flex justify-between text-xs text-[var(--muted)]">
                                    <span>Allocated</span>
                                    <span className="tabular font-semibold text-[var(--text)]">
                                        {splitMode === "percentage"
                                            ? `${splitSum.toFixed(2)}% / 100%`
                                            : splitMode === "shares"
                                            ? `${splitSum} total shares`
                                            : `${formatMoney(splitSum, user?.currency)} / ${formatMoney(
                                                  Number(amount) || 0,
                                                  user?.currency
                                              )}`}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Notes (optional)</label>
                    <input
                        className="input-field"
                        placeholder="Add context for your group"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                    />
                </div>

                {error && (
                    <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                        {error}
                    </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button type="button" onClick={onClose} className="btn-secondary">
                        Cancel
                    </button>
                    <button type="submit" disabled={saving} className="btn-primary">
                        {saving ? "Saving..." : "Save expense"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import confetti from "canvas-confetti";
import {
    ArrowLeft,
    Copy,
    CheckCircle2,
    Plus,
    Trash2,
    ArrowRight
} from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatMoney, getErrorMessage } from "../lib/format";
import { Spinner } from "../components/ui/Spinner";
import { ErrorState } from "../components/ui/ErrorState";
import { ConfirmModal } from "../components/ui/ConfirmModal";

export default function GroupDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { showToast } = useToast();
    const { refreshKey, openAddExpense } = useOutletContext();

    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [settlingKey, setSettlingKey] = useState("");
    const [deleteGroupOpen, setDeleteGroupOpen] = useState(false);

    const loadDetail = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await api.get(`/groups/${id}`);
            setDetail(data);
        } catch (err) {
            setError(getErrorMessage(err, "Could not load group."));
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadDetail();
    }, [loadDetail, refreshKey]);

    const copyCode = async () => {
        try {
            await navigator.clipboard.writeText(detail.group.inviteCode);
            showToast("Invite code copied");
        } catch {
            showToast("Could not copy code", "error");
        }
    };

    const handleSettle = async (tx) => {
        const key = `${tx.from.id}-${tx.to.id}-${tx.amount}`;
        setSettlingKey(key);
        try {
            await api.post("/expenses/settle", {
                group: id,
                fromUser: String(tx.from.id),
                toUser: String(tx.to.id),
                amount: tx.amount
            });
            confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
            showToast("Settlement recorded");
            loadDetail();
        } catch (err) {
            showToast(getErrorMessage(err, "Could not record settlement."), "error");
        } finally {
            setSettlingKey("");
        }
    };

    const handleDeleteGroup = async () => {
        try {
            await api.delete(`/groups/${id}`);
            showToast("Group deleted");
            navigate("/groups");
        } catch (err) {
            showToast(getErrorMessage(err, "Could not delete group."), "error");
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner />
            </div>
        );
    }

    if (error) return <ErrorState message={error} onRetry={loadDetail} />;
    if (!detail?.group) return null;

    const { group, expenses, balances, simplifiedDebts } = detail;
    const currency = user?.currency || "INR";

    return (
        <div className="space-y-6">
            <Link to="/groups" className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)]">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to groups
            </Link>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl font-bold tracking-tight">{group.name}</h1>
                        <button
                            onClick={copyCode}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs tabular font-medium hover:border-orange-500 cursor-pointer"
                            title="Copy invite code"
                        >
                            {group.inviteCode}
                            <Copy className="h-3 w-3 text-orange-500" />
                        </button>
                    </div>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        {group.description || "Shared expenses"} · Total spend{" "}
                        <span className="tabular font-semibold text-[var(--text)]">
                            {formatMoney(group.totalSpend, currency)}
                        </span>
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {group.role === "admin" && (
                        <button
                            onClick={() => setDeleteGroupOpen(true)}
                            aria-label="Delete group"
                            className="btn-secondary py-2 px-3 text-red-500 hover:border-red-500"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    )}
                    <button
                        onClick={() => openAddExpense({ group: group._id })}
                        className="btn-primary py-2 px-3.5"
                    >
                        <Plus className="h-4 w-4" />
                        Add group expense
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="card-surface rounded-2xl p-5 lg:col-span-2">
                    <h2 className="text-base font-semibold mb-3">Simplified settlements</h2>
                    {simplifiedDebts.length === 0 ? (
                        <div className="py-8 flex flex-col items-center text-center text-sm text-[var(--muted)]">
                            <CheckCircle2 className="h-7 w-7 text-emerald-500 mb-2" />
                            Everyone in this group is settled up.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {simplifiedDebts.map((tx) => {
                                const key = `${tx.from.id}-${tx.to.id}-${tx.amount}`;
                                return (
                                    <div
                                        key={key}
                                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="font-semibold">{tx.from.username}</span>
                                            <ArrowRight className="h-3.5 w-3.5 text-orange-500" />
                                            <span className="font-semibold">{tx.to.username}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="tabular font-bold text-orange-500">
                                                {formatMoney(tx.amount, currency)}
                                            </span>
                                            <button
                                                onClick={() => handleSettle(tx)}
                                                disabled={settlingKey === key}
                                                className="btn-secondary py-1.5 px-3 text-xs"
                                            >
                                                {settlingKey === key ? "Saving..." : "Settle up"}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="card-surface rounded-2xl p-5">
                    <h2 className="text-base font-semibold mb-3">Member balances</h2>
                    <div className="space-y-3">
                        {balances.map(({ user: member, balance }) => (
                            <div key={member.id} className="flex items-center justify-between text-sm">
                                <div>
                                    <p className="font-medium">{member.username}</p>
                                    <p className="text-[11px] text-[var(--muted)] capitalize">{member.role}</p>
                                </div>
                                <span
                                    className={`tabular font-semibold ${
                                        balance > 0
                                            ? "text-emerald-500"
                                            : balance < 0
                                            ? "text-red-500"
                                            : "text-[var(--muted)]"
                                    }`}
                                >
                                    {balance > 0 ? "+" : ""}
                                    {formatMoney(balance, currency)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="card-surface rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border)]">
                    <h2 className="text-base font-semibold">Activity ({expenses.length})</h2>
                </div>
                {expenses.length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[var(--muted)]">
                        No group expenses recorded yet.
                    </p>
                ) : (
                    <div className="divide-y divide-[var(--border)]">
                        {expenses.map((exp) => (
                            <div key={exp._id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium truncate">
                                        {exp.isSettlement
                                            ? `${exp.paidBy?.username} paid ${exp.settlementTo?.username}`
                                            : exp.title}
                                    </p>
                                    <p className="text-xs text-[var(--muted)]">
                                        {exp.isSettlement ? "Settlement" : `Paid by ${exp.paidBy?.username} · ${exp.splitMode}`} ·{" "}
                                        {formatDate(exp.date)}
                                    </p>
                                </div>
                                <span
                                    className={`text-sm font-semibold tabular shrink-0 ${
                                        exp.isSettlement ? "text-emerald-500" : ""
                                    }`}
                                >
                                    {formatMoney(exp.amount, currency)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <ConfirmModal
                open={deleteGroupOpen}
                onClose={() => setDeleteGroupOpen(false)}
                onConfirm={handleDeleteGroup}
                title="Delete group"
                message={`Delete "${group.name}" and all of its shared expenses? This cannot be undone.`}
                confirmLabel="Delete group"
            />
        </div>
    );
}

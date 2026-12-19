import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Download, Search, Trash2, Receipt, Plus, ScanLine } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CATEGORIES, formatDate, formatMoney, getErrorMessage } from "../lib/format";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { Spinner } from "../components/ui/Spinner";
import { ConfirmModal } from "../components/ui/ConfirmModal";

export default function Expenses() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const { refreshKey, openAddExpense, openScanner } = useOutletContext();

    const [expenses, setExpenses] = useState([]);
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [category, setCategory] = useState("");
    const [groupFilter, setGroupFilter] = useState("");

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => {
        api.get("/groups")
            .then(({ data }) => setGroups(data.groups || []))
            .catch(() => {});
    }, [refreshKey]);

    const loadExpenses = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (debouncedSearch) params.set("search", debouncedSearch);
            if (category) params.set("category", category);
            if (groupFilter) params.set("group", groupFilter);
            const { data } = await api.get(`/expenses?${params.toString()}`);
            setExpenses(data.expenses || []);
        } catch (err) {
            setError(getErrorMessage(err, "Could not load expenses."));
        } finally {
            setLoading(false);
        }
    }, [debouncedSearch, category, groupFilter]);

    useEffect(() => {
        loadExpenses();
    }, [loadExpenses, refreshKey]);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await api.delete(`/expenses/${deleteTarget._id}`);
            showToast("Expense deleted");
            setDeleteTarget(null);
            loadExpenses();
        } catch (err) {
            showToast(getErrorMessage(err, "Could not delete expense."), "error");
        } finally {
            setDeleting(false);
        }
    };

    const handleExport = async () => {
        try {
            const res = await api.get("/expenses/export", { responseType: "blob" });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = url;
            a.download = "splitflow-expenses.csv";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            showToast("CSV exported");
        } catch (err) {
            showToast(getErrorMessage(err, "Could not export CSV."), "error");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
                    <p className="text-sm text-[var(--muted)] mt-0.5">
                        Search, filter, and export every personal and group entry.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button onClick={handleExport} className="btn-secondary py-2 px-3">
                        <Download className="h-4 w-4" />
                        Export CSV
                    </button>
                    <button onClick={openScanner} className="btn-secondary py-2 px-3">
                        <ScanLine className="h-4 w-4 text-orange-500" />
                        Scan
                    </button>
                    <button onClick={() => openAddExpense()} className="btn-primary py-2 px-3">
                        <Plus className="h-4 w-4" />
                        Add
                    </button>
                </div>
            </div>

            <div className="card-surface rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="relative md:col-span-2">
                    <Search className="h-4 w-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        className="input-field pl-9"
                        placeholder="Search merchant, title, or notes..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                </div>
                <select
                    className="input-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                >
                    <option value="">All categories</option>
                    {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                            {c}
                        </option>
                    ))}
                </select>
                <select
                    className="input-field"
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                >
                    <option value="">All groups &amp; personal</option>
                    {groups.map((g) => (
                        <option key={g._id} value={g._id}>
                            {g.name}
                        </option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="flex justify-center py-16">
                    <Spinner />
                </div>
            ) : error ? (
                <ErrorState message={error} onRetry={loadExpenses} />
            ) : expenses.length === 0 ? (
                <EmptyState
                    icon={Receipt}
                    title="No matching expenses"
                    description="Try clearing filters or log a new expense."
                />
            ) : (
                <div className="card-surface rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--muted)]">
                                <tr>
                                    <th className="px-5 py-3 font-medium">Expense</th>
                                    <th className="px-4 py-3 font-medium">Category</th>
                                    <th className="px-4 py-3 font-medium">Group</th>
                                    <th className="px-4 py-3 font-medium">Paid by</th>
                                    <th className="px-4 py-3 font-medium">Date</th>
                                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                                    <th className="px-4 py-3 w-12" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)]">
                                {expenses.map((exp) => (
                                    <tr key={exp._id} className="hover:bg-zinc-500/5 transition-colors">
                                        <td className="px-5 py-3.5">
                                            <p className="font-medium">
                                                {exp.isSettlement ? "Settlement payment" : exp.title}
                                            </p>
                                            {exp.receiptScanned && (
                                                <span className="text-[11px] text-orange-500">Scanned receipt</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-[var(--muted)]">{exp.category}</td>
                                        <td className="px-4 py-3.5 text-[var(--muted)]">
                                            {exp.group?.name || "Personal"}
                                        </td>
                                        <td className="px-4 py-3.5">{exp.paidBy?.username || "—"}</td>
                                        <td className="px-4 py-3.5 text-[var(--muted)] tabular whitespace-nowrap">
                                            {formatDate(exp.date)}
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-semibold tabular whitespace-nowrap">
                                            {formatMoney(exp.amount, user?.currency)}
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <button
                                                onClick={() => setDeleteTarget(exp)}
                                                aria-label={`Delete ${exp.title}`}
                                                className="p-1.5 rounded-lg text-[var(--muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <ConfirmModal
                open={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
                loading={deleting}
                title="Delete expense"
                message={`Remove "${deleteTarget?.title}"? Group balances will update immediately.`}
                confirmLabel="Delete expense"
            />
        </div>
    );
}

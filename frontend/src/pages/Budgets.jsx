import { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CATEGORIES, CATEGORY_COLORS, formatMoney, getErrorMessage } from "../lib/format";
import { Spinner } from "../components/ui/Spinner";
import { ErrorState } from "../components/ui/ErrorState";

export default function Budgets() {
    const { user, updatePreferences } = useAuth();
    const { showToast } = useToast();

    const [budgetStatus, setBudgetStatus] = useState([]);
    const [budgets, setBudgets] = useState({});
    const [currency, setCurrency] = useState(user?.currency || "INR");
    const [savingsGoal, setSavingsGoal] = useState(String(user?.monthlySavingsGoal ?? 10000));
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const loadBudgets = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await api.get("/expenses/analytics");
            setBudgetStatus(data.budgetStatus || []);
            const nextMap = {};
            for (const item of data.budgetStatus || []) {
                nextMap[item.category] = String(item.limit);
            }
            setBudgets(nextMap);
            setCurrency(user?.currency || "INR");
            setSavingsGoal(String(user?.monthlySavingsGoal ?? 10000));
        } catch (err) {
            setError(getErrorMessage(err, "Could not load budgets."));
        } finally {
            setLoading(false);
        }
    }, [user?.currency, user?.monthlySavingsGoal]);

    useEffect(() => {
        loadBudgets();
    }, [loadBudgets]);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const monthlyBudgets = {};
            for (const cat of CATEGORIES) {
                monthlyBudgets[cat] = Math.max(Number(budgets[cat]) || 0, 0);
            }
            await updatePreferences({
                currency,
                monthlySavingsGoal: Math.max(Number(savingsGoal) || 0, 0),
                monthlyBudgets
            });
            showToast("Budgets saved");
            loadBudgets();
        } catch (err) {
            showToast(getErrorMessage(err, "Could not save budgets."), "error");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner />
            </div>
        );
    }

    if (error) return <ErrorState message={error} onRetry={loadBudgets} />;

    return (
        <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Budgets</h1>
                    <p className="text-sm text-[var(--muted)] mt-0.5">
                        Configure monthly spending caps and alert thresholds across 8 categories.
                    </p>
                </div>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-4">
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save changes"}
                </button>
            </div>

            <div className="card-surface rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Display currency</label>
                    <select
                        className="input-field"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                    >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-[var(--muted)] mb-1">Monthly savings goal</label>
                    <input
                        type="number"
                        min="0"
                        className="input-field tabular"
                        value={savingsGoal}
                        onChange={(e) => setSavingsGoal(e.target.value)}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {budgetStatus.map((item) => {
                    const barColor =
                        item.alert === "critical"
                            ? "#ef4444"
                            : item.alert === "warning"
                            ? "#f59e0b"
                            : CATEGORY_COLORS[item.category] || "#f97316";

                    return (
                        <div key={item.category} className="card-surface rounded-2xl p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                                    />
                                    <h3 className="text-sm font-semibold">{item.category}</h3>
                                </div>
                                {item.alert !== "ok" && (
                                    <span
                                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                            item.alert === "critical"
                                                ? "bg-red-500/15 text-red-400"
                                                : "bg-amber-500/15 text-amber-400"
                                        }`}
                                    >
                                        {item.percent}% used
                                    </span>
                                )}
                            </div>

                            <div className="h-2 rounded-full bg-zinc-500/15 overflow-hidden">
                                <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                        width: `${Math.min(item.percent, 100)}%`,
                                        backgroundColor: barColor
                                    }}
                                />
                            </div>

                            <div className="flex items-center justify-between gap-3">
                                <span className="text-xs text-[var(--muted)] tabular">
                                    {formatMoney(item.spent, currency)} spent
                                </span>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-[var(--muted)]">Cap:</span>
                                    <input
                                        type="number"
                                        min="0"
                                        className="input-field tabular py-1.5 px-2.5 w-28 text-right"
                                        value={budgets[item.category] ?? ""}
                                        onChange={(e) =>
                                            setBudgets((prev) => ({
                                                ...prev,
                                                [item.category]: e.target.value
                                            }))
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </form>
    );
}

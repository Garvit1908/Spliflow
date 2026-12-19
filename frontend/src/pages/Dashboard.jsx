import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid
} from "recharts";
import {
    Wallet,
    ArrowDownLeft,
    ArrowUpRight,
    Scale,
    Receipt,
    ScanLine,
    AlertTriangle,
    Plus
} from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { CATEGORY_COLORS, formatDate, formatMoney, getErrorMessage } from "../lib/format";
import { PageSkeleton } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";

function VelocityTooltip({ active, payload, label, currency }) {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-xl bg-[#18181b] border border-[#3f3f46] px-3.5 py-2.5 shadow-xl">
            <p className="text-xs font-semibold text-white">{label}</p>
            <p className="text-sm mt-1">
                <span className="text-zinc-300">Spent: </span>
                <span className="tabular font-bold text-orange-400">
                    {formatMoney(payload[0].value, currency)}
                </span>
            </p>
        </div>
    );
}

export default function Dashboard() {
    const { user } = useAuth();
    const { refreshKey, openAddExpense, openScanner } = useOutletContext();
    const [analytics, setAnalytics] = useState(null);
    const [recent, setRecent] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [analyticsRes, expensesRes] = await Promise.all([
                api.get("/expenses/analytics"),
                api.get("/expenses?limit=6")
            ]);
            setAnalytics(analyticsRes.data);
            setRecent(expensesRes.data.expenses || []);
        } catch (err) {
            setError(getErrorMessage(err, "Could not load dashboard overview."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData, refreshKey]);

    if (loading) return <PageSkeleton />;
    if (error) return <ErrorState message={error} onRetry={loadData} />;

    const summary = analytics?.summary || {};
    const currency = user?.currency || "INR";
    const alerts = (analytics?.budgetStatus || []).filter((b) => b.alert !== "ok");

    const kpis = [
        {
            label: "This month",
            value: formatMoney(summary.currentMonthSpend, currency),
            icon: Wallet,
            tone: "text-[var(--text)]"
        },
        {
            label: "Owed to you",
            value: formatMoney(summary.totalOwedToYou, currency),
            icon: ArrowDownLeft,
            tone: "text-emerald-500"
        },
        {
            label: "You owe",
            value: formatMoney(summary.totalYouOwe, currency),
            icon: ArrowUpRight,
            tone: "text-red-500"
        },
        {
            label: "Net balance",
            value: formatMoney(summary.netBalance, currency),
            icon: Scale,
            tone:
                (summary.netBalance || 0) > 0
                    ? "text-emerald-500"
                    : (summary.netBalance || 0) < 0
                    ? "text-red-500"
                    : "text-[var(--text)]"
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Welcome, {user?.username?.split(" ")[0]}
                    </h1>
                    <p className="text-sm text-[var(--muted)] mt-0.5">
                        Your monthly spending and shared group balances at a glance.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={openScanner} className="btn-secondary py-2 px-3">
                        <ScanLine className="h-4 w-4 text-orange-500" />
                        Scan receipt
                    </button>
                    <button onClick={() => openAddExpense()} className="btn-primary py-2 px-3">
                        <Plus className="h-4 w-4" />
                        Add expense
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map(({ label, value, icon: Icon, tone }) => (
                    <div key={label} className="card-surface rounded-2xl p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[var(--muted)]">{label}</span>
                            <span className="h-8 w-8 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center">
                                <Icon className="h-4 w-4" />
                            </span>
                        </div>
                        <p className={`text-2xl font-bold tabular mt-3 ${tone}`}>{value}</p>
                    </div>
                ))}
            </div>

            {alerts.length > 0 && (
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                        <div className="text-sm">
                            <p className="font-semibold text-amber-400">Budget threshold reached</p>
                            <p className="text-[var(--muted)] mt-0.5">
                                {alerts
                                    .map((a) => `${a.category} (${a.percent}%)`)
                                    .join(" · ")}
                            </p>
                        </div>
                    </div>
                    <Link to="/budgets" className="text-xs font-semibold text-orange-500 hover:underline shrink-0">
                        Review budgets →
                    </Link>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="card-surface rounded-2xl p-5 lg:col-span-2">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-semibold">6-month spending velocity</h2>
                        <span className="text-xs text-[var(--muted)]">Your personal share</span>
                    </div>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics?.monthlyTrend || []}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.2)" vertical={false} />
                                <XAxis
                                    dataKey="month"
                                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "#a1a1aa", fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={52}
                                />
                                <Tooltip content={<VelocityTooltip currency={currency} />} cursor={{ fill: "rgba(249,115,22,0.08)" }} />
                                <Bar dataKey="spent" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={44} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card-surface rounded-2xl p-5">
                    <h2 className="text-base font-semibold mb-4">Category split</h2>
                    {analytics?.categoryBreakdown?.length ? (
                        <div className="space-y-3.5">
                            {analytics.categoryBreakdown.map((item) => {
                                const total = summary.currentMonthSpend || 1;
                                const pct = Math.round((item.value / total) * 100);
                                return (
                                    <div key={item.name}>
                                        <div className="flex justify-between text-xs mb-1">
                                            <span className="font-medium">{item.name}</span>
                                            <span className="tabular text-[var(--muted)]">
                                                {formatMoney(item.value, currency)} ({pct}%)
                                            </span>
                                        </div>
                                        <div className="h-2 rounded-full bg-zinc-500/15 overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${Math.min(pct, 100)}%`,
                                                    backgroundColor: CATEGORY_COLORS[item.name] || "#f97316"
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-sm text-[var(--muted)] py-10 text-center">
                            No expenses recorded this month yet.
                        </p>
                    )}
                </div>
            </div>

            <div>
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-semibold">Recent activity</h2>
                    <Link to="/expenses" className="text-xs font-medium text-orange-500 hover:underline">
                        View all →
                    </Link>
                </div>

                {recent.length === 0 ? (
                    <EmptyState
                        icon={Receipt}
                        title="No expenses yet"
                        description="Log your first bill or scan a receipt photo to start tracking."
                        action={
                            <button onClick={() => openAddExpense()} className="btn-primary">
                                <Plus className="h-4 w-4" />
                                Add first expense
                            </button>
                        }
                    />
                ) : (
                    <div className="card-surface rounded-2xl divide-y divide-[var(--border)]">
                        {recent.map((exp) => (
                            <div key={exp._id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium truncate">
                                        {exp.isSettlement ? "Settlement payment" : exp.title}
                                    </p>
                                    <p className="text-xs text-[var(--muted)] truncate">
                                        {exp.group?.name || "Personal"} · {exp.category} · {formatDate(exp.date)}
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
        </div>
    );
}

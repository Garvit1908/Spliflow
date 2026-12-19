import { useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    ScanLine,
    Users,
    PieChart,
    ShieldCheck,
    Split,
    Sun,
    Moon,
    Check
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { formatMoney } from "../lib/format";

const FEATURES = [
    {
        icon: Users,
        title: "Minimal settlements",
        desc: "Split bills equally, by exact amounts, percentages, or shares — then settle an entire group in the fewest possible payments."
    },
    {
        icon: ScanLine,
        title: "Snap-to-expense receipts",
        desc: "Drop any receipt photo and pull the merchant, date, category, itemized lines, tax, and total directly into a draft expense."
    },
    {
        icon: PieChart,
        title: "Category budgets & alerts",
        desc: "Set monthly spending caps across eight categories and spot warning thresholds at 70% and 90% before you overshoot."
    },
    {
        icon: ShieldCheck,
        title: "Private group access",
        desc: "Invite friends with 8-character group codes, manage admin roles, and verify every new account with a 6-digit email code."
    }
];

export default function Landing() {
    const { theme, toggleTheme } = useTheme();
    const { user } = useAuth();
    const [monthlyIncome, setMonthlyIncome] = useState(45000);
    const [monthlySpend, setMonthlySpend] = useState(28000);

    const savings = Math.max(monthlyIncome - monthlySpend, 0);
    const yearlySavings = savings * 12;

    return (
        <div className="min-h-screen flex flex-col">
            <header className="sticky top-0 z-30 glass-nav border-b border-[var(--border)]">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
                        <span className="h-8 w-8 rounded-lg bg-orange-500 text-white flex items-center justify-center">
                            <Split className="h-4 w-4" />
                        </span>
                        SplitFlow
                    </Link>

                    <div className="flex items-center gap-2.5">
                        <button
                            onClick={toggleTheme}
                            aria-label="Toggle color theme"
                            className="p-2 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>
                        {user ? (
                            <Link to="/dashboard" className="btn-primary py-2 px-4">
                                Open dashboard
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        ) : (
                            <>
                                <Link to="/login" className="btn-secondary py-2 px-3.5">
                                    Log in
                                </Link>
                                <Link to="/signup" className="btn-primary py-2 px-4">
                                    Get started
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="flex-1">
                <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        <div className="lg:col-span-7 space-y-6">
                            <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/25 bg-orange-500/10 px-3.5 py-1 text-xs font-medium text-orange-500">
                                <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                                Personal budgets &amp; shared group bills
                            </div>
                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                                Keep every rupee tracked and every group{" "}
                                <span className="text-orange-500">settled cleanly.</span>
                            </h1>
                            <p className="text-base sm:text-lg text-[var(--muted)] max-w-xl leading-relaxed">
                                Track monthly spending, scan paper bills into line items, and turn messy
                                roommate or trip tabs into the fewest possible payouts.
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <Link to={user ? "/dashboard" : "/signup"} className="btn-primary px-6 py-3 text-sm">
                                    {user ? "Go to dashboard" : "Create free account"}
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                                {!user && (
                                    <Link to="/login" className="btn-secondary px-6 py-3 text-sm">
                                        Sign in to existing account
                                    </Link>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-[var(--muted)]">
                                <span className="flex items-center gap-1.5">
                                    <Check className="h-3.5 w-3.5 text-orange-500" /> Equal, exact, % &amp; share splits
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <Check className="h-3.5 w-3.5 text-orange-500" /> One-click CSV export
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <Check className="h-3.5 w-3.5 text-orange-500" /> Receipt scanning
                                </span>
                            </div>
                        </div>

                        <div className="lg:col-span-5">
                            <div className="card-surface rounded-3xl p-6 shadow-2xl space-y-5">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-500">
                                        Monthly savings planner
                                    </p>
                                    <h2 className="text-lg font-bold mt-1">Estimate what you keep</h2>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <div className="flex justify-between text-xs mb-1.5">
                                            <span className="text-[var(--muted)]">Monthly income</span>
                                            <span className="tabular font-semibold">{formatMoney(monthlyIncome)}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="10000"
                                            max="200000"
                                            step="1000"
                                            value={monthlyIncome}
                                            onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                                            className="w-full accent-orange-500"
                                        />
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-xs mb-1.5">
                                            <span className="text-[var(--muted)]">Planned monthly spend</span>
                                            <span className="tabular font-semibold">{formatMoney(monthlySpend)}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="5000"
                                            max="180000"
                                            step="1000"
                                            value={monthlySpend}
                                            onChange={(e) => setMonthlySpend(Number(e.target.value))}
                                            className="w-full accent-orange-500"
                                        />
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-[var(--muted)]">Monthly surplus</p>
                                        <p className="text-2xl font-bold tabular text-orange-500 mt-0.5">
                                            {formatMoney(savings)}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-[var(--muted)]">In 12 months</p>
                                        <p className="text-lg font-semibold tabular mt-0.5">
                                            {formatMoney(yearlySavings)}
                                        </p>
                                    </div>
                                </div>

                                <Link
                                    to={user ? "/budgets" : "/signup"}
                                    className="btn-primary w-full py-2.5"
                                >
                                    Save this goal
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="border-t border-[var(--border)] bg-[var(--surface)]/50">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {FEATURES.map(({ icon: Icon, title, desc }) => (
                                <div key={title} className="card-surface rounded-2xl p-6 hover:border-orange-500/40 transition-colors">
                                    <div className="h-10 w-10 rounded-xl bg-orange-500/12 text-orange-500 flex items-center justify-center mb-4">
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <h3 className="text-base font-semibold">{title}</h3>
                                    <p className="text-sm text-[var(--muted)] mt-1.5 leading-relaxed">{desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            </main>

            <footer className="border-t border-[var(--border)] py-8">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--muted)]">
                    <span className="font-medium text-[var(--text)]">SplitFlow</span>
                    <div className="flex items-center gap-5">
                        <Link to="/signup" className="hover:text-[var(--text)]">Create account</Link>
                        <Link to="/login" className="hover:text-[var(--text)]">Sign in</Link>
                        <Link to="/forgot-password" className="hover:text-[var(--text)]">Reset password</Link>
                    </div>
                </div>
            </footer>
        </div>
    );
}

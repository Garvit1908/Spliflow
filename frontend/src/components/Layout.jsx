import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    Receipt,
    Users,
    PieChart,
    ScanLine,
    Plus,
    Sun,
    Moon,
    LogOut,
    Split,
    Menu,
    X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { ReceiptScannerModal } from "./ReceiptScannerModal";
import { ExpenseModal } from "./ExpenseModal";

const NAV_ITEMS = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/expenses", label: "Expenses", icon: Receipt },
    { to: "/groups", label: "Groups", icon: Users },
    { to: "/budgets", label: "Budgets", icon: PieChart }
];

export function Layout() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [scannerOpen, setScannerOpen] = useState(false);
    const [expenseOpen, setExpenseOpen] = useState(false);
    const [scannedDraft, setScannedDraft] = useState(null);
    const [mobileMenu, setMobileMenu] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    const handleLogout = async () => {
        await logout();
        showToast("Signed out");
        navigate("/");
    };

    const handleReceiptExtracted = (receipt) => {
        setScannerOpen(false);
        setScannedDraft({
            title: receipt.vendor,
            vendor: receipt.vendor,
            amount: receipt.total || "",
            taxAmount: receipt.taxAmount || 0,
            category: receipt.category || "Other",
            date: receipt.date || new Date().toISOString().slice(0, 10),
            receiptItems: receipt.items || [],
            receiptScanned: true
        });
        setExpenseOpen(true);
    };

    return (
        <div className="min-h-screen flex flex-col">
            <header className="sticky top-0 z-40 glass-nav border-b border-[var(--border)]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                        <NavLink to="/dashboard" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
                            <span className="h-8 w-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shadow-sm">
                                <Split className="h-4 w-4" />
                            </span>
                            <span>SplitFlow</span>
                        </NavLink>

                        <nav className="hidden md:flex items-center gap-1">
                            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                                <NavLink
                                    key={to}
                                    to={to}
                                    className={({ isActive }) =>
                                        `flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                            isActive
                                                ? "bg-orange-500/12 text-orange-500"
                                                : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-zinc-500/10"
                                        }`
                                    }
                                >
                                    <Icon className="h-4 w-4" />
                                    {label}
                                </NavLink>
                            ))}
                        </nav>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setScannerOpen(true)}
                            className="btn-secondary hidden sm:inline-flex py-2 px-3"
                        >
                            <ScanLine className="h-4 w-4 text-orange-500" />
                            <span>Scan receipt</span>
                        </button>
                        <button
                            onClick={() => {
                                setScannedDraft(null);
                                setExpenseOpen(true);
                            }}
                            className="btn-primary py-2 px-3"
                        >
                            <Plus className="h-4 w-4" />
                            <span className="hidden sm:inline">Add expense</span>
                        </button>
                        <button
                            onClick={toggleTheme}
                            aria-label="Toggle color theme"
                            className="p-2 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                        >
                            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>
                        <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-[var(--border)]">
                            <span className="h-8 w-8 rounded-full bg-orange-500/15 text-orange-500 font-semibold text-xs flex items-center justify-center">
                                {(user?.username || "U").slice(0, 1).toUpperCase()}
                            </span>
                            <button
                                onClick={handleLogout}
                                aria-label="Sign out"
                                title="Sign out"
                                className="p-2 rounded-lg text-[var(--muted)] hover:text-red-500 transition-colors cursor-pointer"
                            >
                                <LogOut className="h-4 w-4" />
                            </button>
                        </div>
                        <button
                            onClick={() => setMobileMenu((v) => !v)}
                            aria-label="Toggle navigation menu"
                            className="md:hidden p-2 rounded-lg border border-[var(--border)] text-[var(--muted)] cursor-pointer"
                        >
                            {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                        </button>
                    </div>
                </div>

                {mobileMenu && (
                    <div className="md:hidden border-t border-[var(--border)] px-4 py-3 space-y-1 bg-[var(--surface)]">
                        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                            <NavLink
                                key={to}
                                to={to}
                                onClick={() => setMobileMenu(false)}
                                className={({ isActive }) =>
                                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium ${
                                        isActive
                                            ? "bg-orange-500/12 text-orange-500"
                                            : "text-[var(--muted)]"
                                    }`
                                }
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                            </NavLink>
                        ))}
                        <button
                            onClick={() => {
                                setMobileMenu(false);
                                setScannerOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[var(--muted)]"
                        >
                            <ScanLine className="h-4 w-4 text-orange-500" />
                            Scan receipt
                        </button>
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-red-500"
                        >
                            <LogOut className="h-4 w-4" />
                            Sign out
                        </button>
                    </div>
                )}
            </header>

            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
                <Outlet
                    context={{
                        refreshKey,
                        triggerRefresh: () => setRefreshKey((k) => k + 1),
                        openScanner: () => setScannerOpen(true),
                        openAddExpense: (draft = null) => {
                            setScannedDraft(draft);
                            setExpenseOpen(true);
                        }
                    }}
                />
            </main>

            <ReceiptScannerModal
                open={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onExtracted={handleReceiptExtracted}
            />
            <ExpenseModal
                open={expenseOpen}
                onClose={() => {
                    setExpenseOpen(false);
                    setScannedDraft(null);
                }}
                initialDraft={scannedDraft}
                onSaved={() => {
                    setExpenseOpen(false);
                    setScannedDraft(null);
                    setRefreshKey((k) => k + 1);
                }}
            />
        </div>
    );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Split, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../lib/format";

export default function Login() {
    const { login } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await login({ email, password });
            showToast("Welcome back");
            navigate("/dashboard");
        } catch (err) {
            const msg = getErrorMessage(err, "Could not sign in.");
            setError(msg);
            if (err?.response?.status === 403) {
                navigate(`/verify-otp?email=${encodeURIComponent(email)}`);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <div className="w-full max-w-md space-y-6">
                <Link to="/" className="flex items-center justify-center gap-2.5 font-bold text-xl">
                    <span className="h-9 w-9 rounded-lg bg-orange-500 text-white flex items-center justify-center">
                        <Split className="h-4 w-4" />
                    </span>
                    SplitFlow
                </Link>

                <div className="card-surface rounded-2xl p-7 shadow-xl">
                    <h1 className="text-xl font-bold">Sign in</h1>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        Manage your personal budgets and shared group tabs.
                    </p>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">Email</label>
                            <input
                                type="email"
                                className="input-field"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                autoComplete="email"
                            />
                        </div>
                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-medium text-[var(--muted)]">Password</label>
                                <Link
                                    to="/forgot-password"
                                    className="text-xs text-orange-500 hover:underline"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <input
                                type="password"
                                className="input-field"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                autoComplete="current-password"
                            />
                        </div>

                        {error && (
                            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                                {error}
                            </div>
                        )}

                        <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                            {loading ? "Signing in..." : "Sign in"}
                            <ArrowRight className="h-4 w-4" />
                        </button>
                    </form>

                    <p className="mt-5 text-center text-xs text-[var(--muted)]">
                        New here?{" "}
                        <Link to="/signup" className="text-orange-500 font-medium hover:underline">
                            Create an account
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

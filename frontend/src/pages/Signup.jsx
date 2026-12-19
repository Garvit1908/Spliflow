import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Split, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../lib/format";

export default function Signup() {
    const { signup } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const data = await signup({ username, email, password });
            showToast("Verification code sent to your email");
            const query = new URLSearchParams({ email });
            if (data.devOtp) query.set("devOtp", data.devOtp);
            navigate(`/verify-otp?${query.toString()}`);
        } catch (err) {
            setError(getErrorMessage(err, "Could not create account."));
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
                    <h1 className="text-xl font-bold">Create account</h1>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        We will send a 6-digit code to verify your email address.
                    </p>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">Full name</label>
                            <input
                                className="input-field"
                                placeholder="Garvit Saini"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                                minLength={2}
                                maxLength={50}
                            />
                        </div>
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
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">Password</label>
                            <input
                                type="password"
                                className="input-field"
                                placeholder="At least 8 characters"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={8}
                                autoComplete="new-password"
                            />
                        </div>

                        {error && (
                            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                                {error}
                            </div>
                        )}

                        <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                            {loading ? "Creating account..." : "Create account"}
                            <ArrowRight className="h-4 w-4" />
                        </button>
                    </form>

                    <p className="mt-5 text-center text-xs text-[var(--muted)]">
                        Already have an account?{" "}
                        <Link to="/login" className="text-orange-500 font-medium hover:underline">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

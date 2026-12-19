import { useState } from "react";
import { Link } from "react-router-dom";
import { Split } from "lucide-react";
import api from "../lib/api";
import { getErrorMessage } from "../lib/format";

export default function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await api.post("/auth/forgot-password", { email });
            setSent(true);
        } catch (err) {
            setError(getErrorMessage(err, "Could not process request."));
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
                    <h1 className="text-xl font-bold">Reset password</h1>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        Enter your account email and we will send a password reset link.
                    </p>

                    {sent ? (
                        <div className="mt-6 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-sm text-emerald-400">
                            If an account with that email exists, password reset instructions have been sent.
                        </div>
                    ) : (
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
                                />
                            </div>
                            {error && (
                                <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                                    {error}
                                </div>
                            )}
                            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                                {loading ? "Sending..." : "Send reset link"}
                            </button>
                        </form>
                    )}

                    <p className="mt-5 text-center text-xs text-[var(--muted)]">
                        <Link to="/login" className="text-orange-500 font-medium hover:underline">
                            Back to sign in
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

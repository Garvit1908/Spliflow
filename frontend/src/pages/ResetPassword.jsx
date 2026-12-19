import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Split } from "lucide-react";
import api from "../lib/api";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../lib/format";

export default function ResetPassword() {
    const { token } = useParams();
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await api.post(`/auth/reset-password/${token}`, { password });
            showToast("Password updated. Please sign in.");
            navigate("/login");
        } catch (err) {
            setError(getErrorMessage(err, "Invalid or expired reset link."));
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
                    <h1 className="text-xl font-bold">Choose a new password</h1>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        Resetting your password signs out all existing sessions.
                    </p>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">New password</label>
                            <input
                                type="password"
                                className="input-field"
                                placeholder="At least 8 characters"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                minLength={8}
                                required
                            />
                        </div>
                        {error && (
                            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                                {error}
                            </div>
                        )}
                        <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                            {loading ? "Updating..." : "Update password"}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}

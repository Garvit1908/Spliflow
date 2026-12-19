import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Split, MailCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../lib/format";

export default function VerifyOtp() {
    const { verifyOtp, resendOtp } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();

    const [email, setEmail] = useState(params.get("email") || "");
    const [otp, setOtp] = useState(params.get("devOtp") || "");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [error, setError] = useState("");

    const handleVerify = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await verifyOtp({ email, otp });
            showToast("Email verified");
            navigate("/dashboard");
        } catch (err) {
            setError(getErrorMessage(err, "Invalid verification code."));
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        setError("");
        setResending(true);
        try {
            const data = await resendOtp(email);
            if (data.devOtp) setOtp(data.devOtp);
            showToast("New verification code sent", "info");
        } catch (err) {
            setError(getErrorMessage(err, "Could not resend code."));
        } finally {
            setResending(false);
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
                    <div className="h-11 w-11 rounded-xl bg-orange-500/12 text-orange-500 flex items-center justify-center mb-4">
                        <MailCheck className="h-5 w-5" />
                    </div>
                    <h1 className="text-xl font-bold">Verify your email</h1>
                    <p className="text-sm text-[var(--muted)] mt-1">
                        Enter the 6-digit code sent to your inbox. Codes expire in 5 minutes.
                    </p>

                    <form onSubmit={handleVerify} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">Email</label>
                            <input
                                type="email"
                                className="input-field"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-[var(--muted)] mb-1">6-digit code</label>
                            <input
                                className="input-field tabular text-center tracking-[0.4em] text-lg font-semibold"
                                placeholder="000000"
                                maxLength={6}
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                required
                            />
                        </div>

                        {error && (
                            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                                {error}
                            </div>
                        )}

                        <button type="submit" disabled={loading || otp.length !== 6} className="btn-primary w-full py-2.5">
                            {loading ? "Verifying..." : "Verify & continue"}
                        </button>
                    </form>

                    <div className="mt-5 flex items-center justify-between text-xs text-[var(--muted)]">
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={resending || !email}
                            className="text-orange-500 font-medium hover:underline cursor-pointer disabled:opacity-50"
                        >
                            {resending ? "Sending..." : "Resend code"}
                        </button>
                        <Link to="/login" className="hover:text-[var(--text)]">
                            Back to sign in
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}

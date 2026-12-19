import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Users, Plus, KeyRound, ArrowRight } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatMoney, getErrorMessage } from "../lib/format";
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { Spinner } from "../components/ui/Spinner";

export default function Groups() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const { refreshKey } = useOutletContext();

    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [createOpen, setCreateOpen] = useState(false);
    const [joinOpen, setJoinOpen] = useState(false);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [inviteCode, setInviteCode] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    const loadGroups = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await api.get("/groups");
            setGroups(data.groups || []);
        } catch (err) {
            setError(getErrorMessage(err, "Could not load groups."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadGroups();
    }, [loadGroups, refreshKey]);

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError("");
        setSubmitting(true);
        try {
            await api.post("/groups", { name, description });
            showToast("Group created");
            setCreateOpen(false);
            setName("");
            setDescription("");
            loadGroups();
        } catch (err) {
            setFormError(getErrorMessage(err, "Could not create group."));
        } finally {
            setSubmitting(false);
        }
    };

    const handleJoin = async (e) => {
        e.preventDefault();
        setFormError("");
        setSubmitting(true);
        try {
            const { data } = await api.post("/groups/join", { inviteCode: inviteCode.trim().toUpperCase() });
            showToast(data.message || "Joined group");
            setJoinOpen(false);
            setInviteCode("");
            loadGroups();
        } catch (err) {
            setFormError(getErrorMessage(err, "Could not join group."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Groups</h1>
                    <p className="text-sm text-[var(--muted)] mt-0.5">
                        Split shared tabs with roommates, trips, or teams.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            setFormError("");
                            setJoinOpen(true);
                        }}
                        className="btn-secondary py-2 px-3"
                    >
                        <KeyRound className="h-4 w-4 text-orange-500" />
                        Join with code
                    </button>
                    <button
                        onClick={() => {
                            setFormError("");
                            setCreateOpen(true);
                        }}
                        className="btn-primary py-2 px-3"
                    >
                        <Plus className="h-4 w-4" />
                        New group
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-16">
                    <Spinner />
                </div>
            ) : error ? (
                <ErrorState message={error} onRetry={loadGroups} />
            ) : groups.length === 0 ? (
                <EmptyState
                    icon={Users}
                    title="No groups yet"
                    description="Create a shared group or join an existing one with an 8-character invite code."
                    action={
                        <button onClick={() => setCreateOpen(true)} className="btn-primary">
                            <Plus className="h-4 w-4" />
                            Create group
                        </button>
                    }
                />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {groups.map((g) => (
                        <Link
                            key={g._id}
                            to={`/groups/${g._id}`}
                            className="card-surface rounded-2xl p-5 hover:border-orange-500/50 transition-colors flex flex-col justify-between gap-5"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <h3 className="text-base font-semibold truncate">{g.name}</h3>
                                    <span className="tabular text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-500/15 text-[var(--muted)]">
                                        {g.inviteCode}
                                    </span>
                                </div>
                                <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">
                                    {g.description || `${g.members?.length || 1} members`}
                                </p>
                            </div>

                            <div className="pt-4 border-t border-[var(--border)] flex items-end justify-between">
                                <div>
                                    <p className="text-[11px] text-[var(--muted)]">Your balance</p>
                                    <p
                                        className={`text-lg font-bold tabular ${
                                            g.yourBalance > 0
                                                ? "text-emerald-500"
                                                : g.yourBalance < 0
                                                ? "text-red-500"
                                                : ""
                                        }`}
                                    >
                                        {formatMoney(g.yourBalance, user?.currency)}
                                    </p>
                                </div>
                                <span className="text-xs text-orange-500 font-medium flex items-center gap-1">
                                    Open <ArrowRight className="h-3.5 w-3.5" />
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            <Modal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                title="Create a group"
                description="Share the generated invite code with friends to split bills."
                maxWidth="max-w-md"
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Group name</label>
                        <input
                            className="input-field"
                            placeholder="Goa Trip 2026"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            minLength={2}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Description (optional)</label>
                        <input
                            className="input-field"
                            placeholder="Hotels, cabs, and beach dinners"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>
                    {formError && (
                        <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{formError}</p>
                    )}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? "Creating..." : "Create group"}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={joinOpen}
                onClose={() => setJoinOpen(false)}
                title="Join a group"
                description="Enter the 8-character invite code from your group admin."
                maxWidth="max-w-sm"
            >
                <form onSubmit={handleJoin} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-[var(--muted)] mb-1">Invite code</label>
                        <input
                            className="input-field tabular uppercase tracking-widest text-center text-base font-semibold"
                            placeholder="FLAT4020"
                            maxLength={8}
                            value={inviteCode}
                            onChange={(e) => setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                            required
                        />
                    </div>
                    {formError && (
                        <p className="text-sm text-red-400 bg-red-500/10 rounded-lg px-3 py-2">{formError}</p>
                    )}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setJoinOpen(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting || inviteCode.length !== 8} className="btn-primary">
                            {submitting ? "Joining..." : "Join group"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

import { Modal } from "./Modal";

export function ConfirmModal({
    open,
    onClose,
    onConfirm,
    title = "Confirm action",
    message = "Are you sure you want to continue?",
    confirmLabel = "Delete",
    loading = false
}) {
    return (
        <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
            <p className="text-sm text-[var(--muted)]">{message}</p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
                <button onClick={onClose} className="btn-secondary" disabled={loading}>
                    Cancel
                </button>
                <button
                    onClick={onConfirm}
                    disabled={loading}
                    className="inline-flex items-center justify-center rounded-[0.625rem] bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                    {loading ? "Working..." : confirmLabel}
                </button>
            </div>
        </Modal>
    );
}

import { useRef, useState } from "react";
import { Upload, ScanLine, ArrowRight, FileImage } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Spinner } from "./ui/Spinner";
import api from "../lib/api";
import { getErrorMessage, formatMoney } from "../lib/format";
import { useAuth } from "../context/AuthContext";

export function ReceiptScannerModal({ open, onClose, onExtracted }) {
    const { user } = useAuth();
    const inputRef = useRef(null);
    const [dragOver, setDragOver] = useState(false);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [scanning, setScanning] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);

    const reset = () => {
        setFile(null);
        setPreview(null);
        setError("");
        setResult(null);
        setScanning(false);
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    const selectFile = (picked) => {
        if (!picked) return;
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(picked.type)) {
            setError("Upload a JPEG, PNG, or WEBP receipt image.");
            return;
        }
        if (picked.size > 5 * 1024 * 1024) {
            setError("Image size must be under 5MB.");
            return;
        }
        setError("");
        setResult(null);
        setFile(picked);
        const reader = new FileReader();
        reader.onload = () => setPreview(reader.result);
        reader.readAsDataURL(picked);
    };

    const handleScan = async () => {
        if (!file) return;
        setScanning(true);
        setError("");
        try {
            const form = new FormData();
            form.append("receipt", file);
            const { data } = await api.post("/receipts/scan", form);
            setResult(data.receipt);
        } catch (err) {
            setError(getErrorMessage(err, "Could not scan receipt. Try a clearer photo."));
        } finally {
            setScanning(false);
        }
    };

    return (
        <Modal
            open={open}
            onClose={handleClose}
            title="Scan receipt"
            description="Upload a bill or invoice to pull vendor, date, line items, and total automatically."
            maxWidth="max-w-xl"
        >
            {!result ? (
                <div className="space-y-4">
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragOver(false);
                            selectFile(e.dataTransfer.files?.[0]);
                        }}
                        onClick={() => inputRef.current?.click()}
                        className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                            dragOver
                                ? "border-orange-500 bg-orange-500/8"
                                : "border-[var(--border)] hover:border-orange-500/60"
                        }`}
                    >
                        <input
                            ref={inputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => selectFile(e.target.files?.[0])}
                        />
                        {preview ? (
                            <div className="space-y-3">
                                <img
                                    src={preview}
                                    alt="Receipt preview"
                                    className="max-h-56 mx-auto rounded-xl object-contain border border-[var(--border)]"
                                />
                                <p className="text-xs text-[var(--muted)] flex items-center justify-center gap-1.5">
                                    <FileImage className="h-3.5 w-3.5" />
                                    {file?.name}
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="h-12 w-12 rounded-xl bg-orange-500/10 text-orange-500 mx-auto flex items-center justify-center mb-3">
                                    <Upload className="h-5 w-5" />
                                </div>
                                <p className="text-sm font-medium">Drop a receipt photo here, or browse</p>
                                <p className="text-xs text-[var(--muted)] mt-1">
                                    JPEG, PNG, or WEBP up to 5MB
                                </p>
                            </>
                        )}
                    </div>

                    {error && (
                        <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-sm text-red-400">
                            {error}
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5">
                        <button onClick={handleClose} className="btn-secondary">
                            Cancel
                        </button>
                        <button
                            onClick={handleScan}
                            disabled={!file || scanning}
                            className="btn-primary"
                        >
                            {scanning ? (
                                <>
                                    <Spinner size="sm" className="border-white/30 border-t-white" />
                                    Reading receipt...
                                </>
                            ) : (
                                <>
                                    <ScanLine className="h-4 w-4" />
                                    Extract details
                                </>
                            )}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Merchant</span>
                            <span className="font-semibold">{result.vendor}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Date</span>
                            <span className="tabular">{result.date}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[var(--muted)]">Category</span>
                            <span>{result.category}</span>
                        </div>
                        {result.taxAmount > 0 && (
                            <div className="flex justify-between">
                                <span className="text-[var(--muted)]">Tax</span>
                                <span className="tabular">{formatMoney(result.taxAmount, user?.currency)}</span>
                            </div>
                        )}
                        <div className="flex justify-between pt-2 border-t border-[var(--border)] text-base font-bold">
                            <span>Total</span>
                            <span className="tabular text-orange-500">
                                {formatMoney(result.total, user?.currency)}
                            </span>
                        </div>
                    </div>

                    {result.items?.length > 0 && (
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)] mb-2">
                                Line items ({result.items.length})
                            </h4>
                            <div className="rounded-xl border border-[var(--border)] divide-y divide-[var(--border)] max-h-40 overflow-y-auto">
                                {result.items.map((item, idx) => (
                                    <div key={idx} className="px-3.5 py-2 flex justify-between text-sm">
                                        <span>
                                            {item.name}
                                            {item.quantity > 1 && (
                                                <span className="text-[var(--muted)] ml-1">×{item.quantity}</span>
                                            )}
                                        </span>
                                        <span className="tabular">{formatMoney(item.price, user?.currency)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button onClick={reset} className="btn-secondary">
                            Scan another
                        </button>
                        <button
                            onClick={() => {
                                const payload = result;
                                reset();
                                onExtracted(payload);
                            }}
                            className="btn-primary"
                        >
                            Use in expense
                            <ArrowRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
}

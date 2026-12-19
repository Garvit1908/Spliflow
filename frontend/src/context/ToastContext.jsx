import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback(
        (message, type = "success", duration = 3500) => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setToasts((prev) => [...prev, { id, message, type }]);
            setTimeout(() => dismiss(id), duration);
        },
        [dismiss]
    );

    const icons = {
        success: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />,
        error: <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />,
        info: <Info className="h-4 w-4 text-orange-500 shrink-0" />
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className="pointer-events-auto card-surface rounded-xl px-4 py-3 shadow-lg flex items-center gap-3 text-sm"
                        role="status"
                    >
                        {icons[toast.type] || icons.info}
                        <span className="flex-1">{toast.message}</span>
                        <button
                            onClick={() => dismiss(toast.id)}
                            aria-label="Dismiss notification"
                            className="text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    return useContext(ToastContext);
}

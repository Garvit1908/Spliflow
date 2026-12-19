import { AlertTriangle, RotateCw } from "lucide-react";

export function ErrorState({ message = "Could not load this section.", onRetry }) {
    return (
        <div className="card-surface rounded-2xl p-8 flex flex-col items-center justify-center text-center">
            <div className="h-11 w-11 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center mb-3">
                <AlertTriangle className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium">{message}</p>
            {onRetry && (
                <button onClick={onRetry} className="btn-secondary mt-4">
                    <RotateCw className="h-4 w-4" />
                    Try again
                </button>
            )}
        </div>
    );
}

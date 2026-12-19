export function Spinner({ size = "md", className = "" }) {
    const sizes = { sm: "h-4 w-4 border-2", md: "h-7 w-7 border-2", lg: "h-10 w-10 border-[3px]" };
    return (
        <span
            className={`inline-block rounded-full border-orange-500/30 border-t-orange-500 animate-spin ${
                sizes[size] || sizes.md
            } ${className}`}
            role="status"
            aria-label="Loading"
        />
    );
}

export function PageSkeleton() {
    return (
        <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="card-surface rounded-2xl p-5 h-28" />
                ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="card-surface rounded-2xl p-5 h-72 lg:col-span-2" />
                <div className="card-surface rounded-2xl p-5 h-72" />
            </div>
        </div>
    );
}

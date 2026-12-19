export function EmptyState({ icon: Icon, title, description, action }) {
    return (
        <div className="card-surface rounded-2xl p-10 flex flex-col items-center justify-center text-center">
            {Icon && (
                <div className="h-12 w-12 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center mb-4">
                    <Icon className="h-6 w-6" />
                </div>
            )}
            <h3 className="text-base font-semibold">{title}</h3>
            {description && (
                <p className="mt-1.5 text-sm text-[var(--muted)] max-w-sm">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

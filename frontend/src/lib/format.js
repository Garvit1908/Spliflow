export const CATEGORIES = [
    "Food",
    "Groceries",
    "Travel",
    "Utilities",
    "Entertainment",
    "Shopping",
    "Rent",
    "Other"
];

export const CATEGORY_COLORS = {
    Food: "#f97316",
    Groceries: "#22c55e",
    Travel: "#3b82f6",
    Utilities: "#eab308",
    Entertainment: "#a855f7",
    Shopping: "#ec4899",
    Rent: "#14b8a6",
    Other: "#71717a"
};

export const CURRENCY_SYMBOLS = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£"
};

export function formatMoney(amount, currency = "INR") {
    const value = Number(amount) || 0;
    const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
    const abs = Math.abs(value).toLocaleString("en-IN", {
        minimumFractionDigits: value % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2
    });
    return `${value < 0 ? "-" : ""}${symbol}${abs}`;
}

export function formatDate(dateInput) {
    if (!dateInput) return "";
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
    return err?.response?.data?.message || err?.message || fallback;
}

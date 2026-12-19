const EXPENSE_CATEGORIES = [
    "Food",
    "Groceries",
    "Travel",
    "Utilities",
    "Entertainment",
    "Shopping",
    "Rent",
    "Other"
];

const DEFAULT_BUDGETS = {
    Food: 5000,
    Groceries: 4000,
    Travel: 3000,
    Utilities: 2500,
    Entertainment: 2000,
    Shopping: 4000,
    Rent: 12000,
    Other: 2000
};

const SPLIT_MODES = ["equal", "exact", "percentage", "shares"];

module.exports = {
    EXPENSE_CATEGORIES,
    DEFAULT_BUDGETS,
    SPLIT_MODES
};

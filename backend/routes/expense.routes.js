const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth.middleware");
const { validate } = require("../validators/auth.validator");
const { createExpenseSchema, settleExpenseSchema } = require("../validators/app.validator");
const {
    listExpenses,
    createExpense,
    settleExpense,
    deleteExpense,
    getAnalytics,
    exportCsv
} = require("../controllers/expense.controller");

router.use(verifyToken);

router.get("/analytics", getAnalytics);
router.get("/export", exportCsv);
router.get("/", listExpenses);
router.post("/", validate(createExpenseSchema), createExpense);
router.post("/settle", validate(settleExpenseSchema), settleExpense);
router.delete("/:id", deleteExpense);

module.exports = router;

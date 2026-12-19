const mongoose = require("mongoose");
const { EXPENSE_CATEGORIES, SPLIT_MODES } = require("../utils/constants");

const splitItemSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        percentage: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },
        shares: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { _id: false }
);

const receiptLineItemSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },
        quantity: {
            type: Number,
            default: 1,
            min: 0
        },
        price: {
            type: Number,
            required: true,
            min: 0
        }
    },
    { _id: false }
);

const expenseSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },
        vendor: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120
        },
        amount: {
            type: Number,
            required: true,
            min: 0.01
        },
        taxAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        category: {
            type: String,
            enum: EXPENSE_CATEGORIES,
            default: "Other"
        },
        date: {
            type: Date,
            default: Date.now
        },
        paidBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        group: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Group",
            default: null
        },
        splitMode: {
            type: String,
            enum: SPLIT_MODES,
            default: "equal"
        },
        splits: {
            type: [splitItemSchema],
            default: []
        },
        isSettlement: {
            type: Boolean,
            default: false
        },
        settlementTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        receiptItems: {
            type: [receiptLineItemSchema],
            default: []
        },
        receiptScanned: {
            type: Boolean,
            default: false
        },
        notes: {
            type: String,
            default: "",
            trim: true,
            maxlength: 500
        }
    },
    { timestamps: true }
);

expenseSchema.index({ group: 1, date: -1 });
expenseSchema.index({ paidBy: 1, date: -1 });
expenseSchema.index({ "splits.user": 1, date: -1 });
expenseSchema.index({ paidBy: 1, category: 1, date: -1 });

module.exports = mongoose.model("Expense", expenseSchema);

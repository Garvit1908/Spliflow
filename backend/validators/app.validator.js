const { z } = require("zod");
const { EXPENSE_CATEGORIES, SPLIT_MODES } = require("../utils/constants");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, "Invalid identifier format");

const createGroupSchema = z
    .object({
        name: z.string().trim().min(2, "Group name must be at least 2 characters").max(80),
        description: z.string().trim().max(240).optional().default("")
    })
    .strict();

const joinGroupSchema = z
    .object({
        inviteCode: z
            .string()
            .trim()
            .toUpperCase()
            .length(8, "Invite code must be 8 characters")
            .regex(/^[A-Z0-9]{8}$/, "Invalid invite code format")
    })
    .strict();

const splitParticipantSchema = z
    .object({
        user: objectIdSchema,
        amount: z.coerce.number().min(0).optional(),
        percentage: z.coerce.number().min(0).max(100).optional(),
        shares: z.coerce.number().min(0).optional()
    })
    .strict();

const receiptLineItemSchema = z
    .object({
        name: z.string().trim().min(1).max(120),
        quantity: z.coerce.number().min(0).default(1),
        price: z.coerce.number().min(0)
    })
    .strict();

const createExpenseSchema = z
    .object({
        title: z.string().trim().min(1, "Title is required").max(120),
        vendor: z.string().trim().max(120).optional().default(""),
        amount: z.coerce.number().positive("Amount must be greater than zero").max(100000000),
        taxAmount: z.coerce.number().min(0).optional().default(0),
        category: z.enum(EXPENSE_CATEGORIES).optional().default("Other"),
        date: z.string().optional(),
        paidBy: objectIdSchema.optional(),
        group: objectIdSchema.nullable().optional().default(null),
        splitMode: z.enum(SPLIT_MODES).optional().default("equal"),
        splits: z.array(splitParticipantSchema).optional().default([]),
        receiptItems: z.array(receiptLineItemSchema).optional().default([]),
        receiptScanned: z.boolean().optional().default(false),
        notes: z.string().trim().max(500).optional().default("")
    })
    .strict()
    .superRefine((data, ctx) => {
        if (data.group && data.splits.length > 0) {
            if (data.splitMode === "exact") {
                const sum = data.splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
                if (Math.abs(sum - data.amount) > 0.01) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: ["splits"],
                        message: `Split amounts (${sum.toFixed(2)}) must equal total amount (${data.amount.toFixed(2)})`
                    });
                }
            } else if (data.splitMode === "percentage") {
                const pctSum = data.splits.reduce((acc, s) => acc + (Number(s.percentage) || 0), 0);
                if (Math.abs(pctSum - 100) > 0.01) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: ["splits"],
                        message: `Split percentages (${pctSum.toFixed(2)}%) must total 100%`
                    });
                }
            } else if (data.splitMode === "shares") {
                const shareSum = data.splits.reduce((acc, s) => acc + (Number(s.shares) || 0), 0);
                if (shareSum <= 0) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: ["splits"],
                        message: "Total shares must be greater than zero"
                    });
                }
            }
        }
    });

const settleExpenseSchema = z
    .object({
        group: objectIdSchema,
        fromUser: objectIdSchema,
        toUser: objectIdSchema,
        amount: z.coerce.number().positive("Settlement amount must be positive").max(100000000),
        notes: z.string().trim().max(300).optional().default("Settled up")
    })
    .strict()
    .refine((data) => data.fromUser !== data.toUser, {
        path: ["toUser"],
        message: "Payer and recipient cannot be the same user"
    });

const updateBudgetsSchema = z
    .object({
        currency: z.string().trim().min(1).max(6).optional(),
        monthlySavingsGoal: z.coerce.number().min(0).max(100000000).optional(),
        monthlyBudgets: z
            .record(z.enum(EXPENSE_CATEGORIES), z.coerce.number().min(0).max(100000000))
            .optional()
    })
    .strict();

module.exports = {
    createGroupSchema,
    joinGroupSchema,
    createExpenseSchema,
    settleExpenseSchema,
    updateBudgetsSchema,
    objectIdRegex
};

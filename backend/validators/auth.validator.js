const { z } = require("zod");

// Middleware to parse and replace req.body with sanitized, strictly-typed data
const validate = (schema) => (req, res, next) => {
    try {
        req.body = schema.parse(req.body);
        next();
    } catch (err) {
        if (err instanceof z.ZodError) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: err.errors.map((e) => ({
                    field: e.path.join("."),
                    message: e.message
                }))
            });
        }
        next(err);
    }
};

const passwordValidation = z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
        (val) => Buffer.byteLength(val, "utf8") <= 72,
        "Password must not exceed 72 bytes"
    );

const signupSchema = z
    .object({
        username: z
            .string()
            .trim()
            .min(2, "Username must be at least 2 characters")
            .max(50, "Username must be at most 50 characters"),
        email: z.string().trim().toLowerCase().email("Invalid email format"),
        password: passwordValidation
    })
    .strict();

const loginSchema = z
    .object({
        email: z.string().trim().toLowerCase().email("Invalid email format"),
        password: z.string().min(1, "Password is required")
    })
    .strict();

const verifyOtpSchema = z
    .object({
        email: z.string().trim().toLowerCase().email("Invalid email format"),
        otp: z
            .string()
            .length(6, "OTP must be exactly 6 digits")
            .regex(/^\d{6}$/, "OTP must contain digits only")
    })
    .strict();

const resendOtpSchema = z
    .object({
        email: z.string().trim().toLowerCase().email("Invalid email format")
    })
    .strict();

const forgotPasswordSchema = z
    .object({
        email: z.string().trim().toLowerCase().email("Invalid email format")
    })
    .strict();

const resetPasswordSchema = z
    .object({
        password: passwordValidation
    })
    .strict();

const googleLoginSchema = z
    .object({
        idToken: z.string().min(10, "Valid Google ID token is required")
    })
    .strict();

module.exports = {
    validate,
    signupSchema,
    loginSchema,
    verifyOtpSchema,
    resendOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    googleLoginSchema
};

const { z } = require("zod");

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    ACCESS_TOKEN_SECRET: z
        .string()
        .min(16, "ACCESS_TOKEN_SECRET must be at least 16 characters"),
    ACCESS_TOKEN_EXPIRY: z.string().default("15m"),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-2.0-flash"),
    GOOGLE_CLIENT_ID: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().default("SplitFlow <no-reply@splitflow.local>")
});

function loadEnv() {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        const details = parsed.error.issues
            .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
            .join("\n");
        console.error(`Environment validation failed:\n${details}`);
        process.exit(1);
    }
    return parsed.data;
}

module.exports = { loadEnv, envSchema };

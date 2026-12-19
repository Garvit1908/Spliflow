const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const { apiLimiter } = require("./middleware/rateLimiter.middleware");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/auth.routes");
const groupRoutes = require("./routes/group.routes");
const expenseRoutes = require("./routes/expense.routes");
const receiptRoutes = require("./routes/receipt.routes");

function createApp() {
    const app = express();

    app.set("trust proxy", 1);
    app.use(helmet());

    const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";
    app.use(
        cors({
            origin: allowedOrigin,
            credentials: true
        })
    );

    app.use(cookieParser());
    app.use(express.json({ limit: "10kb" }));
    app.use(express.urlencoded({ extended: false, limit: "10kb" }));

    const healthHandler = (_req, res) => {
        res.status(200).json({
            status: "online",
            service: "splitflow-api",
            ocrConfigured: Boolean(process.env.GEMINI_API_KEY),
            googleAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
            timestamp: new Date().toISOString()
        });
    };

    app.get("/health", healthHandler);
    app.get("/api/health", healthHandler);
    app.get("/api/v1/health", healthHandler);

    app.use("/api/v1", apiLimiter);
    app.use("/api/v1/auth", authRoutes);
    app.use("/api/v1/groups", groupRoutes);
    app.use("/api/v1/expenses", expenseRoutes);
    app.use("/api/v1/receipts", receiptRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

module.exports = createApp;

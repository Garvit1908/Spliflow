const { z } = require("zod");
const ApiError = require("../utils/ApiError");

const notFoundHandler = (req, res, next) => {
    next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

const errorHandler = (err, req, res, _next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal server error";
    let errors = err.errors || [];

    if (err instanceof z.ZodError) {
        statusCode = 400;
        message = "Validation failed";
        errors = err.errors.map((e) => ({
            field: e.path.join("."),
            message: e.message
        }));
    } else if (err.name === "CastError") {
        statusCode = 400;
        message = `Invalid value for ${err.path}`;
    } else if (err.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyPattern || {})[0] || "field";
        message = `Duplicate value for ${field}`;
    } else if (err.name === "ValidationError") {
        statusCode = 400;
        message = "Validation failed";
        errors = Object.values(err.errors).map((e) => ({
            field: e.path,
            message: e.message
        }));
    } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Unauthorized: Invalid or expired token";
    } else if (err.code === "LIMIT_FILE_SIZE") {
        statusCode = 413;
        message = "Receipt image must be smaller than 5MB";
    }

    if (statusCode >= 500 && process.env.NODE_ENV !== "test") {
        console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
    }

    const payload = {
        success: false,
        message
    };

    if (errors.length > 0) payload.errors = errors;
    if (process.env.NODE_ENV === "development" && statusCode >= 500) {
        payload.stack = err.stack;
    }

    return res.status(statusCode).json(payload);
};

module.exports = { errorHandler, notFoundHandler };

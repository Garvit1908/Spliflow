/**
 * Zero-dependency In-Memory Fixed-Window Rate Limiter
 */
const createRateLimiter = ({
    windowMs = 15 * 60 * 1000,
    max = 5,
    message = "Too many requests. Please try again later."
}) => {
    const hits = new Map();

    return (req, res, next) => {
        const ip = req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "global";
        const now = Date.now();
        const clientData = hits.get(ip) || { count: 0, resetTime: now + windowMs };

        if (now > clientData.resetTime) {
            clientData.count = 1;
            clientData.resetTime = now + windowMs;
        } else {
            clientData.count += 1;
        }

        hits.set(ip, clientData);

        if (hits.size > 2000) {
            for (const [key, val] of hits.entries()) {
                if (now > val.resetTime) hits.delete(key);
            }
        }

        if (clientData.count > max) {
            const retryAfterSec = Math.ceil((clientData.resetTime - now) / 1000);
            res.setHeader("Retry-After", retryAfterSec);
            return res.status(429).json({
                success: false,
                message: `${message} Please try again in ${retryAfterSec} seconds.`
            });
        }

        next();
    };
};

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many authentication attempts."
});

const otpLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 8,
    message: "Too many OTP attempts."
});

const forgotPasswordLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: "Too many password reset requests."
});

const scanLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many receipt scan requests."
});

const apiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 400,
    message: "API rate limit exceeded."
});

module.exports = {
    createRateLimiter,
    authLimiter,
    otpLimiter,
    forgotPasswordLimiter,
    scanLimiter,
    apiLimiter
};

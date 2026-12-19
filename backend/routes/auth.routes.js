const express = require("express");
const router = express.Router();

const {
    signup,
    verifyEmailOtp,
    resendOtp,
    login,
    refreshAccessToken,
    logout,
    googleLogin,
    forgotPassword,
    resetPassword,
    me,
    updatePreferences
} = require("../controllers/auth.controller");

const verifyToken = require("../middleware/auth.middleware");
const {
    authLimiter,
    otpLimiter,
    forgotPasswordLimiter
} = require("../middleware/rateLimiter.middleware");
const {
    validate,
    signupSchema,
    loginSchema,
    verifyOtpSchema,
    resendOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    googleLoginSchema
} = require("../validators/auth.validator");
const { updateBudgetsSchema } = require("../validators/app.validator");

// Public auth endpoints
router.post("/signup", authLimiter, validate(signupSchema), signup);
router.post("/verify-otp", otpLimiter, validate(verifyOtpSchema), verifyEmailOtp);
router.post("/resend-otp", otpLimiter, validate(resendOtpSchema), resendOtp);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/refresh-token", refreshAccessToken);
router.post("/forgot-password", forgotPasswordLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password/:token", forgotPasswordLimiter, validate(resetPasswordSchema), resetPassword);
router.post("/google", authLimiter, validate(googleLoginSchema), googleLogin);

// Protected auth endpoints
router.post("/logout", logout);
router.get("/me", verifyToken, me);
router.patch("/preferences", verifyToken, validate(updateBudgetsSchema), updatePreferences);

module.exports = router;

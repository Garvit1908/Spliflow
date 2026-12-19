const { OAuth2Client } = require("google-auth-library");
const User = require("../models/user.model");
const sendEmail = require("../utils/sendEmail");
const {
    hashToken,
    safeEqual,
    generateOpaqueToken,
    generateNumericOtp
} = require("../utils/crypto");

const getGoogleClient = () => {
    if (!process.env.GOOGLE_CLIENT_ID) return null;
    return new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
};

const getCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict"
});

const setAuthCookies = (res, accessToken, refreshToken) => {
    const opts = getCookieOptions();
    res.cookie("accessToken", accessToken, { ...opts, maxAge: 15 * 60 * 1000 });
    res.cookie("refreshToken", refreshToken, {
        ...opts,
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
};

const clearAuthCookies = (res) => {
    const opts = getCookieOptions();
    res.clearCookie("accessToken", opts);
    res.clearCookie("refreshToken", opts);
};

exports.signup = async (req, res) => {
    let createdUserId = null;
    try {
        const { username, email, password } = req.body;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(409).json({
                    success: false,
                    message: "An account with this email already exists"
                });
            }
            // Overwrite stale unverified account
            await User.findByIdAndDelete(existingUser._id);
        }

        const rawOtp = generateNumericOtp();

        const newUser = await User.create({
            username,
            email,
            password,
            isVerified: false,
            otp: hashToken(rawOtp),
            otpExpire: Date.now() + 5 * 60 * 1000,
            otpAttempts: 0,
            otpLastSentAt: Date.now()
        });
        createdUserId = newUser._id;

        await sendEmail({
            to: newUser.email,
            subject: "SplitFlow Verification Code",
            text: `Your SplitFlow verification code is ${rawOtp}. It expires in 5 minutes.`
        });

        const payload = {
            success: true,
            message: "Account registered. Please verify your email with the 6-digit code sent."
        };
        if (process.env.NODE_ENV !== "production" && !sendEmail.isSmtpConfigured()) {
            payload.devOtp = rawOtp;
        }
        return res.status(201).json(payload);
    } catch (err) {
        if (createdUserId) {
            await User.findByIdAndDelete(createdUserId).catch(() => {});
        }
        return res.status(500).json({
            success: false,
            message: "Registration failed. Please try again."
        });
    }
};

exports.verifyEmailOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        const user = await User.findOne({ email }).select("+otp +otpExpire +otpAttempts");
        if (!user || user.isVerified || !user.otp || !user.otpExpire) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired verification request"
            });
        }

        if (user.otpExpire < Date.now()) {
            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please request a new code."
            });
        }

        if (user.otpAttempts >= 5) {
            user.otp = undefined;
            user.otpExpire = undefined;
            await user.save({ validateBeforeSave: false });
            return res.status(400).json({
                success: false,
                message: "Maximum OTP attempts exceeded. Please request a fresh code."
            });
        }

        const hashedIncoming = hashToken(otp);
        if (!safeEqual(hashedIncoming, user.otp)) {
            user.otpAttempts += 1;
            await user.save({ validateBeforeSave: false });
            return res.status(400).json({
                success: false,
                message: "Invalid OTP code"
            });
        }

        user.isVerified = true;
        user.otp = undefined;
        user.otpExpire = undefined;
        user.otpAttempts = 0;

        const rawRefreshToken = generateOpaqueToken();
        user.refreshToken = hashToken(rawRefreshToken);
        await user.save({ validateBeforeSave: false });

        const accessToken = user.generateAccessToken();
        setAuthCookies(res, accessToken, rawRefreshToken);

        return res.status(200).json({
            success: true,
            message: "Email verified successfully",
            user: user.toSafeObject()
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Verification failed"
        });
    }
};

exports.resendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email }).select("+otpLastSentAt");

        if (!user || user.isVerified) {
            return res.status(400).json({
                success: false,
                message: "Invalid request"
            });
        }

        if (user.otpLastSentAt && Date.now() - user.otpLastSentAt < 60 * 1000) {
            const waitSec = Math.ceil((60 * 1000 - (Date.now() - user.otpLastSentAt)) / 1000);
            return res.status(429).json({
                success: false,
                message: `Please wait ${waitSec} seconds before requesting a new code.`
            });
        }

        const rawOtp = generateNumericOtp();
        user.otp = hashToken(rawOtp);
        user.otpExpire = Date.now() + 5 * 60 * 1000;
        user.otpAttempts = 0;
        user.otpLastSentAt = Date.now();
        await user.save({ validateBeforeSave: false });

        await sendEmail({
            to: user.email,
            subject: "New SplitFlow Verification Code",
            text: `Your new SplitFlow verification code is ${rawOtp}. It expires in 5 minutes.`
        });

        const payload = {
            success: true,
            message: "Fresh verification code sent"
        };
        if (process.env.NODE_ENV !== "production" && !sendEmail.isSmtpConfigured()) {
            payload.devOtp = rawOtp;
        }
        return res.status(200).json(payload);
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Failed to resend code"
        });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email }).select("+password");
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.isVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before logging in"
            });
        }

        const rawRefreshToken = generateOpaqueToken();
        user.refreshToken = hashToken(rawRefreshToken);
        user.previousRefreshToken = undefined;
        user.rotationGraceExpiresAt = undefined;
        await user.save({ validateBeforeSave: false });

        const accessToken = user.generateAccessToken();
        setAuthCookies(res, accessToken, rawRefreshToken);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            user: user.toSafeObject()
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

exports.refreshAccessToken = async (req, res) => {
    try {
        const incomingRefreshToken = req.cookies?.refreshToken;
        if (!incomingRefreshToken) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        const hashedIncomingToken = hashToken(incomingRefreshToken);
        const newRefreshToken = generateOpaqueToken();
        const hashedNewRefreshToken = hashToken(newRefreshToken);
        const graceExpiry = new Date(Date.now() + 15 * 1000);

        // Atomic single-winner rotation
        const rotatedUser = await User.findOneAndUpdate(
            { refreshToken: hashedIncomingToken },
            {
                $set: {
                    refreshToken: hashedNewRefreshToken,
                    previousRefreshToken: hashedIncomingToken,
                    rotationGraceExpiresAt: graceExpiry
                }
            },
            { new: true }
        );

        if (rotatedUser) {
            const newAccessToken = rotatedUser.generateAccessToken();
            setAuthCookies(res, newAccessToken, newRefreshToken);
            return res.status(200).json({
                success: true,
                message: "Tokens refreshed"
            });
        }

        // Concurrent request inside 15s grace window
        const graceUser = await User.findOne({
            previousRefreshToken: hashedIncomingToken,
            rotationGraceExpiresAt: { $gt: new Date() }
        });

        if (graceUser) {
            const freshAccessToken = graceUser.generateAccessToken();
            const opts = getCookieOptions();
            res.cookie("accessToken", freshAccessToken, {
                ...opts,
                maxAge: 15 * 60 * 1000
            });
            return res.status(200).json({
                success: true,
                message: "Access token refreshed"
            });
        }

        // Reuse detected after grace window: revoke session
        await User.findOneAndUpdate(
            {
                $or: [
                    { refreshToken: hashedIncomingToken },
                    { previousRefreshToken: hashedIncomingToken }
                ]
            },
            {
                $unset: {
                    refreshToken: 1,
                    previousRefreshToken: 1,
                    rotationGraceExpiresAt: 1
                }
            }
        );

        clearAuthCookies(res);
        return res.status(403).json({
            success: false,
            message: "Invalid session. Please login again."
        });
    } catch (err) {
        return res.status(401).json({
            success: false,
            message: "Refresh failed"
        });
    }
};

exports.logout = async (req, res) => {
    try {
        const incomingRefreshToken = req.cookies?.refreshToken;
        if (incomingRefreshToken) {
            const hashedToken = hashToken(incomingRefreshToken);
            await User.findOneAndUpdate(
                {
                    $or: [
                        { refreshToken: hashedToken },
                        { previousRefreshToken: hashedToken }
                    ]
                },
                {
                    $unset: {
                        refreshToken: 1,
                        previousRefreshToken: 1,
                        rotationGraceExpiresAt: 1
                    }
                }
            );
        }

        clearAuthCookies(res);
        return res.status(200).json({
            success: true,
            message: "Logged out successfully"
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Logout failed"
        });
    }
};

exports.googleLogin = async (req, res) => {
    try {
        const client = getGoogleClient();
        if (!client) {
            return res.status(503).json({
                success: false,
                message: "Google sign-in is not configured on this server"
            });
        }

        const { idToken } = req.body;
        const ticket = await client.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();
        const { sub: googleId, email, name, email_verified } = payload;

        if (!email_verified) {
            return res.status(403).json({
                success: false,
                message: "Unverified Google accounts cannot be used"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        let user = await User.findOne({ email: normalizedEmail });

        if (user) {
            // Wipe unverified local credentials before linking Google
            if (!user.isVerified) {
                user.password = undefined;
                user.otp = undefined;
                user.otpExpire = undefined;
                user.otpAttempts = 0;
            }
            if (!user.googleId) {
                user.googleId = googleId;
            }
            user.isVerified = true;
            await user.save({ validateBeforeSave: false });
        } else {
            user = await User.create({
                username: name || normalizedEmail.split("@")[0],
                email: normalizedEmail,
                googleId,
                isVerified: true
            });
        }

        const rawRefreshToken = generateOpaqueToken();
        user.refreshToken = hashToken(rawRefreshToken);
        user.previousRefreshToken = undefined;
        user.rotationGraceExpiresAt = undefined;
        await user.save({ validateBeforeSave: false });

        const accessToken = user.generateAccessToken();
        setAuthCookies(res, accessToken, rawRefreshToken);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            user: user.toSafeObject()
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Google authentication failed"
        });
    }
};

exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (user) {
            const rawToken = generateOpaqueToken();
            user.resetPasswordToken = hashToken(rawToken);
            user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
            await user.save({ validateBeforeSave: false });

            const resetUrl = `${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password/${rawToken}`;
            await sendEmail({
                to: user.email,
                subject: "Reset your SplitFlow password",
                text: `Reset your password at: ${resetUrl}. This link expires in 10 minutes.`
            }).catch(() => {});
        }

        return res.status(200).json({
            success: true,
            message: "If an account with that email exists, password reset instructions have been sent."
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Failed to process request"
        });
    }
};

exports.resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body;

        const hashedToken = hashToken(token);
        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() }
        }).select("+password");

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired reset token"
            });
        }

        user.password = password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        user.refreshToken = undefined;
        user.previousRefreshToken = undefined;
        user.rotationGraceExpiresAt = undefined;
        await user.save();

        clearAuthCookies(res);
        return res.status(200).json({
            success: true,
            message: "Password reset successful. Please login with your new credentials."
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Password reset failed"
        });
    }
};

exports.me = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: req.user.toSafeObject()
    });
};

exports.updatePreferences = async (req, res) => {
    try {
        const { currency, monthlySavingsGoal, monthlyBudgets } = req.body;
        const updates = {};

        if (currency !== undefined) updates.currency = currency;
        if (monthlySavingsGoal !== undefined) updates.monthlySavingsGoal = monthlySavingsGoal;
        if (monthlyBudgets) {
            for (const [category, limit] of Object.entries(monthlyBudgets)) {
                updates[`monthlyBudgets.${category}`] = limit;
            }
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        return res.status(200).json({
            success: true,
            message: "Preferences updated",
            user: updatedUser.toSafeObject()
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Failed to update preferences"
        });
    }
};

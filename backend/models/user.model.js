const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { DEFAULT_BUDGETS } = require("../utils/constants");

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },
        password: {
            type: String,
            required: function () {
                return !this.googleId;
            },
            select: false,
            validate: {
                validator: function (v) {
                    if (!v) return true;
                    return Buffer.byteLength(v, "utf8") <= 72;
                },
                message: "Password must not exceed 72 bytes"
            }
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true
        },
        isVerified: {
            type: Boolean,
            default: false
        },
        currency: {
            type: String,
            default: "INR",
            trim: true,
            maxlength: 6
        },
        monthlySavingsGoal: {
            type: Number,
            default: 10000,
            min: 0
        },
        monthlyBudgets: {
            type: Map,
            of: Number,
            default: () => ({ ...DEFAULT_BUDGETS })
        },
        // Opaque Refresh Token (stored as SHA-256 hash)
        refreshToken: {
            type: String,
            select: false
        },
        previousRefreshToken: {
            type: String,
            select: false
        },
        rotationGraceExpiresAt: {
            type: Date,
            select: false
        },
        // OTP Cycle Fields
        otp: {
            type: String,
            select: false
        },
        otpExpire: {
            type: Date,
            select: false
        },
        otpAttempts: {
            type: Number,
            default: 0,
            select: false
        },
        otpLastSentAt: {
            type: Date,
            select: false
        },
        // Password Reset Fields
        resetPasswordToken: {
            type: String,
            select: false
        },
        resetPasswordExpire: {
            type: Date,
            select: false
        }
    },
    { timestamps: true }
);

// Mongoose 9 Async Hook (no next callback)
userSchema.pre("save", async function () {
    if (this.isModified("password") && this.password) {
        this.password = await bcrypt.hash(this.password, 10);
    }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.password) return false;
    return bcrypt.compare(candidatePassword, this.password);
};

// Access token (15m JWT, pinned HS256)
userSchema.methods.generateAccessToken = function () {
    return jwt.sign(
        { id: this._id, email: this.email },
        process.env.ACCESS_TOKEN_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m"
        }
    );
};

userSchema.methods.toSafeObject = function () {
    const budgetsObj = this.monthlyBudgets instanceof Map
        ? Object.fromEntries(this.monthlyBudgets.entries())
        : (this.monthlyBudgets || { ...DEFAULT_BUDGETS });

    return {
        id: this._id,
        username: this.username,
        email: this.email,
        isVerified: this.isVerified,
        currency: this.currency || "INR",
        monthlySavingsGoal: this.monthlySavingsGoal ?? 10000,
        monthlyBudgets: budgetsObj
    };
};

module.exports = mongoose.model("User", userSchema);

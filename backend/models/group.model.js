const mongoose = require("mongoose");
const { generateInviteCode } = require("../utils/crypto");

const groupMemberSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        role: {
            type: String,
            enum: ["admin", "member"],
            default: "member"
        },
        joinedAt: {
            type: Date,
            default: Date.now
        }
    },
    { _id: false }
);

const groupSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },
        description: {
            type: String,
            default: "",
            trim: true,
            maxlength: 240
        },
        inviteCode: {
            type: String,
            unique: true,
            uppercase: true,
            trim: true,
            default: generateInviteCode
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        members: {
            type: [groupMemberSchema],
            default: []
        }
    },
    { timestamps: true }
);

groupSchema.index({ "members.user": 1, updatedAt: -1 });

module.exports = mongoose.model("Group", groupSchema);

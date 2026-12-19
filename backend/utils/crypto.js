const crypto = require("crypto");

const hashToken = (token) => {
    return crypto.createHash("sha256").update(String(token)).digest("hex");
};

const safeEqual = (a, b) => {
    if (!a || !b) return false;
    const bufA = Buffer.from(String(a), "utf8");
    const bufB = Buffer.from(String(b), "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
};

const generateOpaqueToken = (bytes = 32) => {
    return crypto.randomBytes(bytes).toString("hex");
};

const generateNumericOtp = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

const generateInviteCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 8; i += 1) {
        code += chars[crypto.randomInt(0, chars.length)];
    }
    return code;
};

module.exports = {
    hashToken,
    safeEqual,
    generateOpaqueToken,
    generateNumericOtp,
    generateInviteCode
};

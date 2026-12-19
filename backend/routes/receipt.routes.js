const express = require("express");
const multer = require("multer");
const router = express.Router();

const verifyToken = require("../middleware/auth.middleware");
const { scanLimiter } = require("../middleware/rateLimiter.middleware");
const ApiError = require("../utils/ApiError");
const { scanReceipt, getScannerStatus } = require("../controllers/receipt.controller");

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIMES.has(file.mimetype)) {
            return cb(ApiError.badRequest("Only JPEG, PNG, and WEBP receipt images are allowed"));
        }
        cb(null, true);
    }
});

router.use(verifyToken);

router.get("/status", getScannerStatus);
router.post("/scan", scanLimiter, upload.single("receipt"), scanReceipt);

module.exports = router;

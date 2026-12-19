const { GoogleGenerativeAI } = require("@google/generative-ai");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { EXPENSE_CATEGORIES } = require("../utils/constants");

function extractJsonBlock(rawText) {
    if (!rawText) throw new Error("Empty model response");
    const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonStr = fenced ? fenced[1].trim() : rawText.trim();
    const start = jsonStr.indexOf("{");
    const end = jsonStr.lastIndexOf("}");
    if (start === -1 || end === -1) {
        throw new Error("Could not locate JSON object in receipt response");
    }
    return JSON.parse(jsonStr.slice(start, end + 1));
}

exports.getScannerStatus = asyncHandler(async (_req, res) => {
    return new ApiResponse(200, "Scanner status", {
        configured: Boolean(process.env.GEMINI_API_KEY)
    }).send(res);
});

exports.scanReceipt = asyncHandler(async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
        throw ApiError.internal("Receipt scanning is unavailable until GEMINI_API_KEY is configured");
    }

    if (!req.file) {
        throw ApiError.badRequest("Please upload a receipt image (JPEG, PNG, or WEBP)");
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
        model: process.env.GEMINI_MODEL || "gemini-2.0-flash"
    });

    const prompt = [
        "Extract structured receipt fields from this image and return ONLY valid JSON.",
        "Schema:",
        "{",
        '  "vendor": "string (merchant or store name)",',
        '  "date": "YYYY-MM-DD (today if unreadable)",',
        `  "category": "one of: ${EXPENSE_CATEGORIES.join(", ")}",`,
        '  "items": [{ "name": "string", "quantity": number, "price": number }],',
        '  "taxAmount": number,',
        '  "total": number',
        "}",
        "Rules:",
        "- Return numbers without currency symbols.",
        "- Ensure taxAmount is 0 if no tax is visible.",
        "- Do not include markdown commentary outside the JSON."
    ].join("\n");

    const imagePart = {
        inlineData: {
            data: req.file.buffer.toString("base64"),
            mimeType: req.file.mimetype
        }
    };

    const result = await model.generateContent([prompt, imagePart]);
    const rawText = result.response.text();

    let parsed;
    try {
        parsed = extractJsonBlock(rawText);
    } catch {
        throw ApiError.internal("Could not read receipt details clearly. Try a sharper photo.");
    }

    const normalizedItems = Array.isArray(parsed.items)
        ? parsed.items
              .filter((item) => item && item.name)
              .map((item) => ({
                  name: String(item.name).trim().slice(0, 120),
                  quantity: Math.max(Number(item.quantity) || 1, 0),
                  price: Math.max(Number(item.price) || 0, 0)
              }))
        : [];

    const category = EXPENSE_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : "Other";

    const rawDate = parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
        ? parsed.date
        : new Date().toISOString().slice(0, 10);

    const extracted = {
        vendor: String(parsed.vendor || "Unknown merchant").trim().slice(0, 120),
        date: rawDate,
        category,
        items: normalizedItems,
        taxAmount: Math.max(Number(parsed.taxAmount) || 0, 0),
        total: Math.max(Number(parsed.total) || 0, 0)
    };

    return new ApiResponse(200, "Receipt scanned successfully", { receipt: extracted }).send(res);
});

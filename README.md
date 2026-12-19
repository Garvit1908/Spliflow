# SplitFlow (Fairshare)

A MERN personal finance tracker and group bill splitter with receipt scanning (Gemini Vision OCR), greedy debt simplification, category budgets, CSV export, and dual-token authentication with email OTP verification.

## Features

- **Group Expense Splitting:** Equal, exact, percentage (validated to 100%), and shares/ratios splits with ±0.01 rounding tolerance and deterministic cent distribution.
- **Debt Simplification:** Greedy minimum-cash-flow algorithm that collapses circular tabs and minimizes settlement transactions per group.
- **Receipt Scanner (Gemini Vision OCR):** Upload JPEG/PNG/WEBP receipts (up to 5 MB) to extract vendor, date, category, itemized line items, taxes, and total into an editable expense form.
- **Personal Budgets & Analytics:** Monthly spending caps across 8 categories with 70% warning and 90% critical alerts, 6-month spending velocity chart, category breakdown, and CSV export.
- **Authentication & Security:**
  - Short-lived HS256 JWT access token (15m) + rotating opaque refresh token (7d, SHA-256 hashed in MongoDB) in `httpOnly`, `sameSite: "strict"` cookies.
  - Atomic refresh rotation via `findOneAndUpdate` with a 15s grace window for concurrent requests and reuse revocation.
  - 6-digit email OTP verification (SHA-256 hashed, 5m TTL, max 5 attempts, 60s resend cooldown) with rollback on email delivery failure.
  - Password reset tokens (SHA-256 hashed, 10m TTL, revokes all active sessions) and optional Google OAuth (`google-auth-library`).
  - Zod strict validation on request bodies, 72-byte password cap, Helmet headers, in-memory rate limiting per route group, and multi-tenant query scoping.

## Project Structure

```text
Fairshare/
├── backend/
│   ├── config/          # Zod env validator & MongoDB connection
│   ├── controllers/     # Auth, groups, expenses, receipt scanner
│   ├── middleware/      # JWT verify, rate limiters, error handler
│   ├── models/          # User, Group, Expense Mongoose schemas
│   ├── routes/          # Express route definitions under /api/v1
│   ├── scripts/         # seed.js and testSuite.js
│   ├── utils/           # Crypto, debt simplifier, ApiError/ApiResponse, email
│   ├── validators/      # Zod request schemas
│   ├── app.js
│   └── server.js
└── frontend/
    └── src/
        ├── components/  # Layout, ReceiptScannerModal, ExpenseModal, UI primitives
        ├── context/     # Auth, Theme (dark/light), Toast
        ├── lib/         # Axios single-flight refresh client & formatters
        └── pages/       # Landing, Auth flow, Dashboard, Expenses, Groups, Budgets
```

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB (local or MongoDB Atlas)
- Optional: Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) for live receipt OCR
- Optional: SMTP credentials for live OTP / password reset emails (in development, codes are printed to the backend console when SMTP is unset)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGODB_URI and a 32+ char ACCESS_TOKEN_SECRET
npm test      # Runs unit, validator, debt-simplifier, and HTTP security tests
npm run seed  # Optional: inserts 3 demo users and a sample group
npm run dev   # Starts API on http://localhost:5000
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev   # Starts Vite app on http://localhost:5173
```

### Demo Accounts (after `npm run seed`)

All demo users share password `Password123!` and invite code `FLAT4020`:
- `garvit@splitflow.dev`
- `aman@splitflow.dev`
- `sneha@splitflow.dev`

## Known Auth Limitations

- **Single session per user:** Logging in on a second device replaces the first device's refresh token. Multi-device support requires a separate sessions collection.
- **In-memory rate limiter:** Counts are stored per Node.js process. Use a Redis-backed store for multi-instance or serverless deployments.
- **Same-site cookies:** `sameSite: "strict"` requires frontend and API on the same registrable domain. For cross-domain hosting, switch to `sameSite: "none"` with `secure: true` and CSRF protection.
- **Access token window:** Issued access JWTs remain valid until expiry (15m) after logout or password reset.

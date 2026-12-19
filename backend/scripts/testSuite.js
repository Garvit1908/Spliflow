process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test_secret_value_longer_than_32_characters_1234";
process.env.CLIENT_URL = "http://localhost:5173";

const assert = require("assert");
const http = require("http");
const createApp = require("../app");
const {
    hashToken,
    safeEqual,
    generateNumericOtp,
    generateOpaqueToken,
    generateInviteCode
} = require("../utils/crypto");
const {
    computeNetBalances,
    simplifyDebts,
    calculateSplits
} = require("../utils/debtSimplifier");
const {
    signupSchema,
    verifyOtpSchema
} = require("../validators/auth.validator");
const {
    createExpenseSchema,
    settleExpenseSchema
} = require("../validators/app.validator");

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        passed += 1;
        console.log(`  PASS: ${name}`);
    } catch (err) {
        failed += 1;
        console.error(`  FAIL: ${name} -> ${err.message}`);
    }
}

function request(server, path) {
    const addr = server.address();
    return new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${addr.port}${path}`, (res) => {
            let body = "";
            res.on("data", (chunk) => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
        });
        req.on("error", reject);
    });
}

async function run() {
    console.log("Running SplitFlow backend test suite...\n");

    await test("generateNumericOtp returns 6-digit numeric string", () => {
        const otp = generateNumericOtp();
        assert.match(otp, /^\d{6}$/);
    });

    await test("hashToken returns 64-char SHA-256 hex digest", () => {
        const digest = hashToken("123456");
        assert.match(digest, /^[0-9a-f]{64}$/);
        assert.strictEqual(safeEqual(digest, hashToken("123456")), true);
        assert.strictEqual(safeEqual(digest, hashToken("654321")), false);
    });

    await test("generateOpaqueToken returns unique 64-char hex tokens", () => {
        const t1 = generateOpaqueToken();
        const t2 = generateOpaqueToken();
        assert.match(t1, /^[0-9a-f]{64}$/);
        assert.notStrictEqual(t1, t2);
    });

    await test("generateInviteCode returns 8-char alphanumeric code", () => {
        assert.match(generateInviteCode(), /^[A-Z0-9]{8}$/);
    });

    await test("signupSchema accepts valid payload and lowercases email", () => {
        const parsed = signupSchema.parse({
            username: " Garvit ",
            email: "GARVIT@Example.com",
            password: "Password123!"
        });
        assert.strictEqual(parsed.username, "Garvit");
        assert.strictEqual(parsed.email, "garvit@example.com");
    });

    await test("signupSchema rejects password over 72 UTF-8 bytes", () => {
        assert.throws(() =>
            signupSchema.parse({
                username: "Test",
                email: "a@b.com",
                password: "a".repeat(73)
            })
        );
    });

    await test("signupSchema rejects NoSQL object injection in email", () => {
        assert.throws(() =>
            signupSchema.parse({
                username: "Attacker",
                email: { $ne: null },
                password: "Password123!"
            })
        );
    });

    await test("verifyOtpSchema validates 6-digit string OTP", () => {
        assert.doesNotThrow(() => verifyOtpSchema.parse({ email: "a@b.com", otp: "042199" }));
        assert.throws(() => verifyOtpSchema.parse({ email: "a@b.com", otp: "12345" }));
        assert.throws(() => verifyOtpSchema.parse({ email: "a@b.com", otp: "abcdef" }));
    });

    await test("createExpenseSchema accepts balanced splits with rounding tolerance", () => {
        const id = "507f1f77bcf86cd799439011";
        assert.doesNotThrow(() =>
            createExpenseSchema.parse({
                title: "Dinner",
                amount: 100,
                group: id,
                splitMode: "exact",
                splits: [
                    { user: id, amount: 33.33 },
                    { user: id, amount: 33.33 },
                    { user: id, amount: 33.34 }
                ]
            })
        );
    });

    await test("createExpenseSchema rejects unbalanced exact splits", () => {
        const id = "507f1f77bcf86cd799439011";
        assert.throws(() =>
            createExpenseSchema.parse({
                title: "Dinner",
                amount: 1000,
                group: id,
                splitMode: "exact",
                splits: [
                    { user: id, amount: 400 },
                    { user: id, amount: 200 }
                ]
            })
        );
    });

    await test("createExpenseSchema rejects percentage splits not totaling 100", () => {
        const id = "507f1f77bcf86cd799439011";
        assert.throws(() =>
            createExpenseSchema.parse({
                title: "Cab",
                amount: 500,
                group: id,
                splitMode: "percentage",
                splits: [
                    { user: id, percentage: 60 },
                    { user: id, percentage: 30 }
                ]
            })
        );
    });

    await test("settleExpenseSchema rejects self-settlement", () => {
        const id = "507f1f77bcf86cd799439011";
        assert.throws(() =>
            settleExpenseSchema.parse({
                group: id,
                fromUser: id,
                toUser: id,
                amount: 200
            })
        );
    });

    await test("calculateSplits distributes 3-way remainder cents accurately", () => {
        const splits = calculateSplits({
            totalAmount: 100,
            splitMode: "equal",
            participants: [{ user: "u1" }, { user: "u2" }, { user: "u3" }]
        });
        const total = Math.round(splits.reduce((acc, s) => acc + s.amount, 0) * 100) / 100;
        assert.strictEqual(total, 100);
        assert.strictEqual(splits[0].amount, 33.34);
        assert.strictEqual(splits[1].amount, 33.33);
        assert.strictEqual(splits[2].amount, 33.33);
    });

    await test("calculateSplits supports percentage and shares modes", () => {
        const pct = calculateSplits({
            totalAmount: 200,
            splitMode: "percentage",
            participants: [
                { user: "u1", percentage: 25 },
                { user: "u2", percentage: 75 }
            ]
        });
        assert.strictEqual(pct[0].amount, 50);
        assert.strictEqual(pct[1].amount, 150);

        const shares = calculateSplits({
            totalAmount: 120,
            splitMode: "shares",
            participants: [
                { user: "u1", shares: 1 },
                { user: "u2", shares: 2 }
            ]
        });
        assert.strictEqual(shares[0].amount, 40);
        assert.strictEqual(shares[1].amount, 80);
    });

    await test("simplifyDebts collapses circular debts to zero transactions", () => {
        const balances = computeNetBalances(
            [
                { paidBy: "A", amount: 100, splits: [{ user: "B", amount: 100 }] },
                { paidBy: "B", amount: 100, splits: [{ user: "C", amount: 100 }] },
                { paidBy: "C", amount: 100, splits: [{ user: "A", amount: 100 }] }
            ],
            ["A", "B", "C"]
        );
        const txs = simplifyDebts(balances);
        assert.strictEqual(txs.length, 0);
    });

    await test("simplifyDebts minimizes multi-person settlements", () => {
        const balances = computeNetBalances(
            [
                {
                    paidBy: "A",
                    amount: 300,
                    splits: [
                        { user: "A", amount: 100 },
                        { user: "B", amount: 100 },
                        { user: "C", amount: 100 }
                    ]
                },
                {
                    paidBy: "B",
                    amount: 100,
                    isSettlement: true,
                    settlementTo: "A"
                }
            ],
            ["A", "B", "C"]
        );
        const txs = simplifyDebts(balances);
        assert.strictEqual(txs.length, 1);
        assert.deepStrictEqual(txs[0], { from: "C", to: "A", amount: 100 });
    });

    const app = createApp();
    const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });

    try {
        await test("GET /api/v1/health returns 200 with Helmet headers", async () => {
            const res = await request(server, "/api/v1/health");
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.headers["x-content-type-options"], "nosniff");
            assert.ok(res.headers["x-frame-options"]);
            const data = JSON.parse(res.body);
            assert.strictEqual(data.status, "online");
        });

        await test("Protected routes reject unauthenticated access with 401", async () => {
            const res = await request(server, "/api/v1/groups");
            assert.strictEqual(res.status, 401);
            const res2 = await request(server, "/api/v1/expenses/analytics");
            assert.strictEqual(res2.status, 401);
            const res3 = await request(server, "/api/v1/auth/me");
            assert.strictEqual(res3.status, 401);
        });

        await test("Unknown route returns structured 404", async () => {
            const res = await request(server, "/api/v1/does-not-exist");
            assert.strictEqual(res.status, 404);
            const data = JSON.parse(res.body);
            assert.strictEqual(data.success, false);
        });
    } finally {
        server.close();
    }

    console.log(`\nResults: ${passed} passed, ${failed} failed.`);
    if (failed > 0) process.exit(1);
}

run().catch((err) => {
    console.error("Test suite crashed:", err);
    process.exit(1);
});

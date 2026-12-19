require("dotenv").config();
const { connectDB, disconnectDB } = require("../config/db");
const User = require("../models/user.model");
const Group = require("../models/group.model");
const Expense = require("../models/expense.model");

async function seed() {
    if (!process.env.MONGODB_URI) {
        console.error("Set MONGODB_URI in backend/.env before seeding.");
        process.exit(1);
    }

    await connectDB(process.env.MONGODB_URI);

    const demoUsers = [
        { username: "Garvit Saini", email: "garvit@splitflow.dev", password: "Password123!" },
        { username: "Aman Verma", email: "aman@splitflow.dev", password: "Password123!" },
        { username: "Sneha Patel", email: "sneha@splitflow.dev", password: "Password123!" }
    ];

    const users = [];
    for (const data of demoUsers) {
        let user = await User.findOne({ email: data.email });
        if (!user) {
            user = await User.create({
                ...data,
                isVerified: true
            });
        }
        users.push(user);
    }

    const [garvit, aman, sneha] = users;

    let flatGroup = await Group.findOne({ inviteCode: "FLAT4020" });
    if (!flatGroup) {
        flatGroup = await Group.create({
            name: "Flat 402",
            description: "Shared apartment rent, groceries, and utilities",
            inviteCode: "FLAT4020",
            createdBy: garvit._id,
            members: [
                { user: garvit._id, role: "admin" },
                { user: aman._id, role: "member" },
                { user: sneha._id, role: "member" }
            ]
        });
    }

    const existingCount = await Expense.countDocuments({ group: flatGroup._id });
    if (existingCount === 0) {
        const now = new Date();
        const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

        await Expense.insertMany([
            {
                title: "Monthly Wi-Fi & Electricity",
                vendor: "ACT Fibernet",
                amount: 2400,
                category: "Utilities",
                date: daysAgo(12),
                paidBy: garvit._id,
                group: flatGroup._id,
                splitMode: "equal",
                splits: [
                    { user: garvit._id, amount: 800, percentage: 33.33, shares: 1 },
                    { user: aman._id, amount: 800, percentage: 33.33, shares: 1 },
                    { user: sneha._id, amount: 800, percentage: 33.34, shares: 1 }
                ]
            },
            {
                title: "Weekly Groceries",
                vendor: "BigBasket",
                amount: 1850,
                category: "Groceries",
                date: daysAgo(6),
                paidBy: aman._id,
                group: flatGroup._id,
                splitMode: "equal",
                splits: [
                    { user: garvit._id, amount: 616.67, percentage: 33.33, shares: 1 },
                    { user: aman._id, amount: 616.67, percentage: 33.33, shares: 1 },
                    { user: sneha._id, amount: 616.66, percentage: 33.34, shares: 1 }
                ]
            },
            {
                title: "Weekend Dinner",
                vendor: "Town Table Bistro",
                amount: 2100,
                category: "Food",
                date: daysAgo(2),
                paidBy: garvit._id,
                group: flatGroup._id,
                splitMode: "percentage",
                splits: [
                    { user: garvit._id, amount: 840, percentage: 40, shares: 0 },
                    { user: aman._id, amount: 630, percentage: 30, shares: 0 },
                    { user: sneha._id, amount: 630, percentage: 30, shares: 0 }
                ]
            },
            {
                title: "Coffee & Breakfast",
                vendor: "Blue Tokai",
                amount: 480,
                category: "Food",
                date: daysAgo(1),
                paidBy: garvit._id,
                group: null,
                splitMode: "equal",
                splits: [{ user: garvit._id, amount: 480, percentage: 100, shares: 1 }]
            }
        ]);
    }

    console.log("Seed complete. Demo logins (password: Password123!):");
    demoUsers.forEach((u) => console.log(`  - ${u.email}`));
    console.log("Invite code: FLAT4020");

    await disconnectDB();
}

seed().catch((err) => {
    console.error("Seed error:", err.message);
    process.exit(1);
});

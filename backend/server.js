require("dotenv").config();

const { loadEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const createApp = require("./app");

async function start() {
    const env = loadEnv();
    await connectDB(env.MONGODB_URI);

    const app = createApp();
    const server = app.listen(env.PORT, () => {
        console.log(`SplitFlow API listening on http://localhost:${env.PORT}`);
        console.log(
            `Integrations — OCR: ${env.GEMINI_API_KEY ? "configured" : "unset"}, Google OAuth: ${
                env.GOOGLE_CLIENT_ID ? "configured" : "unset"
            }`
        );
    });

    const shutdown = async (signal) => {
        console.log(`\nReceived ${signal}. Closing server gracefully...`);
        server.close(async () => {
            await disconnectDB();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
});

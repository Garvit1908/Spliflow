const mongoose = require("mongoose");

async function connectDB(uri) {
    mongoose.set("strictQuery", true);
    const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
}

async function disconnectDB() {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
        console.log("MongoDB connection closed");
    }
}

module.exports = { connectDB, disconnectDB };

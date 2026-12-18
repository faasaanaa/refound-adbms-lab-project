
const { MongoClient } = require("mongodb");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

const client = new MongoClient(process.env.MONGO_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000
});

let db;

async function connectDB() {
    if (db) return db;

    await client.connect();

    const database = client.db(process.env.DB_NAME || "adbms_lab_project");
    await database.command({ ping: 1 });

    db = database;

    console.log("MongoDB connected successfully");
    console.log("Database:", db.databaseName);

    return db;
}

function getDB() {
    if (!db) {
        throw new Error("Database is not connected");
    }

    return db;
}

module.exports = { client, connectDB, getDB };

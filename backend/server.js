
const express = require("express");
const helmet = require("helmet");
const path = require("path");

const {
    connectDB,
    getDB,
    client
} = require("./config/db");

const apiRoutes = require("./routes/api");
const errorHandler = require("./middleware/error");
const { createReportIndexes } = require("./services/reportDuplicates");

const app = express();

app.disable("x-powered-by");

app.use(helmet());

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({
    extended: false
}));

app.use("/uploads", express.static(
    path.join(__dirname, "uploads")
));

app.get("/api/health", async (req, res, next) => {
    try {
        const db = getDB();

        await db.command({ ping: 1 });

        const hello = await db.admin().command({
            hello: 1
        });

        res.json({
            success: true,
            application: "REFOUND",
            database: db.databaseName,
            replicaSet: hello.setName || null,
            transactionsSupported: Boolean(
                hello.setName && hello.isWritablePrimary
            )
        });
    } catch (error) {
        next(error);
    }
});

app.use("/api", apiRoutes);

app.use((req, res) => {
    res.status(404).json({
        message: "API endpoint not found"
    });
});

app.use(errorHandler);

async function startServer() {
    try {
        if (
            !process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32 ||
            process.env.JWT_SECRET.includes("REPLACE")
        ) {
            throw new Error("Configure a secure JWT_SECRET");
        }

        const db = await connectDB();
        await createReportIndexes(db.collection("items"));

        const port = process.env.PORT || 4000;

        app.listen(port, "127.0.0.1", () => {
            console.log("\nREFOUND API ONLINE");
            console.log(`http://localhost:${port}`);
            console.log("Authentication ready");
        });
    } catch (error) {
        console.error(error.message);
        await client.close();
        process.exit(1);
    }
}

startServer();

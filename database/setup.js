
const { connectDB, client } = require("../backend/config/db");

const { applyValidators } = require("./schema/validators");
const { createIndexes } = require("./indexes/indexes");

async function testValidation(db) {
    const invalidUser = {
        email: "invalid@gmail.com",
        sapId: "123",
        role: "unknown",
        createdAt: new Date()
    };

    try {
        const result = await db
            .collection("users")
            .insertOne(invalidUser);

        await db.collection("users").deleteOne({
            _id: result.insertedId
        });

        throw new Error("Invalid document was accepted");

    } catch (error) {
        if (error.code !== 121) {
            throw error;
        }

        console.log("[PASS] Invalid document rejected");
        console.log("MongoDB error code:", error.code);
    }
}

async function setupDatabase() {
    try {
        const db = await connectDB();

        console.log("\n===== REFOUND DATABASE SETUP =====\n");

        const hello = await db.admin().command({
            hello: 1
        });

        console.log(
            "MongoDB mode:",
            hello.setName || "Standalone"
        );

        console.log(
            "Transactions supported:",
            Boolean(hello.setName && hello.isWritablePrimary)
        );

        await applyValidators(db);
        await createIndexes(db);
        await testValidation(db);

        const collections = await db
            .listCollections()
            .toArray();

        console.table(
            collections.map(c => ({
                Collection: c.name,
                Type: c.type
            }))
        );

        console.log("\nDATABASE SETUP SUCCESSFUL");

    } catch (error) {
        console.error("Setup failed:", error);
        process.exitCode = 1;

    } finally {
        await client.close();
    }
}

setupDatabase();

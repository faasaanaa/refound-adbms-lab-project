
const {
    connectDB,
    client
} = require("../backend/config/db");

async function main() {
    try {
        const email = process.argv[2]?.toLowerCase();
        const role = process.argv[3];

        if (!email || !["student", "admin"].includes(role)) {
            throw new Error(
                "Usage: node setRole.js <email> <student|admin>"
            );
        }

        const db = await connectDB();

        const result = await db.collection("users")
            .updateOne(
                { email },
                {
                    $set: {
                        role,
                        updatedAt: new Date()
                    }
                }
            );

        if (!result.matchedCount) {
            throw new Error("User not found");
        }

        console.log(`${email} role set to ${role}`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await client.close();
    }
}

main();

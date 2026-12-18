const assert = require("node:assert/strict");
const { ObjectId } = require("../../backend/node_modules/mongodb");
const { connectDB, client } = require("../../backend/config/db");
const { approve } = require("../../backend/controllers/claimController");

async function main() {
    const db = await connectDB();
    const itemId = new ObjectId();
    const ownerId = new ObjectId();
    const ids = [new ObjectId(), new ObjectId()];
    const item = { _id: itemId, ownerId, title: "Transaction demo", type: "found", category: "Other",
        location: "Lab", occurredAt: new Date(), status: "open", createdAt: new Date(), isSeed: true };
    const items = db.collection("items");
    const claims = db.collection("claims");
    const notifications = db.collection("notifications");
    const rollback = new Error("Intentional demo failure");
    try {
        await assert.rejects(client.withSession(session => session.withTransaction(async () => {
            await items.insertOne(item, { session });
            await claims.insertOne({ itemId, claimantId: ids[0], proof: "Lab demo proof", status: "pending", createdAt: new Date() }, { session });
            throw rollback;
        })), error => error === rollback);
        assert.equal(await items.countDocuments({ _id: itemId }), 0);
        assert.equal(await claims.countDocuments({ itemId }), 0);
        console.log("Rollback confirmed: item and claim inserts both reverted.");

        await items.insertOne(item);
        await claims.insertMany(ids.map(_id => ({
            _id, itemId, claimantId: new ObjectId(), proof: "Lab demo proof", status: "pending", createdAt: new Date(),
        })));
        const results = await Promise.allSettled(ids.map(id => approve(db, id)));
        assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
        assert.equal(await claims.countDocuments({ itemId, status: "approved" }), 1);
        assert.equal(await claims.countDocuments({ itemId, status: "rejected" }), 1);
        assert.equal(await notifications.countDocuments({ itemId, type: "approved" }), 2);
        assert.equal(await notifications.countDocuments({ itemId, recipientId: ownerId, type: "approved" }), 1);
        assert.equal(await notifications.countDocuments({ itemId, type: "rejected" }), 1);
        assert.equal(await items.countDocuments({ _id: itemId, status: "resolved" }), 1);
        console.log("Concurrency confirmed: one approval, one rejection and three recipient notifications.");
    } finally {
        await notifications.deleteMany({ itemId });
        await claims.deleteMany({ itemId });
        await items.deleteOne({ _id: itemId });
    }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => client.close());

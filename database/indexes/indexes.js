
const { createReportIndexes } = require("../../backend/services/reportDuplicates");

async function createIndexes(db) {
    const users = db.collection("users");
    const items = db.collection("items");
    const claims = db.collection("claims");
    const notifications = db.collection("notifications");

    // Unique indexes
    await users.createIndex(
        { email: 1 },
        { unique: true, name: "unique_email" }
    );

    await users.createIndex(
        { sapId: 1 },
        { unique: true, name: "unique_sap_id" }
    );

    // Single-field indexes
    await items.createIndex(
        { category: 1 },
        { name: "category_index" }
    );

    await items.createIndex(
        { createdAt: -1 },
        { name: "latest_items_index" }
    );

    // Compound indexes
    await items.createIndex(
        { type: 1, status: 1, createdAt: -1 },
        { name: "feed_index" }
    );

    await items.createIndex(
        { ownerId: 1, createdAt: -1 },
        { name: "user_items_index" }
    );

    await createReportIndexes(items);

    // Text search index
    await items.createIndex(
        {
            title: "text",
            description: "text",
            location: "text",
            brand: "text",
            color: "text"
        },
        {
            name: "item_text_search",
            weights: {
                title: 10,
                brand: 5,
                description: 3
            }
        }
    );

    // Prevent duplicate ownership claims
    await claims.createIndex(
        { itemId: 1, claimantId: 1 },
        { unique: true, name: "unique_item_claim" }
    );

    // Notification index
    await notifications.createIndex(
        { recipientId: 1, read: 1, createdAt: -1 },
        { name: "notification_index" }
    );
    await notifications.createIndex(
        { recipientId: 1, itemId: 1, matchedItemId: 1 },
        { name: "unique_match_notification", unique: true, partialFilterExpression: { type: "match" } }
    );
    await claims.createIndex({ status: 1, createdAt: -1 }, { name: "pending_claims" });

    console.log("[OK] All indexes created");
}

module.exports = { createIndexes };

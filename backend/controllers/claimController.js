const { ObjectId } = require("mongodb");
const { client, getDB } = require("../config/db");
const { clean } = require("../services/reportFields");
const { findRelatedReports } = require("../services/matching");

class ClaimError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

async function claimResponse(error, res, next) {
    if (error instanceof ClaimError) return res.status(error.status).json({ message: error.message });
    if (error.code === 20) return res.status(503).json({ message: "Claims need a MongoDB replica set with transactions enabled." });
    next(error);
}

async function createClaim(req, res, next) {
    const proof = clean(req.body?.proof);
    if (!ObjectId.isValid(req.params.id) || proof.length < 5 || proof.length > 2000) {
        return res.status(400).json({ message: "Provide 5 to 2000 characters of identifying details." });
    }
    const db = getDB();
    const itemId = new ObjectId(req.params.id);
    try {
        const created = await client.withSession(session => session.withTransaction(async () => {
            const filter = { _id: itemId, status: "open", type: "found", isSeed: { $ne: true }, ownerId: { $ne: req.user._id } };
            const gate = await db.collection("items").updateOne(filter, { $inc: { claimVersion: 1 } }, { session });
            if (!gate.matchedCount) throw new ClaimError(409, "This report is not available to claim.");
            const claim = await db.collection("claims").updateOne(
                { itemId, claimantId: req.user._id },
                { $setOnInsert: { proof, status: "pending", createdAt: new Date() } },
                { session, upsert: true },
            );
            if (!claim.upsertedCount && await db.collection("claims").findOne({
                itemId, claimantId: req.user._id, status: "rejected",
            }, { session, projection: { _id: 1 } })) {
                throw new ClaimError(409, "Your claim for this item was rejected.");
            }
            return claim.upsertedCount === 1;
        }));
        res.status(created ? 201 : 200).json({
            message: created
                ? "Claim sent for administrator review."
                : "You already submitted a claim for this item.",
        });
    } catch (error) { await claimResponse(error, res, next); }
}

function notice(recipientId, itemId, type, message, createdAt) {
    return { recipientId, itemId, type, message: message.slice(0, 500), read: false, createdAt };
}

async function addApprovalNotices(claims, item, decision, recipients, session) {
    const pending = { itemId: item._id, status: "pending" };
    const competing = await claims.find(pending, { session, projection: { claimantId: 1 } }).toArray();
    if (competing.length) {
        await claims.updateMany(pending, { $set: { ...decision, status: "rejected" } }, { session });
    }
    for (const { claimantId } of competing) {
        const key = String(claimantId);
        if (recipients.has(key)) continue;
        recipients.set(key, notice(claimantId, item._id, "rejected",
            `Your claim for "${item.title}" was rejected because another claim was approved.`, decision.updatedAt));
    }
    for (const lost of await findRelatedReports(item, session)) {
        const key = String(lost.ownerId);
        if (recipients.has(key)) continue;
        const message = `A claim was approved for "${item.title}", a possible match for your lost report "${lost.title}".`;
        recipients.set(key, {
            ...notice(lost.ownerId, item._id, "approved", message, decision.updatedAt),
            matchedItemId: lost._id,
        });
    }
}

async function reviewPending(db, claimId, status, reviewerId) {
    return client.withSession(session => session.withTransaction(async () => {
        const claims = db.collection("claims");
        const claim = await claims.findOne({ _id: claimId, status: "pending" }, { session });
        if (!claim) throw new ClaimError(409, "This claim is no longer pending.");

        const updatedAt = new Date();
        const itemChange = status === "approved"
            ? { $set: { status: "resolved", updatedAt } }
            : { $inc: { claimVersion: 1 } };
        const item = await db.collection("items").findOneAndUpdate(
            { _id: claim.itemId, type: "found", status: "open" }, itemChange, { session },
        );
        if (!item) throw new ClaimError(409, "This found report is already resolved or unavailable.");

        const decision = { status, updatedAt, ...(reviewerId && { reviewedBy: reviewerId }) };
        await claims.updateOne({ _id: claimId }, { $set: decision }, { session });
        const recipients = new Map();
        recipients.set(String(item.ownerId), notice(item.ownerId, item._id, status,
            `A claim for your found report "${item.title}" was ${status}.`, updatedAt));
        recipients.set(String(claim.claimantId), notice(claim.claimantId, item._id, status,
            `Your claim for "${item.title}" was ${status}.`, updatedAt));
        if (status === "approved") await addApprovalNotices(claims, item, decision, recipients, session);
        await db.collection("notifications").insertMany([...recipients.values()], { session });
    }));
}

function approve(db, claimId) {
    return reviewPending(db, claimId, "approved");
}

function reviewClaim(status, message) {
    return async (req, res, next) => {
        if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid claim." });
        try {
            await reviewPending(getDB(), new ObjectId(req.params.id), status, req.user._id);
            res.json({ message });
        } catch (error) { await claimResponse(error, res, next); }
    };
}

const approveClaim = reviewClaim("approved", "Claim accepted and report resolved.");
const rejectClaim = reviewClaim("rejected", "Claim rejected. The found report remains open.");

async function adminSummary(req, res, next) {
    try {
        const db = getDB();
        const [groups, claims] = await Promise.all([
            db.collection("items").aggregate([
                { $match: { status: "open" } },
                { $group: { _id: { category: "$category", type: "$type" }, total: { $sum: 1 } } },
                { $sort: { total: -1, "_id.category": 1, "_id.type": 1 } },
            ]).toArray(),
            db.collection("claims").aggregate([
                { $match: { status: "pending" } },
                { $sort: { createdAt: -1, _id: -1 } },
                { $limit: 30 },
                { $lookup: { from: "items", localField: "itemId", foreignField: "_id", as: "item" } },
                { $lookup: {
                    from: "users", localField: "claimantId", foreignField: "_id", as: "claimant",
                    pipeline: [{ $project: { sapId: 1 } }],
                } },
                { $project: {
                    itemId: 1, proof: 1, createdAt: 1, title: { $first: "$item.title" },
                    location: { $first: "$item.location" }, sapId: { $first: "$claimant.sapId" },
                } },
            ]).toArray(),
        ]);
        res.json({ groups, claims });
    } catch (error) { next(error); }
}

module.exports = { createClaim, approve, approveClaim, rejectClaim, adminSummary };

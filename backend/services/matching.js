const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");

const common = new Set(["lost", "found", "the", "and", "item", "someone", "near", "looking", "campus"]);
const descriptors = new Set([
    "black", "white", "grey", "gray", "blue", "red", "green", "brown", "pink", "yellow",
    "purple", "silver", "gold", "orange", "with", "small", "large",
]);

function keywords(value) {
    return (value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])
        .filter(word => !common.has(word))
        .slice(0, 15);
}

function searchMatches(report, query, limit = 6, { session, includeOther = false } = {}) {
    const search = [...new Set(keywords(query || report.title))].join(" ");
    if (!search) return Promise.resolve([]);
    const filter = { status: "open", isSeed: { $ne: true }, $text: { $search: search } };
    if (report.type) filter.type = report.type === "lost" ? "found" : "lost";
    if (report.category && report.category !== "Other") {
        filter.category = includeOther ? { $in: [report.category, "Other"] } : report.category;
    }
    const projection = {
        title: 1, location: 1, type: 1, ownerId: 1, brand: 1, color: 1, score: { $meta: "textScore" },
    };
    return getDB().collection("items").find(filter, { projection, session })
        .sort({ score: { $meta: "textScore" }, createdAt: -1 }).limit(limit).toArray();
}

function titleWords(title) {
    return new Set(keywords(title).filter(word => !descriptors.has(word)).map(word =>
        word.replace(/(ch|sh|ss|x|z)es$/, "$1").replace(/([a-z]{3}[^s])s$/, "$1")
    ));
}

function sameAttribute(left, right) {
    const normalise = value => (value || "").trim().toLowerCase().replace(/\bgray\b/g, "grey");
    return !normalise(left) || !normalise(right) || normalise(left) === normalise(right);
}

async function findRelatedReports(item, session) {
    if (item.isSeed) return [];
    const title = titleWords(item.title);
    const models = [...title].filter(word => /\d/.test(word));
    const candidates = await searchMatches(item, item.title, 30, { session, includeOther: true });
    return candidates.filter(candidate => {
        if (candidate.ownerId.equals(item.ownerId) ||
            !sameAttribute(item.brand, candidate.brand) || !sameAttribute(item.color, candidate.color)) return false;
        const other = titleWords(candidate.title);
        const otherModels = [...other].filter(word => /\d/.test(word));
        if (models.length && otherModels.length && !models.some(word => other.has(word))) return false;
        const shared = [...title].filter(word => other.has(word)).length;
        return shared > 0 && shared >= Math.ceil(Math.min(title.size, other.size) / 2);
    });
}

async function notifyMatches(item) {
    const matches = await findRelatedReports(item);
    const notifications = getDB().collection("notifications");
    for (const match of matches) {
        for (const [report, other] of [[item, match], [match, item]]) {
            const key = { recipientId: report.ownerId, itemId: other._id, matchedItemId: report._id, type: "match" };
            await notifications.updateOne(key, { $setOnInsert: {
                ...key, message: `Possible match: ${other.title} at ${other.location}.`.slice(0, 500),
                read: false, createdAt: new Date(),
            } }, { upsert: true });
        }
    }
}

async function listNotifications(req, res, next) {
    try {
        const filter = { recipientId: req.user._id };
        const collection = getDB().collection("notifications");
        const [notifications, unread] = await Promise.all([
            collection.find(filter).sort({ createdAt: -1 }).limit(25).toArray(),
            collection.countDocuments({ ...filter, read: false }),
        ]);
        res.json({ notifications, unread });
    } catch (error) { next(error); }
}

async function readNotification(req, res, next) {
    try {
        if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid notification." });
        const filter = { _id: new ObjectId(req.params.id), recipientId: req.user._id };
        const result = await getDB().collection("notifications").updateOne(filter, { $set: { read: true } });
        if (!result.matchedCount) return res.status(404).json({ message: "Notification not found." });
        res.json({ success: true });
    } catch (error) { next(error); }
}

module.exports = { searchMatches, findRelatedReports, notifyMatches, listNotifications, readNotification };

const DAY_MS = 24 * 60 * 60 * 1000;
const CAMPUS_OFFSET_MS = 5 * 60 * 60 * 1000;

function normalise(value) {
    return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

function reportSignature({ title, location, occurredAt }) {
    // Reports for the same Lahore calendar day share a key across types.
    const day = Math.floor((occurredAt.getTime() + CAMPUS_OFFSET_MS) / DAY_MS);
    const startsAt = day * DAY_MS - CAMPUS_OFFSET_MS;
    const key = JSON.stringify([day, normalise(title), normalise(location)]);

    return {
        key,
        dayRange: { $gte: new Date(startsAt), $lt: new Date(startsAt + DAY_MS) }
    };
}

async function hasDuplicateReport(items, { key, dayRange }) {
    const existing = await items.findOne({ duplicateKey: key }, { projection: { _id: 1 } });
    if (existing) return true;

    // Older reports have no key. Use the same comparison on their saved fields.
    const olderReports = items.find({
        duplicateKey: { $exists: false },
        isSeed: { $ne: true },
        occurredAt: dayRange
    }, { projection: { title: 1, location: 1, occurredAt: 1 } });

    for await (const report of olderReports) {
        if (reportSignature(report).key === key) return true;
    }
    return false;
}

async function createReportIndexes(items) {
    await items.createIndex({ duplicateKey: 1 }, {
        name: "unique_report_duplicate_key",
        unique: true,
        partialFilterExpression: { duplicateKey: { $exists: true } }
    });
    await items.createIndex({ occurredAt: 1 }, { name: "report_occurrence_date" });
}

module.exports = { reportSignature, hasDuplicateReport, createReportIndexes };

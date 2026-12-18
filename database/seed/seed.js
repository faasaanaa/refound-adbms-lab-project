const { createHash } = require("node:crypto");
const { ObjectId } = require("../../backend/node_modules/mongodb");
const { connectDB, client } = require("../../backend/config/db");
const { categories } = require("../../backend/services/reportFields");

const samples = [
    ["Headphones", "Central Library"], ["Silver Watch", "Academic Block"],
    ["Student ID card", "Student Centre"], ["Canvas Backpack", "Cafeteria"],
    ["Database textbook", "Central Library"], ["Campus jacket", "Sports Complex"],
    ["Key ring", "Main Gate"], ["Water bottle", "Lecture Hall"],
];
const ownerId = new ObjectId("000000000000000000000001");
const count = 10000;

function record(number) {
    const index = number % samples.length;
    const [title, location] = samples[index];
    const date = new Date(Date.UTC(2026, 0, 1) + number * 60000);
    const id = createHash("sha256").update(`refound-lab-v1:${number}`).digest("hex").slice(0, 24);
    return {
        _id: new ObjectId(id), ownerId, title, location, category: categories[index],
        type: number % 3 === 0 ? "lost" : "found", occurredAt: date, createdAt: date,
        status: "open", description: "Sample report for the database lab.",
        isSeed: true, labSeedKey: `refound-lab-v1:${number}`,
    };
}

async function main() {
    const db = await connectDB();
    const items = db.collection("items");
    for (let offset = 0; offset < count; offset += 500) {
        const batch = Array.from({ length: 500 }, (_, index) => record(offset + index));
        const existing = await items.find({ _id: { $in: batch.map(item => item._id) } }, { projection: { _id: 1 } }).toArray();
        const ids = new Set(existing.map(item => item._id.toString()));
        const missing = batch.filter(item => !ids.has(item._id.toString()));
        if (missing.length) await items.insertMany(missing, { ordered: false });
    }
    console.log("Refound lab seed records:", await items.countDocuments({ isSeed: true, labSeedKey: /^refound-lab-v1:/ }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => client.close());

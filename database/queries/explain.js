const { connectDB, client } = require("../../backend/config/db");

function stats(label, result) {
    const { totalDocsExamined, totalKeysExamined, executionTimeMillis, nReturned } = result.executionStats;
    return { phase: label, totalDocsExamined, totalKeysExamined, executionTimeMillis, nReturned };
}

async function main() {
    const db = await connectDB();
    const items = db.collection("items");
    const query = { labSeedKey: "refound-lab-v1:9999" };
    const indexName = "lab_seed_lookup";
    if (!await items.countDocuments(query)) throw new Error("Run npm run db:seed first.");
    const existed = await items.indexExists(indexName);
    const scan = items.find(query, { projection: { title: 1, location: 1 } });
    if (existed) scan.hint({ $natural: 1 });
    const before = await scan.explain("executionStats");
    await items.createIndex({ labSeedKey: 1 }, { name: indexName, sparse: true });
    const after = await items.find(query, { projection: { title: 1, location: 1 } }).explain("executionStats");
    console.table([stats(existed ? "Forced collection scan" : "Before index", before), stats("With index", after)]);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => client.close());

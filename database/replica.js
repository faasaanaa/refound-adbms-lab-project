
const { MongoClient } = require(
    "../backend/node_modules/mongodb"
);

const client = new MongoClient(
    "mongodb://127.0.0.1:27017/?directConnection=true",
    { serverSelectionTimeoutMS: 5000 }
);

async function initialize(admin) {
    const hello = await admin.command({ hello: 1 });

    if (hello.setName === "rs0") {
        console.log("Replica set already initialized");
        return;
    }

    const result = await admin.command({
        replSetInitiate: {
            _id: "rs0",
            members: [
                {
                    _id: 0,
                    host: "localhost:27017"
                }
            ]
        }
    });

    console.log("Replica set initialization:", result);
}

async function waitForPrimary(admin) {
    for (let attempt = 0; attempt < 30; attempt++) {
        const hello = await admin.command({ hello: 1 });

        if (hello.isWritablePrimary && hello.setName === "rs0") {
            console.log("[OK] Replica set:", hello.setName);
            console.log("[OK] Primary node ready");
            console.log("[OK] Transactions supported");
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    throw new Error("Replica set did not become primary");
}

async function main() {
    try {
        await client.connect();

        const admin = client.db("admin");

        if (process.argv[2] === "path") {
            const options = await admin.command({
                getCmdLineOpts: 1
            });

            const config = options.parsed;
            const security = config.security || {};
            const net = config.net || {};

            if (
                security.authorization === "enabled" ||
                security.keyFile ||
                security.clusterAuthMode ||
                net.bindIpAll ||
                (net.bindIp && !net.bindIp.split(",").every(
                    ip => ["localhost", "127.0.0.1", "::1"]
                        .includes(ip.trim())
                ))
            ) {
                throw new Error(
                    "Non-default security/network configuration. Stop and review."
                );
            }

            console.log(config.storage.dbPath);
            return;
        }

        await initialize(admin);
        await waitForPrimary(admin);

    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;

    } finally {
        await client.close();
    }
}

main();

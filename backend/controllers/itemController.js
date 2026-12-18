
const { ObjectId } = require("mongodb");
const { randomUUID } = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const multer = require("multer");
const sharp = require("sharp");
const { getDB } = require("../config/db");
const { reportFields, reportError } = require("../services/reportFields");
const { reportSignature, hasDuplicateReport } = require("../services/reportDuplicates");
const { notifyMatches } = require("../services/matching");

const duplicateMessage = "A report already exists for this item name, place and date.";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 15
    }
});

function uploadImage(req, res, next) {
    upload.single("image")(req, res, error => {
        if (error) {
            return res.status(400).json({
                message: "Image upload failed. Maximum size is 5 MB."
            });
        }
        next();
    });
}

const projection = {
    title: 1,
    type: 1,
    category: 1,
    description: 1,
    color: 1,
    brand: 1,
    location: 1,
    imageUrl: 1,
    occurredAt: 1,
    createdAt: 1,
    status: 1,
    ownerId: 1,
    isSeed: 1
};

async function saveImage(file) {
    const filename = `${randomUUID()}.webp`;

    const destination = path.join(
        __dirname, "../uploads", filename
    );

    await fs.mkdir(path.dirname(destination), { recursive: true });
    await sharp(file.buffer, {
        limitInputPixels: 25000000
    })
        .rotate()
        .resize({
            width: 1200,
            height: 1200,
            fit: "inside",
            withoutEnlargement: true
        })
        .webp({ quality: 85 })
        .toFile(destination);

    return `/uploads/${filename}`;
}

async function createItem(req, res, next) {
    let imageUrl = "";

    try {
        const body = reportFields(req.body);
        const invalid = reportError(body);
        if (invalid) return res.status(400).json({ message: invalid });
        const occurredAt = new Date(body.occurredAt);
        const items = getDB().collection("items");
        const signature = reportSignature({ ...body, occurredAt });

        if (await hasDuplicateReport(items, signature)) {
            return res.status(409).json({ message: duplicateMessage });
        }

        if (req.file) {
            try {
                imageUrl = await saveImage(req.file);
            } catch {
                return res.status(400).json({
                    message: "Please upload a valid photograph."
                });
            }
        }

        const item = {
            ownerId: req.user._id,
            ...body,
            imageUrl,
            occurredAt,
            status: "open",
            isSeed: false,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await items.insertOne({ ...item, duplicateKey: signature.key });

        await notifyMatches({ ...item, _id: result.insertedId }).catch(error => {
            console.error("Match notification could not be sent:", error.code || error.name);
        });

        res.status(201).json({
            message: "Your report has been published",
            item: {
                ...item,
                _id: result.insertedId
            }
        });
    } catch (error) {
        if (imageUrl) {
            await fs.unlink(path.join(
                __dirname,
                "../uploads",
                path.basename(imageUrl)
            )).catch(() => {});
        }

        if (error.code === 11000 && error.keyPattern?.duplicateKey === 1) {
            return res.status(409).json({ message: duplicateMessage });
        }
        next(error);
    }
}

function buildFilter(query, user) {
    const filter = { status: "open" };

    if (["lost", "found"].includes(query.type)) {
        filter.type = query.type;
    }

    if (typeof query.category === "string" && query.category) {
        filter.category = query.category;
    }

    if (typeof query.q === "string" && query.q.trim()) {
        filter.$text = {
            $search: query.q.trim().slice(0, 150)
        };
    }

    if (query.claimable === "true") {
        filter.type = "found";
        filter.status = "open";
        filter.isSeed = { $ne: true };
        filter.ownerId = { $ne: user._id };
    } else if (query.mine === "true") {
        filter.ownerId = user._id;
        delete filter.status;
    }

    return filter;
}

async function listItems(req, res, next) {
    try {
        const page = Math.min(
            10000,
            Math.max(1, parseInt(req.query.page, 10) || 1)
        );

        const limit = Math.min(
            30,
            Math.max(1, parseInt(req.query.limit, 10) || 12)
        );

        const filter = buildFilter(req.query, req.user);
        const collection = getDB().collection("items");

        const [items, total] = await Promise.all([
            collection.find(filter, { projection })
                .sort({ createdAt: -1, _id: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .toArray(),
            collection.countDocuments(filter)
        ]);

        res.json({
            items,
            total,
            page,
            limit,
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        next(error);
    }
}

async function getItem(req, res, next) {
    try {
        if (!ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid item ID"
            });
        }

        const item = await getDB()
            .collection("items")
            .findOne(
                { _id: new ObjectId(req.params.id) },
                { projection }
            );

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        res.json({ item });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    uploadImage,
    createItem,
    listItems,
    getItem
};

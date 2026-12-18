const { PAKISTANI_MOBILE, SECONDARY_GMAIL } = require("../../backend/services/profileFields");

const validators = {
    users: {
        $jsonSchema: {
            bsonType: "object",
            required: [
                "email", "sapId", "passwordHash",
                "role", "createdAt"
            ],
            properties: {
                email: {
                    bsonType: "string",
                    pattern: "^[0-9]{8}@student\\.uol\\.edu\\.pk$"
                },
                sapId: {
                    bsonType: "string",
                    pattern: "^[0-9]{8}$"
                },
                passwordHash: {
                    bsonType: "string",
                    pattern: "^\\$2[aby]\\$[0-9]{2}\\$[./A-Za-z0-9]{53}$"
                },
                role: {
                    enum: ["student", "admin"]
                },
                profile: {
                    bsonType: "object",
                    required: [
                        "name", "department",
                        "semester", "phone", "secondaryEmail"
                    ],
                    properties: {
                        name: {
                            bsonType: "string",
                            minLength: 3,
                            maxLength: 80
                        },
                        department: {
                            bsonType: "string",
                            minLength: 2,
                            maxLength: 100
                        },
                        semester: {
                            bsonType: "int",
                            minimum: 1,
                            maximum: 12
                        },
                        phone: {
                            bsonType: "string",
                            pattern: PAKISTANI_MOBILE.source
                        },
                        secondaryEmail: {
                            bsonType: "string",
                            pattern: SECONDARY_GMAIL.source
                        },
                        section: {
                            bsonType: "string",
                            maxLength: 10
                        }
                    }
                },
                createdAt: { bsonType: "date" },
                updatedAt: { bsonType: "date" }
            }
        }
    },

    items: {
        $jsonSchema: {
            bsonType: "object",
            required: [
                "ownerId", "title", "type", "category",
                "location", "occurredAt", "status", "createdAt"
            ],
            properties: {
                ownerId: { bsonType: "objectId" },
                title: {
                    bsonType: "string",
                    minLength: 3,
                    maxLength: 100
                },
                description: {
                    bsonType: "string",
                    maxLength: 2000
                },
                type: {
                    enum: ["lost", "found"]
                },
                category: {
                    enum: [
                        "Electronics", "Accessories",
                        "Documents", "Bags", "Books",
                        "Clothing", "Keys", "Other"
                    ]
                },
                color: {
                    bsonType: "string",
                    maxLength: 50
                },
                brand: {
                    bsonType: "string",
                    maxLength: 100
                },
                location: {
                    bsonType: "string",
                    minLength: 2,
                    maxLength: 150
                },
                imageUrl: {
                    bsonType: "string",
                    maxLength: 2048
                },
                status: {
                    enum: ["open", "resolved"]
                },
                occurredAt: { bsonType: "date" },
                createdAt: { bsonType: "date" },
                updatedAt: { bsonType: "date" },
                isSeed: { bsonType: "bool" }
            }
        }
    },

    claims: {
        $jsonSchema: {
            bsonType: "object",
            required: [
                "itemId", "claimantId",
                "proof", "status", "createdAt"
            ],
            properties: {
                itemId: { bsonType: "objectId" },
                claimantId: { bsonType: "objectId" },
                proof: {
                    bsonType: "string",
                    minLength: 5,
                    maxLength: 2000
                },
                status: {
                    enum: ["pending", "approved", "rejected"]
                },
                createdAt: { bsonType: "date" },
                updatedAt: { bsonType: "date" }
            }
        }
    },

    notifications: {
        $jsonSchema: {
            bsonType: "object",
            required: [
                "recipientId", "type",
                "message", "read", "createdAt"
            ],
            properties: {
                recipientId: { bsonType: "objectId" },
                itemId: { bsonType: "objectId" },
                matchedItemId: { bsonType: "objectId" },
                type: {
                    enum: [
                        "match", "claim", "approved",
                        "rejected", "system"
                    ]
                },
                message: {
                    bsonType: "string",
                    minLength: 3,
                    maxLength: 500
                },
                read: { bsonType: "bool" },
                createdAt: { bsonType: "date" }
            }
        }
    }
};

// Ensure email and SAP ID belong to the same student.
validators.users = {
    $and: [
        validators.users,
        {
            $expr: {
                $eq: [
                    "$email",
                    {
                        $concat: [
                            "$sapId",
                            "@student.uol.edu.pk"
                        ]
                    }
                ]
            }
        }
    ]
};

async function applyValidators(db) {
    for (const [name, validator] of Object.entries(validators)) {
        const exists = await db
            .listCollections({ name })
            .hasNext();

        const options = {
            validator,
            validationLevel: "strict",
            validationAction: "error"
        };

        if (exists) {
            await db.command({
                collMod: name,
                ...options
            });
        } else {
            await db.createCollection(name, options);
        }

        console.log("[OK] Validator applied:", name);
    }
}

module.exports = { applyValidators };

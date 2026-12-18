
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { hasProfileContacts } = require("../services/profileFields");

async function authenticate(req, res, next) {
    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Please log in first"
        });
    }

    let decoded;

    try {
        decoded = jwt.verify(
            header.slice(7),
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!ObjectId.isValid(decoded.sub)) {
            throw new Error("Invalid user ID");
        }
    } catch {
        return res.status(401).json({
            message: "Invalid or expired session"
        });
    }

    try {
        const user = await getDB()
            .collection("users")
            .findOne(
                { _id: new ObjectId(decoded.sub) },
                { projection: { passwordHash: 0 } }
            );

        if (!user) {
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        req.user = user;
        next();
    } catch (error) {
        next(error);
    }
}

function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        next();
    };
}

function requireProfile(req, res, next) {
    if (!hasProfileContacts(req.user.profile)) {
        return res.status(403).json({
            message: "Complete your student profile first"
        });
    }

    next();
}

module.exports = {
    authenticate,
    authorize,
    requireProfile
};

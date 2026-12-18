
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getDB } = require("../config/db");
const { PAKISTANI_MOBILE, SECONDARY_GMAIL, hasProfileContacts } = require("../services/profileFields");

const EMAIL_PATTERN =
    /^[0-9]{8}@student\.uol\.edu\.pk$/;

const PASSWORD_PATTERN =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s]).{8,}$/;

function createToken(user) {
    return jwt.sign(
        { sub: user._id.toString() },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN || "8h"
        }
    );
}

function publicUser(user) {
    const { passwordHash, ...safeUser } = user;

    return {
        ...safeUser,
        profileCompleted: hasProfileContacts(user.profile)
    };
}

function normalizeEmail(email) {
    return typeof email === "string"
        ? email.trim().toLowerCase()
        : "";
}

async function register(req, res, next) {
    try {
        const email = normalizeEmail(req.body.email);
        const password = req.body.password;

        if (!EMAIL_PATTERN.test(email)) {
            return res.status(400).json({
                message: "Use your 8-digit SAP ID followed by @student.uol.edu.pk"
            });
        }

        if (
            typeof password !== "string" ||
            !PASSWORD_PATTERN.test(password) ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password requires 8+ characters, uppercase, lowercase, number and special character, with a maximum of 72 bytes"
            });
        }

        const user = {
            email,
            sapId: email.split("@")[0],
            passwordHash: await bcrypt.hash(password, 12),
            role: "student",
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await getDB()
            .collection("users")
            .insertOne(user);

        user._id = result.insertedId;

        return res.status(201).json({
            message: "Account created successfully",
            token: createToken(user),
            user: publicUser(user)
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "This SAP ID is already registered"
            });
        }

        next(error);
    }
}

async function login(req, res, next) {
    try {
        const email = normalizeEmail(req.body.email);
        const password = req.body.password;

        if (
            !EMAIL_PATTERN.test(email) ||
            typeof password !== "string" ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        const user = await getDB()
            .collection("users")
            .findOne({ email });

        if (!user || !(await bcrypt.compare(
            password,
            user.passwordHash
        ))) {
            return res.status(401).json({
                message: "Incorrect email or password"
            });
        }

        res.json({
            message: "Welcome back",
            token: createToken(user),
            user: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
}

async function getProfile(req, res) {
    res.json({
        user: publicUser(req.user)
    });
}

function cleanText(value) {
    return typeof value === "string"
        ? value.trim()
        : "";
}

function buildProfile(body) {
    return {
        name: cleanText(body.name),
        department: cleanText(body.department),
        semester: Number(body.semester),
        phone: cleanText(body.phone).replace(/[\s-]/g, ""),
        secondaryEmail: normalizeEmail(body.secondaryEmail),
        section: cleanText(body.section)
    };
}

async function updateProfile(req, res, next) {
    try {
        const profile = buildProfile(req.body || {});

        if (!Number.isInteger(profile.semester) || profile.semester < 1 || profile.semester > 12) {
            return res.status(400).json({
                message: "Choose a semester from 1 to 12."
            });
        }
        if (profile.name.length < 3 || profile.name.length > 80 || profile.department.length < 2 || profile.department.length > 100 || profile.section.length > 10) {
            return res.status(400).json({ message: "Check the length of your name, department and section." });
        }
        if (!PAKISTANI_MOBILE.test(profile.phone)) {
            return res.status(400).json({
                message: "Enter 11 digits starting with 03, or +92 followed by a 10-digit mobile number starting with 3.",
            });
        }
        if (!SECONDARY_GMAIL.test(profile.secondaryEmail)) {
            return res.status(400).json({ message: "Enter a valid secondary Gmail address ending in @gmail.com." });
        }

        const user = await getDB()
            .collection("users")
            .findOneAndUpdate(
                { _id: req.user._id },
                {
                    $set: {
                        profile,
                        updatedAt: new Date()
                    }
                },
                {
                    returnDocument: "after",
                    projection: { passwordHash: 0 }
                }
            );

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Profile saved successfully",
            user: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    register,
    login,
    getProfile,
    updateProfile
};

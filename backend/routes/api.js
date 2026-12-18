
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
    register,
    login,
    getProfile,
    updateProfile
} = require("../controllers/authController");

const {
    authenticate,
    authorize
} = require("../middleware/auth");

const router = express.Router();
const { assistant } = require("../controllers/assistantController");
const { requireProfile } = require("../middleware/auth");
const { listNotifications, readNotification } = require("../services/matching");
const { createClaim, approveClaim, rejectClaim, adminSummary } = require("../controllers/claimController");

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many attempts. Try again later."
    }
});

// Authentication
router.post("/auth/register", authLimiter, register);
router.post("/auth/login", authLimiter, login);

// Student profile
router.get("/auth/me", authenticate, getProfile);
router.put("/auth/profile", authenticate, updateProfile);

// Administrator access test
router.get(
    "/admin/check",
    authenticate,
    authorize("admin"),
    (req, res) => {
        res.json({
            message: "Administrator access granted"
        });
    }
);


const {
    createItem,
    listItems,
    getItem,
    uploadImage
} = require("../controllers/itemController");

const assistantLimiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    keyGenerator: req => req.user._id.toString(),
    message: { message: "Too many assistant requests. Try again in a minute." },
});

router.post("/assistant", authenticate, requireProfile, assistantLimiter, assistant);
router.get("/notifications", authenticate, requireProfile, listNotifications);
router.patch("/notifications/:id", authenticate, requireProfile, readNotification);
router.post("/items/:id/claims", authenticate, requireProfile, createClaim);
router.get("/admin/summary", authenticate, authorize("admin"), adminSummary);
router.post("/admin/claims/:id/approve", authenticate, authorize("admin"), approveClaim);
router.post("/admin/claims/:id/reject", authenticate, authorize("admin"), rejectClaim);

router.get(
    "/items",
    authenticate,
    requireProfile,
    listItems
);

router.get(
    "/items/:id",
    authenticate,
    requireProfile,
    getItem
);

router.post(
    "/items",
    authenticate,
    requireProfile,
    uploadImage,
    createItem
);


module.exports = router;

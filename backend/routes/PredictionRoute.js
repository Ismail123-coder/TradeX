const express = require("express");
const { rateLimit } = require("express-rate-limit");

const requireAuth = require("../middleware/AuthMiddleware");

const {
    GetMLHealth,
    GetModelInformation,
    GetAllPredictions,
    GetStockPrediction,
} = require("../controllers/PredictionController");

const router = express.Router();

// Prevent excessive prediction requests

const predictionLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many prediction requests. Please try again later.",
    },
});

// Disable response caching

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

// Protect all prediction routes

router.use(requireAuth);
router.use(predictionLimiter);

// Static routes

router.get("/", GetAllPredictions);

router.get("/health", GetMLHealth);

router.get("/models", GetModelInformation);

// Dynamic stock route

router.get("/:symbol", GetStockPrediction);

module.exports = router;
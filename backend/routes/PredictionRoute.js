const express = require("express");

const { rateLimit } = require("express-rate-limit");

const requireAuth = require("../middleware/AuthMiddleware");

const {
  GetMLHealth,
  GetModelInformation,
  GetAllPredictions,
  GetStockPrediction,
  GetPredictionHistory,
} = require("../controllers/PredictionController");

const {
  GetForecastPerformance,
} = require("../controllers/ForecastPerformanceController");

const router = express.Router();

// Rate limiter

const predictionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Too many prediction requests. Please try again later.",
  },
});

// Disable response caching

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Authentication

router.use(requireAuth);

router.use(predictionLimiter);

// Static routes

router.get("/", GetAllPredictions);

router.get("/health", GetMLHealth);

router.get("/models", GetModelInformation);

router.get("/history", GetPredictionHistory);

router.get("/performance", GetForecastPerformance);

// Dynamic route must always remain last

router.get("/:symbol", GetStockPrediction);

module.exports = router;
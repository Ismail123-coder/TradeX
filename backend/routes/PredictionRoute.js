const express = require("express");

const { rateLimit } = require("express-rate-limit");

const requireAuth = require(
  "../middleware/AuthMiddleware"
);

const {
  GetMLHealth,
  GetModelInformation,
  GetAllPredictions,
  GetStockPrediction,
  GetPredictionHistory,
} = require("../controllers/PredictionController");

const router = express.Router();

// Prediction API rate limiter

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

// Disable API response caching

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Protect all prediction routes

router.use(requireAuth);

router.use(predictionLimiter);

// Retrieve latest predictions

router.get("/", GetAllPredictions);

// ML service health

router.get("/health", GetMLHealth);

// Model performance information

router.get("/models", GetModelInformation);

// Persistent prediction history

router.get("/history", GetPredictionHistory);

// Individual stock prediction

router.get("/:symbol", GetStockPrediction);

module.exports = router;
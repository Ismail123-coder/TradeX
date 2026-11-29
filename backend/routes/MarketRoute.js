const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  GetMarketQuotes,
} = require("../controllers/MarketController");

const requireAuth = require(
  "../middleware/AuthMiddleware"
);

const router = express.Router();

const marketLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many market data requests.",
  },
});

router.get(
  "/quotes",
  requireAuth,
  marketLimiter,
  GetMarketQuotes
);

module.exports = router;
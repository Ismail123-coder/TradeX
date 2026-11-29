const express = require("express");

const { rateLimit } = require(
  "express-rate-limit"
);

const {
  PlaceOrder,
  GetTradingAccount,
  GetPaperOrders,
} = require("../controllers/TradingController");

const requireAuth = require(
  "../middleware/AuthMiddleware"
);

const router = express.Router();

// Trading rate limiter

const tradingLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 30,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many trading requests",
  },
});

// Security middleware

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");

  if (
    req.method === "POST" &&
    req.headers.origin &&
    req.headers.origin !==
      process.env.FRONTEND_URL
  ) {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });
  }

  next();
});

// Require authenticated user

router.use(requireAuth);

router.use(tradingLimiter);

// Retrieve balance and holdings

router.get(
  "/account",
  GetTradingAccount
);

// Retrieve completed orders

router.get(
  "/orders",
  GetPaperOrders
);

// Execute simulated order

router.post(
  "/orders",
  PlaceOrder
);

module.exports = router;
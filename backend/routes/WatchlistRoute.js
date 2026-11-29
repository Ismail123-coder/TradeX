const express = require("express");

const { rateLimit } = require("express-rate-limit");

const {
  GetWatchlist,
  UpdateWatchlist,
} = require("../controllers/WatchlistController");

const requireAuth = require(
  "../middleware/AuthMiddleware"
);

const router = express.Router();

const watchlistLimiter = rateLimit({
  windowMs: 60 * 1000,

  limit: 60,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many watchlist requests",
  },
});

// Protect watchlist endpoints

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");

  if (
    req.method === "PUT" &&
    req.headers.origin &&
    req.headers.origin !== process.env.FRONTEND_URL
  ) {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });
  }

  next();
});

router.use(requireAuth);

router.use(watchlistLimiter);

// Retrieve watchlist

router.get("/", GetWatchlist);

// Add or remove stock

router.put("/:symbol", UpdateWatchlist);

module.exports = router;
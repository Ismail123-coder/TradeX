require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const session = require("express-session");

const { MongoStore } = require("connect-mongo");

const connectDB = require("./config/db");

// Routes

const authRoute = require("./routes/AuthRoute");
const marketRoute = require("./routes/MarketRoute");
const watchlistRoute = require("./routes/WatchlistRoute");
const tradingRoute = require("./routes/TradingRoute");
const predictionRoute = require("./routes/PredictionRoute");

// Models

const User = require("./models/UserModel");

const { Watchlist } = require("./models/WatchlistModel");

const PaperHolding = require("./models/PaperHoldingModel");

const PaperOrder = require("./models/PaperOrderModel");

// Prediction synchronization

const {
  startPredictionSync,
  stopPredictionSync,
} = require("./services/predictionSyncService");

// Forecast evaluation scheduler

const {
  startPredictionEvaluation,
  stopPredictionEvaluation,
} = require("./services/predictionEvaluationScheduler");

// Application configuration

const app = express();

const PORT = process.env.PORT || 3002;

const IS_PRODUCTION =
  process.env.NODE_ENV === "production";

// Disable Express identification header

app.disable("x-powered-by");

// HTTP security headers

app.use(
  helmet({
    strictTransportSecurity: IS_PRODUCTION
      ? {
          maxAge: 31536000,
          includeSubDomains: false,
        }
      : false,

    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],

        frameAncestors: ["'none'"],

        upgradeInsecureRequests: IS_PRODUCTION
          ? []
          : null,
      },
    },
  })
);

// CORS configuration

app.use(
  cors({
    origin: process.env.FRONTEND_URL,

    credentials: true,
  })
);

// Prevent caching of application API responses

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");

  next();
});

// Limit JSON request body size

app.use(
  express.json({
    limit: "100kb",
  })
);

// Root endpoint

app.get("/", (req, res) => {
  res.send("TradeX Backend is running");
});

// Backend health check

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TradeX API is working",
  });
});

// Start backend server

const startServer = async () => {
  try {

    // Validate session secret

    if (
      !process.env.SESSION_SECRET ||
      process.env.SESSION_SECRET.length < 32
    ) {
      throw new Error(
        "A strong SESSION_SECRET is required"
      );
    }

    // Validate frontend URL

    if (!process.env.FRONTEND_URL) {
      throw new Error(
        "FRONTEND_URL is required"
      );
    }

    const frontendURL = new URL(
      process.env.FRONTEND_URL
    );

    if (
      !["http:", "https:"].includes(
        frontendURL.protocol
      ) ||
      frontendURL.origin !== process.env.FRONTEND_URL
    ) {
      throw new Error(
        "FRONTEND_URL must be a valid origin without a trailing slash"
      );
    }

    // Connect MongoDB

    await connectDB();

    // Initialize database models and indexes

    await User.init();

    await Watchlist.init();

    await PaperHolding.init();

    await PaperOrder.init();

    // Session configuration

    app.use(
      session({
        name: "tradex.sid",

        secret: process.env.SESSION_SECRET,

        resave: false,

        saveUninitialized: false,

        store: MongoStore.create({
          client: mongoose.connection.getClient(),

          dbName: mongoose.connection.name,

          collectionName: "sessions",
        }),

        cookie: {
          httpOnly: true,

          secure: IS_PRODUCTION,

          sameSite: "lax",

          maxAge: 8 * 60 * 60 * 1000,
        },
      })
    );

    // Authentication origin protection

    app.use("/api/auth", (req, res, next) => {

      if (
        req.method === "POST" &&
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

    // Authentication routes

    app.use("/api/auth", authRoute);

    // Market data routes

    app.use("/api/market", marketRoute);

    // Watchlist routes

    app.use("/api/watchlist", watchlistRoute);

    // Paper trading routes

    app.use("/api/trading", tradingRoute);

    // AI prediction routes

    app.use("/api/predictions", predictionRoute);

    // Unknown routes

    app.use((req, res) => {
      res.status(404).json({
        success: false,
        message: "API endpoint not found",
      });
    });

    // Global error handler

    app.use((error, req, res, next) => {

      if (res.headersSent) {
        return next(error);
      }

      // Oversized request body

      if (error.type === "entity.too.large") {
        return res.status(413).json({
          success: false,
          message: "Request body is too large",
        });
      }

      // Invalid JSON request

      if (error.type === "entity.parse.failed") {
        return res.status(400).json({
          success: false,
          message: "Invalid JSON request",
        });
      }

      // Avoid exposing internal error details

      console.error(
        "Unhandled server error:",
        error.name
      );

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    });

    // Start Express server

    const server = app.listen(PORT, () => {

      console.log(
        `Server is listening on port ${PORT}`
      );

      console.log(
        "HTTP security middleware enabled."
      );

      // Start prediction synchronization

      startPredictionSync();

      // Start automatic forecast evaluation

      startPredictionEvaluation();
    });

    // Stop background schedulers when server closes

    server.once("close", () => {

      stopPredictionSync();

      stopPredictionEvaluation();
    });

  } catch (error) {

    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
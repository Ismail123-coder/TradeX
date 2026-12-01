require("dotenv").config();

const express = require("express");
const cors = require("cors");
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

// Prediction synchronization service

const {
  startPredictionSync,
  stopPredictionSync,
} = require("./services/predictionSyncService");

// Forecast evaluation scheduler

const {
  startPredictionEvaluation,
  stopPredictionEvaluation,
} = require("./services/predictionEvaluationScheduler");


const app = express();

const PORT = process.env.PORT || 3002;

// CORS configuration

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

// JSON middleware

app.use(express.json());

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

    // Connect MongoDB

    await connectDB();

    // Initialize models and indexes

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

          secure:
            process.env.NODE_ENV === "production",

          sameSite: "lax",

          maxAge: 8 * 60 * 60 * 1000,
        },
      })
    );

    // Authentication security

    app.use("/api/auth", (req, res, next) => {

      res.set("Cache-Control", "no-store");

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

    // AI/ML prediction routes

    app.use("/api/predictions", predictionRoute);

    // Start Express server

    const server = app.listen(PORT, () => {

      console.log(
        `Server is listening on port ${PORT}`
      );

      // Start prediction storage synchronization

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
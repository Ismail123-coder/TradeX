const mongoose = require("mongoose");

const SUPPORTED_SYMBOLS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

const DEFAULT_SYMBOLS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
];

const watchlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    symbols: {
      type: [
        {
          type: String,
          enum: SUPPORTED_SYMBOLS,
          uppercase: true,
          trim: true,
        },
      ],

      default: () => [...DEFAULT_SYMBOLS],
    },
  },
  {
    timestamps: true,
  }
);

const Watchlist = mongoose.model(
  "Watchlist",
  watchlistSchema
);

module.exports = {
  Watchlist,
  SUPPORTED_SYMBOLS,
  DEFAULT_SYMBOLS,
};
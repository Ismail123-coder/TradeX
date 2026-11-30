const mongoose = require("mongoose");

const SUPPORTED_STOCKS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

// Validate calendar dates in YYYY-MM-DD format

const isValidMarketDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const predictionSchema = new mongoose.Schema(
  {
    // Stock identification

    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      enum: SUPPORTED_STOCKS,
      immutable: true,
    },

    company: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    exchange: {
      type: String,
      required: true,
      enum: ["NSE"],
      default: "NSE",
      immutable: true,
    },

    currency: {
      type: String,
      required: true,
      enum: ["INR"],
      default: "INR",
      immutable: true,
    },

    // Market reference date

    asOfDate: {
      type: String,
      required: true,
      immutable: true,

      validate: {
        validator: isValidMarketDate,
        message: "Invalid market reference date.",
      },
    },

    // Actual forecast generation timestamp

    generatedAt: {
      type: Date,
      required: true,
      immutable: true,
    },

    // Trained model version

    modelVersion: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // Prediction horizon in trading days

    horizon: {
      type: Number,
      required: true,
      enum: [1, 5],
      immutable: true,
    },

    // Historical reference closing price

    referencePrice: {
      type: Number,
      required: true,
      immutable: true,

      validate: {
        validator: (value) =>
          Number.isFinite(value) && value > 0,

        message: "Invalid reference closing price.",
      },
    },

    // Model-implied future price

    predictedPrice: {
      type: Number,
      default: null,
      immutable: true,

      validate: {
        validator: (value) =>
          value === null ||
          (Number.isFinite(value) && value > 0),

        message: "Invalid predicted price.",
      },
    },

    // Predicted adjusted return in percentage

    predictedReturnPct: {
      type: Number,
      required: true,
      immutable: true,

      validate: {
        validator: Number.isFinite,
        message: "Invalid predicted return.",
      },
    },

    // Classification model output

    direction: {
      type: String,
      required: true,
      enum: ["UP", "NON-UP"],
      immutable: true,
    },

    // Estimated probability of positive return

    probabilityUpPct: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
      immutable: true,

      validate: {
        validator: (value) =>
          value === null ||
          Number.isFinite(value),

        message: "Invalid direction probability.",
      },
    },

    // Return forecasting model

    returnModel: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // Direction forecasting model

    directionModel: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // Historical data source

    dataStatus: {
      type: String,
      required: true,
      enum: ["historical_snapshot"],
      default: "historical_snapshot",
      immutable: true,
    },

    // Actual outcome evaluation

    evaluationStatus: {
      type: String,
      enum: [
        "NOT_EVALUATED",
        "EVALUATED",
        "UNVERIFIABLE",
      ],
      default: "NOT_EVALUATED",
    },
  },

  {
    timestamps: true,

    collection: "predictions",

    versionKey: false,
  }
);

// Prevent duplicate forecasts for the same
// stock, market session, horizon and model version

predictionSchema.index(
  {
    symbol: 1,
    exchange: 1,
    asOfDate: 1,
    horizon: 1,
    modelVersion: 1,
  },
  {
    unique: true,
    name: "unique_stock_forecast",
  }
);

// Retrieve recent prediction history

predictionSchema.index({
  asOfDate: -1,
  symbol: 1,
  horizon: 1,
});

// Retrieve prediction history for a specific stock

predictionSchema.index({
  symbol: 1,
  asOfDate: -1,
});

// Retrieve records requiring outcome evaluation

predictionSchema.index({
  evaluationStatus: 1,
  asOfDate: 1,
});

const Prediction = mongoose.model(
  "Prediction",
  predictionSchema
);

module.exports = Prediction;
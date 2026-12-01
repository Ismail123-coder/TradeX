const mongoose = require("mongoose");

const SUPPORTED_STOCKS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

const SUPPORTED_HORIZONS = [1, 5];

const DIRECTIONS = ["UP", "NON-UP"];

const EVALUATION_STATUSES = [
  "NOT_EVALUATED",
  "EVALUATED",
  "UNVERIFIABLE",
];

const FORECAST_TIMINGS = [
  "PROSPECTIVE",
  "RETROSPECTIVE",
  "UNKNOWN",
];

// Validation helpers

const isFiniteNumber = (value) =>
  Number.isFinite(value);

const isPositiveNumber = (value) =>
  Number.isFinite(value) && value > 0;

const isNonNegativeNumber = (value) =>
  Number.isFinite(value) && value >= 0;

const isValidMarketDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

// Outcome evaluation schema

const evaluationSchema = new mongoose.Schema(
  {
    firstSessionDate: {
      type: String,
      validate: isValidMarketDate,
    },

    firstSessionOpenAt: {
      type: Date,
    },

    targetDate: {
      type: String,
      validate: isValidMarketDate,
    },

    actualClose: {
      type: Number,
      validate: isPositiveNumber,
    },

    referenceAdjustedClose: {
      type: Number,
      validate: isPositiveNumber,
    },

    targetAdjustedClose: {
      type: Number,
      validate: isPositiveNumber,
    },

    actualReturnPct: {
      type: Number,
      validate: isFiniteNumber,
    },

    actualDirection: {
      type: String,
      enum: DIRECTIONS,
    },

    directionCorrect: {
      type: Boolean,
    },

    absoluteErrorPctPoints: {
      type: Number,
      validate: isNonNegativeNumber,
    },

    forecastTiming: {
      type: String,
      enum: FORECAST_TIMINGS,
      default: "UNKNOWN",
    },

    source: {
      type: String,
      trim: true,
    },

    dataRetrievedAt: {
      type: Date,
    },

    evaluatedAt: {
      type: Date,
      required: true,
    },

    reason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    _id: false,
  }
);

// Main prediction schema

const predictionSchema = new mongoose.Schema(
  {
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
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
      immutable: true,
    },

    currency: {
      type: String,
      required: true,
      enum: ["INR"],
      immutable: true,
    },

    asOfDate: {
      type: String,
      required: true,
      validate: isValidMarketDate,
      immutable: true,
    },

    generatedAt: {
      type: Date,
      required: true,
      immutable: true,
    },

    modelVersion: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    horizon: {
      type: Number,
      required: true,
      enum: SUPPORTED_HORIZONS,
      immutable: true,
    },

    referencePrice: {
      type: Number,
      required: true,
      validate: isPositiveNumber,
      immutable: true,
    },

    predictedPrice: {
      type: Number,
      default: null,
      validate: (value) =>
        value === null || isPositiveNumber(value),
      immutable: true,
    },

    predictedReturnPct: {
      type: Number,
      required: true,
      validate: isFiniteNumber,
      immutable: true,
    },

    direction: {
      type: String,
      required: true,
      enum: DIRECTIONS,
      immutable: true,
    },

    probabilityUpPct: {
      type: Number,
      default: null,
      validate: (value) =>
        value === null ||
        (
          Number.isFinite(value) &&
          value >= 0 &&
          value <= 100
        ),
      immutable: true,
    },

    returnModel: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    directionModel: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    dataStatus: {
      type: String,
      required: true,
      enum: ["historical_snapshot"],
      immutable: true,
    },

    // Outcome evaluation status

    evaluationStatus: {
      type: String,
      enum: EVALUATION_STATUSES,
      default: "NOT_EVALUATED",
      required: true,
    },

    // Actual market outcome

    evaluation: {
      type: evaluationSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "predictions",
  }
);

// Validate evaluation consistency

predictionSchema.pre("validate", function () {
  const evaluation = this.evaluation;

  // Pending predictions must not contain outcomes

  if (this.evaluationStatus === "NOT_EVALUATED") {
    if (evaluation !== null && evaluation !== undefined) {
      this.invalidate(
        "evaluation",
        "Pending predictions cannot contain evaluation results."
      );
    }

    return;
  }

  // Completed evaluations must contain details

  if (!evaluation) {
    this.invalidate(
      "evaluation",
      "Evaluation details are required."
    );

    return;
  }

  // Unverifiable forecasts must contain a reason

  if (this.evaluationStatus === "UNVERIFIABLE") {
    if (!evaluation.reason?.trim()) {
      this.invalidate(
        "evaluation.reason",
        "Reason is required for unverifiable forecasts."
      );
    }

    return;
  }

  // Validate successfully evaluated forecasts

  if (this.evaluationStatus === "EVALUATED") {
    const requiredFields = [
      "firstSessionDate",
      "firstSessionOpenAt",
      "targetDate",
      "actualClose",
      "referenceAdjustedClose",
      "targetAdjustedClose",
      "actualReturnPct",
      "actualDirection",
      "directionCorrect",
      "absoluteErrorPctPoints",
      "source",
      "dataRetrievedAt",
      "evaluatedAt",
    ];

    for (const field of requiredFields) {
      const value = evaluation[field];

      if (
        value === null ||
        value === undefined ||
        value === ""
      ) {
        this.invalidate(
          `evaluation.${field}`,
          `${field} is required for evaluated forecasts.`
        );
      }
    }

    // Validate trading session sequence

    if (
      evaluation.firstSessionDate &&
      evaluation.firstSessionDate <= this.asOfDate
    ) {
      this.invalidate(
        "evaluation.firstSessionDate",
        "First session must be after reference date."
      );
    }

    if (
      evaluation.targetDate &&
      evaluation.firstSessionDate
    ) {
      const invalidTarget =
        this.horizon === 1
          ? evaluation.targetDate !==
            evaluation.firstSessionDate
          : evaluation.targetDate <=
            evaluation.firstSessionDate;

      if (invalidTarget) {
        this.invalidate(
          "evaluation.targetDate",
          "Invalid target trading session."
        );
      }
    }

    // Check direction correctness

    if (
      Number.isFinite(evaluation.actualReturnPct) &&
      evaluation.actualDirection
    ) {
      const expectedDirection =
        evaluation.actualReturnPct > 0
          ? "UP"
          : "NON-UP";

      if (
        evaluation.actualDirection !==
        expectedDirection
      ) {
        this.invalidate(
          "evaluation.actualDirection",
          "Actual direction does not match actual return."
        );
      }

      const expectedCorrectness =
        this.direction === evaluation.actualDirection;

      if (
        evaluation.directionCorrect !==
        expectedCorrectness
      ) {
        this.invalidate(
          "evaluation.directionCorrect",
          "Direction correctness is inconsistent."
        );
      }
    }

    // Validate forecast timing

    if (
      evaluation.firstSessionOpenAt &&
      this.generatedAt &&
      this.createdAt
    ) {
      const prospective =
        this.generatedAt <
          evaluation.firstSessionOpenAt &&
        this.createdAt <
          evaluation.firstSessionOpenAt;

      const expectedTiming = prospective
        ? "PROSPECTIVE"
        : "RETROSPECTIVE";

      if (
        evaluation.forecastTiming !== expectedTiming
      ) {
        this.invalidate(
          "evaluation.forecastTiming",
          "Forecast timing does not match saved timestamps."
        );
      }
    }
  }
});

// Prevent duplicate forecasts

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

// Prediction history queries

predictionSchema.index({
  asOfDate: -1,
  symbol: 1,
  horizon: 1,
});

predictionSchema.index({
  symbol: 1,
  asOfDate: -1,
});

// Pending evaluation queries

predictionSchema.index({
  evaluationStatus: 1,
  asOfDate: 1,
});

const Prediction = mongoose.model(
  "Prediction",
  predictionSchema
);

module.exports = Prediction;
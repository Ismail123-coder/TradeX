const mongoose = require("mongoose");

const Prediction = require("../models/PredictionModel");

// Configuration

const REQUEST_TIMEOUT = 45000;

const DEFAULT_BATCH_SIZE = 10;

const MAX_BATCH_SIZE = 50;

const PENDING_STATUSES = [
  "PENDING_TARGET",
  "DATA_UNAVAILABLE",
  "MISSING_DATA",
  "CALENDAR_MISMATCH",
  "CALENDAR_UNAVAILABLE",
];

// Validation helpers

const isPositiveNumber = (value) =>
  Number.isFinite(value) && value > 0;

const parseTimestamp = (value) => {
  if (!value) return null;

  const timestamp = new Date(value);

  return Number.isNaN(timestamp.getTime())
    ? null
    : timestamp;
};

const isValidMarketDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = parseTimestamp(
    `${value}T00:00:00.000Z`
  );

  return (
    date !== null &&
    date.toISOString().slice(0, 10) === value
  );
};

const getIndianDate = (date) => {
  const offset = 330 * 60 * 1000;

  return new Date(date.getTime() + offset)
    .toISOString()
    .slice(0, 10);
};

// Validate ML service configuration

const getMLServiceURL = () => {
  const url = new URL(
    process.env.ML_SERVICE_URL ||
    "http://127.0.0.1:8000"
  );

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Invalid ML service configuration."
    );
  }

  return url;
};

// Retrieve actual target session from Python

const fetchForecastTarget = async (prediction) => {
  const url = new URL(
    `/internal/forecast-target/${encodeURIComponent(
      prediction.symbol
    )}`,
    getMLServiceURL()
  );

  url.searchParams.set(
    "as_of_date",
    prediction.asOfDate
  );

  url.searchParams.set(
    "horizon",
    String(prediction.horizon)
  );

  const response = await fetch(url, {
    method: "GET",

    headers: {
      Accept: "application/json",
    },

    signal: AbortSignal.timeout(
      REQUEST_TIMEOUT
    ),

    redirect: "error",
  });

  // Calendar coverage is unavailable

  if (response.status === 409) {
    return {
      status: "CALENDAR_UNAVAILABLE",
    };
  }

  if (!response.ok) {
    throw new Error(
      `ML evaluation request failed (${response.status}).`
    );
  }

  const result = await response.json();

  // Confirm response belongs to requested forecast

  if (
    result?.success !== true ||
    result.symbol !== prediction.symbol ||
    result.asOfDate !== prediction.asOfDate ||
    result.horizon !== prediction.horizon
  ) {
    throw new Error(
      "Invalid forecast target response."
    );
  }

  if (
    result.status !== "READY" &&
    !PENDING_STATUSES.includes(result.status)
  ) {
    throw new Error(
      "Unknown forecast target status."
    );
  }

  return result;
};

// Determine forecast timing

const classifyForecastTiming = (
  prediction,
  firstSessionOpenAt
) => {
  const generatedAt = parseTimestamp(
    prediction.generatedAt
  );

  const createdAt = parseTimestamp(
    prediction.createdAt
  );

  const marketOpen = parseTimestamp(
    firstSessionOpenAt
  );

  if (!generatedAt || !createdAt || !marketOpen) {
    return "UNKNOWN";
  }

  const isProspective =
    generatedAt < marketOpen &&
    createdAt < marketOpen;

  return isProspective
    ? "PROSPECTIVE"
    : "RETROSPECTIVE";
};

// Calculate actual forecast outcome

const buildEvaluation = (
  prediction,
  target
) => {
  if (
    target.status !== "READY" ||
    target.symbol !== prediction.symbol ||
    target.asOfDate !== prediction.asOfDate ||
    target.horizon !== prediction.horizon
  ) {
    throw new Error(
      "Forecast target is not ready or does not match."
    );
  }

  // Validate actual historical prices

  if (
    !isPositiveNumber(
      target.referenceAdjustedClose
    ) ||
    !isPositiveNumber(
      target.targetAdjustedClose
    ) ||
    !isPositiveNumber(target.actualClose)
  ) {
    throw new Error(
      "Invalid actual market prices."
    );
  }

  // Validate prediction fields

  if (
    !Number.isFinite(
      prediction.predictedReturnPct
    ) ||
    !["UP", "NON-UP"].includes(
      prediction.direction
    ) ||
    ![1, 5].includes(prediction.horizon)
  ) {
    throw new Error(
      "Invalid saved prediction."
    );
  }

  // Validate trading session dates

  const dates = target.tradingDates;

  if (
    !isValidMarketDate(prediction.asOfDate) ||
    !isValidMarketDate(target.firstSessionDate) ||
    !isValidMarketDate(target.targetDate) ||
    !Array.isArray(dates) ||
    dates.length !== prediction.horizon ||
    dates[0] !== target.firstSessionDate ||
    dates[dates.length - 1] !== target.targetDate
  ) {
    throw new Error(
      "Invalid trading session dates."
    );
  }

  let previousDate = prediction.asOfDate;

  for (const sessionDate of dates) {
    if (
      !isValidMarketDate(sessionDate) ||
      sessionDate <= previousDate
    ) {
      throw new Error(
        "Invalid trading session sequence."
      );
    }

    previousDate = sessionDate;
  }

  // Validate timestamps

  const firstSessionOpenAt = parseTimestamp(
    target.firstSessionOpenAt
  );

  const dataRetrievedAt = parseTimestamp(
    target.dataRetrievedAt
  );

  const evaluatedAt = new Date();

  if (
    !firstSessionOpenAt ||
    !dataRetrievedAt ||
    getIndianDate(firstSessionOpenAt) !==
      target.firstSessionDate ||
    target.targetDate >=
      getIndianDate(evaluatedAt) ||
    getIndianDate(dataRetrievedAt) <=
      target.targetDate ||
    dataRetrievedAt.getTime() >
      evaluatedAt.getTime() + 5 * 60 * 1000
  ) {
    throw new Error(
      "Invalid evaluation timestamps."
    );
  }

  if (
    target.source !== "Yahoo Finance" ||
    typeof target.calendarVersion !== "string" ||
    !target.calendarVersion.trim()
  ) {
    throw new Error(
      "Invalid historical data provenance."
    );
  }

  // Calculate actual adjusted return

  const actualReturnPct =
    (
      target.targetAdjustedClose /
      target.referenceAdjustedClose - 1
    ) * 100;

  // Determine actual stock direction

  const actualDirection =
    actualReturnPct > 0
      ? "UP"
      : "NON-UP";

  // Compare saved classification prediction

  const directionCorrect =
    prediction.direction === actualDirection;

  // Calculate absolute return error

  const absoluteErrorPctPoints = Math.abs(
    prediction.predictedReturnPct -
    actualReturnPct
  );

  if (
    !Number.isFinite(actualReturnPct) ||
    !Number.isFinite(absoluteErrorPctPoints)
  ) {
    throw new Error(
      "Invalid calculated evaluation."
    );
  }

  // Determine forecast timing

  const forecastTiming =
    classifyForecastTiming(
      prediction,
      firstSessionOpenAt
    );

  // Prepare evaluation document

  return {
    firstSessionDate:
      target.firstSessionDate,

    firstSessionOpenAt,

    targetDate: target.targetDate,

    actualClose: target.actualClose,

    referenceAdjustedClose:
      target.referenceAdjustedClose,

    targetAdjustedClose:
      target.targetAdjustedClose,

    actualReturnPct,

    actualDirection,

    directionCorrect,

    absoluteErrorPctPoints,

    forecastTiming,

    source: target.source,

    dataRetrievedAt,

    evaluatedAt,
  };
};

// Evaluate an individual saved prediction

const evaluatePrediction = async (
  predictionId
) => {
  if (
    !mongoose.isObjectIdOrHexString(predictionId)
  ) {
    throw new Error(
      "Invalid prediction ID."
    );
  }

  const prediction =
    await Prediction.findById(predictionId);

  if (!prediction) {
    return {
      status: "NOT_FOUND",
    };
  }

  // Never overwrite completed evaluations

  if (
    prediction.evaluationStatus !==
    "NOT_EVALUATED"
  ) {
    return {
      status: "ALREADY_PROCESSED",
      predictionId: String(prediction._id),
    };
  }

  // Fetch verified historical data

  const target = await fetchForecastTarget(
    prediction
  );

  // Leave incomplete forecasts pending

  if (target.status !== "READY") {
    return {
      status: target.status,
      predictionId: String(prediction._id),
      symbol: prediction.symbol,
      horizon: prediction.horizon,
      targetDate: target.targetDate || null,
    };
  }

  // Build actual evaluation

  const evaluation = buildEvaluation(
    prediction,
    target
  );

  prediction.evaluation = evaluation;

  prediction.evaluationStatus = "EVALUATED";

  // Run full Mongoose document validation

  await prediction.validate();

  // Atomically update evaluation fields only

  const result = await Prediction.updateOne(
    {
      _id: prediction._id,
      evaluationStatus: "NOT_EVALUATED",
    },

    {
      $set: {
        evaluationStatus: "EVALUATED",

        evaluation:
          prediction.evaluation.toObject(),
      },
    },

    {
      runValidators: true,
    }
  );

  // Another process may have already evaluated it

  if (result.modifiedCount !== 1) {
    return {
      status: "ALREADY_PROCESSED",
      predictionId: String(prediction._id),
    };
  }

  console.log(
    `Evaluated ${prediction.symbol} | ` +
    `${prediction.horizon}D | ` +
    `${evaluation.forecastTiming}`
  );

  return {
    status: "EVALUATED",
    predictionId: String(prediction._id),
    symbol: prediction.symbol,
    horizon: prediction.horizon,
    calendarVersion: target.calendarVersion,
    evaluation,
  };
};

// Evaluate a batch of pending predictions

const evaluatePendingPredictions = async ({
  limit = DEFAULT_BATCH_SIZE,
  afterId = null,
} = {}) => {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_BATCH_SIZE
  ) {
    throw new Error(
      "Invalid evaluation batch size."
    );
  }

  const filter = {
    evaluationStatus: "NOT_EVALUATED",
  };

  // Cursor-based batch traversal

  if (afterId !== null) {
    if (
      !mongoose.isObjectIdOrHexString(afterId)
    ) {
      throw new Error(
        "Invalid evaluation cursor."
      );
    }

    filter._id = {
      $gt: new mongoose.Types.ObjectId(afterId),
    };
  }

  const pendingPredictions =
    await Prediction.find(filter)
      .select("_id")
      .sort({ _id: 1 })
      .limit(limit)
      .lean();

  const summary = {
    checked: 0,
    evaluated: 0,
    pending: 0,
    skipped: 0,
    failed: 0,
    nextCursor: null,
    results: [],
  };

  // Evaluate sequentially to limit provider load

  for (const prediction of pendingPredictions) {
    summary.checked++;

    try {
      const result = await evaluatePrediction(
        prediction._id
      );

      if (result.status === "EVALUATED") {
        summary.evaluated++;

      } else if (
        PENDING_STATUSES.includes(result.status)
      ) {
        summary.pending++;

      } else {
        summary.skipped++;
      }

      summary.results.push(result);

    } catch (error) {
      summary.failed++;

      summary.results.push({
        status: "FAILED",
        predictionId: String(prediction._id),
        message: "Forecast evaluation failed.",
      });

      console.error(
        "Forecast evaluation failed:",
        String(prediction._id)
      );
    }
  }

  // Return a cursor for the next batch

  if (pendingPredictions.length === limit) {
    summary.nextCursor = String(
      pendingPredictions[
        pendingPredictions.length - 1
      ]._id
    );
  }

  return summary;
};

module.exports = {
  buildEvaluation,
  classifyForecastTiming,
  evaluatePrediction,
  evaluatePendingPredictions,
};
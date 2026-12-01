const Prediction = require("../models/PredictionModel");

const MAX_RECORDS = 50000;

const TIMINGS = [
  "PROSPECTIVE",
  "RETROSPECTIVE",
  "UNKNOWN",
];

const DIRECTIONS = ["UP", "NON-UP"];

// Create an empty performance accumulator

const createAccumulator = () => ({
  count: 0,
  correct: 0,
  absoluteErrorSum: 0,
  squaredErrorSum: 0,
});

// Validate timestamps

const getTimestamp = (value) => {
  if (!value) return null;

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
};

// Validate numerical consistency

const approximatelyEqual = (a, b) =>
  Math.abs(a - b) <=
  1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

// Validate completed evaluation

const validateEvaluation = (record) => {
  const evaluation = record.evaluation;

  if (!evaluation) return false;

  if (
    ![1, 5].includes(record.horizon) ||
    !record.symbol ||
    typeof record.modelVersion !== "string" ||
    !record.modelVersion.trim() ||
    !DIRECTIONS.includes(record.direction) ||
    !TIMINGS.includes(evaluation.forecastTiming) ||
    !Number.isFinite(record.predictedReturnPct) ||
    !Number.isFinite(evaluation.actualReturnPct) ||
    !Number.isFinite(evaluation.absoluteErrorPctPoints) ||
    evaluation.absoluteErrorPctPoints < 0 ||
    typeof evaluation.directionCorrect !== "boolean"
  ) {
    return false;
  }

  // Verify actual adjusted prices

  const reference = evaluation.referenceAdjustedClose;
  const target = evaluation.targetAdjustedClose;

  if (
    !Number.isFinite(reference) ||
    !Number.isFinite(target) ||
    reference <= 0 ||
    target <= 0
  ) {
    return false;
  }

  const actualReturn =
    (target / reference - 1) * 100;

  if (
    !Number.isFinite(actualReturn) ||
    !approximatelyEqual(
      actualReturn,
      evaluation.actualReturnPct
    )
  ) {
    return false;
  }

  // Verify actual direction

  const actualDirection =
    evaluation.actualReturnPct > 0
      ? "UP"
      : "NON-UP";

  if (
    evaluation.actualDirection !== actualDirection ||
    evaluation.directionCorrect !==
      (record.direction === actualDirection)
  ) {
    return false;
  }

  // Verify absolute return error

  const expectedError = Math.abs(
    record.predictedReturnPct -
    evaluation.actualReturnPct
  );

  if (
    !Number.isFinite(expectedError ** 2) ||
    !approximatelyEqual(
      expectedError,
      evaluation.absoluteErrorPctPoints
    )
  ) {
    return false;
  }

  // Verify forecast timing classification

  const generatedAt = getTimestamp(
    record.generatedAt
  );

  const createdAt = getTimestamp(
    record.createdAt
  );

  const firstSessionOpenAt = getTimestamp(
    evaluation.firstSessionOpenAt
  );

  let expectedTiming = "UNKNOWN";

  if (
    generatedAt !== null &&
    createdAt !== null &&
    firstSessionOpenAt !== null
  ) {
    expectedTiming =
      generatedAt < firstSessionOpenAt &&
      createdAt < firstSessionOpenAt
        ? "PROSPECTIVE"
        : "RETROSPECTIVE";
  }

  return (
    evaluation.forecastTiming === expectedTiming
  );
};

// Add one forecast to performance metrics

const addForecast = (accumulator, record) => {
  const evaluation = record.evaluation;

  const error = Math.abs(
    record.predictedReturnPct -
    evaluation.actualReturnPct
  );

  accumulator.count++;

  if (evaluation.directionCorrect === true) {
    accumulator.correct++;
  }

  accumulator.absoluteErrorSum += error;

  accumulator.squaredErrorSum += error ** 2;
};

// Calculate final performance metrics

const calculateMetrics = (accumulator) => {
  const {
    count,
    correct,
    absoluteErrorSum,
    squaredErrorSum,
  } = accumulator;

  if (count === 0) {
    return {
      evaluated: 0,
      correct: 0,
      incorrect: 0,
      directionalAccuracyPct: null,
      maePctPoints: null,
      rmsePctPoints: null,
    };
  }

  return {
    evaluated: count,

    correct,

    incorrect: count - correct,

    directionalAccuracyPct:
      (correct / count) * 100,

    maePctPoints:
      absoluteErrorSum / count,

    rmsePctPoints:
      Math.sqrt(squaredErrorSum / count),
  };
};

// Summarize stored forecasts

const summarizeForecasts = async (records) => {
  const summary = {
    total: 0,
    evaluated: 0,
    pending: 0,
    unverifiable: 0,
    validEvaluated: 0,
    excludedEvaluated: 0,
    other: 0,
  };

  const groups = new Map();

  for await (const record of records) {
    summary.total++;

    if (summary.total > MAX_RECORDS) {
      throw new RangeError(
        "Forecast performance record limit exceeded."
      );
    }

    // Count pending forecasts

    if (
      record.evaluationStatus === "NOT_EVALUATED"
    ) {
      summary.pending++;
      continue;
    }

    // Count unverifiable forecasts

    if (
      record.evaluationStatus === "UNVERIFIABLE"
    ) {
      summary.unverifiable++;
      continue;
    }

    // Ignore unknown statuses

    if (
      record.evaluationStatus !== "EVALUATED"
    ) {
      summary.other++;
      continue;
    }

    summary.evaluated++;

    // Exclude invalid evaluation results

    if (!validateEvaluation(record)) {
      summary.excludedEvaluated++;
      continue;
    }

    summary.validEvaluated++;

    const timing =
      record.evaluation.forecastTiming;

    // Never combine different model versions,
    // horizons or forecast timing categories

    const key = JSON.stringify([
      record.modelVersion,
      record.horizon,
      timing,
    ]);

    if (!groups.has(key)) {
      groups.set(key, {
        modelVersion: record.modelVersion,
        horizon: record.horizon,
        forecastTiming: timing,
        overall: createAccumulator(),
        stocks: new Map(),
      });
    }

    const group = groups.get(key);

    addForecast(group.overall, record);

    // Stock-wise performance

    if (!group.stocks.has(record.symbol)) {
      group.stocks.set(
        record.symbol,
        createAccumulator()
      );
    }

    addForecast(
      group.stocks.get(record.symbol),
      record
    );
  }

  const performanceGroups = Array.from(
    groups.values()
  ).map((group) => ({
    modelVersion: group.modelVersion,

    horizon: group.horizon,

    forecastTiming: group.forecastTiming,

    metrics: calculateMetrics(group.overall),

    stocks: Array.from(group.stocks.entries())
      .map(([symbol, accumulator]) => ({
        symbol,
        ...calculateMetrics(accumulator),
      }))
      .sort((a, b) =>
        a.symbol.localeCompare(b.symbol)
      ),
  }));

  // Display prospective timing groups first

  performanceGroups.sort((a, b) =>
    TIMINGS.indexOf(a.forecastTiming) -
      TIMINGS.indexOf(b.forecastTiming) ||
    a.horizon - b.horizon ||
    a.modelVersion.localeCompare(b.modelVersion)
  );

  return {
    summary,
    groups: performanceGroups,
  };
};

// Forecast performance API controller

const GetForecastPerformance = async (req, res) => {
  let cursor;

  try {
    // Retrieve only the required fields

    cursor = Prediction.find({})
      .select(
        "symbol horizon modelVersion " +
        "predictedReturnPct direction " +
        "generatedAt createdAt " +
        "evaluationStatus evaluation"
      )
      .limit(MAX_RECORDS + 1)
      .maxTimeMS(10000)
      .lean()
      .cursor();

    const result = await summarizeForecasts(
      cursor
    );

    return res.status(200).json({
      success: true,

      source: "TradeX Forecast Performance",

      generatedAt: new Date().toISOString(),

      ...result,

      disclaimer:
        "Metrics are based on stored forecast outcomes. " +
        "Prospective timing alone does not establish " +
        "out-of-sample model validity or trading profitability.",
    });

  } catch (error) {
    if (error instanceof RangeError) {
      return res.status(503).json({
        success: false,
        message:
          "Forecast performance requires a smaller analysis scope.",
      });
    }

    console.error(
      "Forecast performance calculation failed:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to retrieve forecast performance.",
    });

  } finally {
    if (cursor) {
      try {
        await cursor.close();
      } catch {
        console.error(
          "Unable to close forecast performance cursor."
        );
      }
    }
  }
};

module.exports = {
  GetForecastPerformance,
  summarizeForecasts,
};
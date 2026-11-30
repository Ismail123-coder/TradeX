const Prediction = require("../models/PredictionModel");

const {
  getAllPredictions,
} = require("./predictionService");

const SUPPORTED_STOCKS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

const SUPPORTED_HORIZONS = [1, 5];

let indexInitialization = null;

// Initialize database indexes before storing forecasts

const initializePredictionStorage = async () => {
  if (!indexInitialization) {
    indexInitialization = Prediction.createIndexes().catch(
      (error) => {
        indexInitialization = null;
        throw error;
      }
    );
  }

  await indexInitialization;
};

// Validate numeric and text fields

const isNonEmptyString = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

const isPositiveNumber = (value) =>
  Number.isFinite(value) && value > 0;

// Convert timestamps to Indian calendar dates

const getIndianDate = (date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
};

// Convert FastAPI response into forecast documents

const prepareForecastRecords = async (snapshot) => {
  if (
    snapshot?.success !== true ||
    snapshot.source !== "TradeX ML" ||
    snapshot.dataStatus !== "historical_snapshot" ||
    !isNonEmptyString(snapshot.modelVersion) ||
    !isNonEmptyString(snapshot.generatedAt) ||
    !Array.isArray(snapshot.predictions) ||
    !Array.isArray(snapshot.unavailableSymbols)
  ) {
    throw new Error("Invalid prediction snapshot.");
  }

  // Require a complete snapshot for all supported stocks

  if (
    snapshot.predictions.length !== SUPPORTED_STOCKS.length ||
    snapshot.unavailableSymbols.length !== 0
  ) {
    throw new Error("Incomplete prediction snapshot.");
  }

  const generatedAt = new Date(snapshot.generatedAt);

  if (
    Number.isNaN(generatedAt.getTime()) ||
    generatedAt.getTime() > Date.now() + 5 * 60 * 1000
  ) {
    throw new Error("Invalid prediction generation time.");
  }

  const records = [];

  const receivedSymbols = new Set();

  const marketDates = new Set();

  for (const stock of snapshot.predictions) {
    if (
      !stock ||
      !SUPPORTED_STOCKS.includes(stock.symbol) ||
      receivedSymbols.has(stock.symbol)
    ) {
      throw new Error("Invalid or duplicate stock symbol.");
    }

    receivedSymbols.add(stock.symbol);

    // Validate stock-level prediction information

    if (
      !isNonEmptyString(stock.company) ||
      stock.exchange !== "NSE" ||
      stock.currency !== "INR" ||
      !isPositiveNumber(stock.referencePrice) ||
      !isNonEmptyString(stock.asOfDate) ||
      stock.modelVersion !== snapshot.modelVersion ||
      stock.generatedAt !== snapshot.generatedAt ||
      stock.dataStatus !== snapshot.dataStatus
    ) {
      throw new Error(
        `Invalid stock prediction for ${stock.symbol}.`
      );
    }

    if (stock.asOfDate >= getIndianDate(generatedAt)) {
      throw new Error(
        `Invalid reference session for ${stock.symbol}.`
      );
    }

    marketDates.add(stock.asOfDate);

    if (
      !Array.isArray(stock.forecasts) ||
      stock.forecasts.length !== SUPPORTED_HORIZONS.length
    ) {
      throw new Error(
        `Incomplete forecast horizons for ${stock.symbol}.`
      );
    }

    const receivedHorizons = new Set();

    // Convert each horizon into a separate document

    for (const forecast of stock.forecasts) {
      if (
        !forecast ||
        !SUPPORTED_HORIZONS.includes(forecast.horizon) ||
        receivedHorizons.has(forecast.horizon)
      ) {
        throw new Error(
          `Invalid forecast horizon for ${stock.symbol}.`
        );
      }

      receivedHorizons.add(forecast.horizon);

      // Validate forecast values

      if (
        !Number.isFinite(forecast.predictedReturnPct) ||
        !["UP", "NON-UP"].includes(forecast.direction) ||
        !isNonEmptyString(forecast.returnModel) ||
        !isNonEmptyString(forecast.directionModel)
      ) {
        throw new Error(
          `Invalid forecast values for ${stock.symbol}.`
        );
      }

      if (
        forecast.predictedPrice !== null &&
        !isPositiveNumber(forecast.predictedPrice)
      ) {
        throw new Error("Invalid predicted closing price.");
      }

      if (
        forecast.probabilityUpPct !== null &&
        (
          !Number.isFinite(forecast.probabilityUpPct) ||
          forecast.probabilityUpPct < 0 ||
          forecast.probabilityUpPct > 100
        )
      ) {
        throw new Error("Invalid UP probability.");
      }

      const document = new Prediction({
        symbol: stock.symbol,

        company: stock.company,

        exchange: stock.exchange,

        currency: stock.currency,

        asOfDate: stock.asOfDate,

        generatedAt,

        modelVersion: snapshot.modelVersion,

        horizon: forecast.horizon,

        referencePrice: stock.referencePrice,

        predictedPrice: forecast.predictedPrice,

        predictedReturnPct:
          forecast.predictedReturnPct,

        direction: forecast.direction,

        probabilityUpPct:
          forecast.probabilityUpPct,

        returnModel: forecast.returnModel,

        directionModel: forecast.directionModel,

        dataStatus: stock.dataStatus,

        evaluationStatus: "NOT_EVALUATED",
      });

      // Validate against the existing Mongoose schema

      await document.validate();

      const record = document.toObject();

      // Let MongoDB assign an ID when inserting

      delete record._id;

      records.push(record);
    }
  }

  if (marketDates.size !== 1) {
    throw new Error(
      "Inconsistent market reference dates."
    );
  }

  return records;
};

// Insert only forecasts that do not already exist

const saveForecastRecords = async (records) => {
  await initializePredictionStorage();

  let insertedCount = 0;

  let existingCount = 0;

  for (const record of records) {
    // Match the compound unique index

    const filter = {
      symbol: record.symbol,

      exchange: record.exchange,

      asOfDate: record.asOfDate,

      horizon: record.horizon,

      modelVersion: record.modelVersion,
    };

    const now = new Date();

    try {
      const result =
        await Prediction.collection.updateOne(
          filter,
          {
            $setOnInsert: {
              ...record,

              createdAt: now,

              updatedAt: now,
            },
          },
          {
            upsert: true,
          }
        );

      if (result.upsertedCount === 1) {
        insertedCount++;
      } else {
        existingCount++;
      }
    } catch (error) {
      // Handle a concurrent insertion of the same forecast

      if (error.code === 11000) {
        const existing =
          await Prediction.collection.findOne(filter);

        if (existing) {
          existingCount++;
          continue;
        }
      }

      throw error;
    }
  }

  return {
    totalRecords: records.length,

    insertedCount,

    existingCount,
  };
};

// Main prediction synchronization function

const syncPredictions = async () => {
  // Retrieve actual forecasts from FastAPI

  const snapshot = await getAllPredictions();

  // Validate all records before inserting anything

  const records = await prepareForecastRecords(
    snapshot
  );

  // Save only new forecast records

  const result = await saveForecastRecords(records);

  const summary = {
    success: true,

    modelVersion: snapshot.modelVersion,

    marketDate: records[0].asOfDate,

    ...result,

    synchronizedAt: new Date().toISOString(),
  };

  console.log(
    "Prediction synchronization completed:",
    summary
  );

  return summary;
};

module.exports = {
  initializePredictionStorage,
  prepareForecastRecords,
  syncPredictions,
};
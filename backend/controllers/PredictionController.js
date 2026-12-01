const Prediction = require("../models/PredictionModel");

const {
  MLServiceError,
  getMLHealth,
  getModelInformation,
  getAllPredictions,
  getStockPrediction,
} = require("../services/predictionService");

const SUPPORTED_STOCKS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

const SUPPORTED_STATUSES = [
  "NOT_EVALUATED",
  "EVALUATED",
  "UNVERIFIABLE",
];

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_PAGE = 1000;

// Custom query validation error

class QueryValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "QueryValidationError";
  }
}

// Handle prediction API errors

const handlePredictionError = (res, error) => {
  if (error instanceof MLServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error(
    "Prediction controller error:",
    error.message
  );

  return res.status(500).json({
    success: false,
    message: "Unable to process prediction request.",
  });
};

// Validate optional string parameters

const readString = (value, name) => {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    value.trim() === ""
  ) {
    throw new QueryValidationError(
      `Invalid ${name} parameter.`
    );
  }

  return value.trim();
};

// Validate pagination parameters

const readInteger = (
  value,
  name,
  defaultValue,
  maxValue
) => {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    throw new QueryValidationError(
      `${name} must be a positive integer.`
    );
  }

  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number > maxValue
  ) {
    throw new QueryValidationError(
      `${name} must be between 1 and ${maxValue}.`
    );
  }

  return number;
};

// Validate YYYY-MM-DD market reference dates

const readMarketDate = (value, name) => {
  const dateString = readString(value, name);

  if (dateString === undefined) {
    return undefined;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new QueryValidationError(
      `${name} must use YYYY-MM-DD format.`
    );
  }

  const date = new Date(
    `${dateString}T00:00:00.000Z`
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateString
  ) {
    throw new QueryValidationError(
      `Invalid ${name} date.`
    );
  }

  return dateString;
};

// Build validated prediction history filters

const prepareHistoryQuery = (query) => {
  const allowedParameters = [
    "symbol",
    "horizon",
    "fromDate",
    "toDate",
    "status",
    "page",
    "limit",
  ];

  for (const key of Object.keys(query)) {
    if (!allowedParameters.includes(key)) {
      throw new QueryValidationError(
        `Unsupported query parameter: ${key}`
      );
    }
  }

  const filter = {};

  // Stock filter

  const symbol = readString(
    query.symbol,
    "symbol"
  )?.toUpperCase();

  if (symbol !== undefined) {
    if (!SUPPORTED_STOCKS.includes(symbol)) {
      throw new QueryValidationError(
        "Unsupported stock symbol."
      );
    }

    filter.symbol = symbol;
  }

  // Forecast horizon filter

  const horizonValue = readString(
    query.horizon,
    "horizon"
  );

  if (horizonValue !== undefined) {
    if (!["1", "5"].includes(horizonValue)) {
      throw new QueryValidationError(
        "Forecast horizon must be 1 or 5."
      );
    }

    filter.horizon = Number(horizonValue);
  }

  // Evaluation status filter

  const status = readString(
    query.status,
    "status"
  )?.toUpperCase();

  if (status !== undefined) {
    if (!SUPPORTED_STATUSES.includes(status)) {
      throw new QueryValidationError(
        "Invalid evaluation status."
      );
    }

    filter.evaluationStatus = status;
  }

  // Market date range filters

  const fromDate = readMarketDate(
    query.fromDate,
    "fromDate"
  );

  const toDate = readMarketDate(
    query.toDate,
    "toDate"
  );

  if (
    fromDate !== undefined &&
    toDate !== undefined &&
    fromDate > toDate
  ) {
    throw new QueryValidationError(
      "fromDate cannot be later than toDate."
    );
  }

  if (fromDate || toDate) {
    filter.asOfDate = {};

    if (fromDate) {
      filter.asOfDate.$gte = fromDate;
    }

    if (toDate) {
      filter.asOfDate.$lte = toDate;
    }
  }

  // Pagination

  const page = readInteger(
    query.page,
    "page",
    1,
    MAX_PAGE
  );

  const limit = readInteger(
    query.limit,
    "limit",
    DEFAULT_LIMIT,
    MAX_LIMIT
  );

  return {
    filter,
    page,
    limit,

    appliedFilters: {
      symbol: symbol || null,

      horizon: filter.horizon || null,

      status: status || null,

      fromDate: fromDate || null,

      toDate: toDate || null,
    },
  };
};

// Check Python ML service health

const GetMLHealth = async (req, res) => {
  try {
    const data = await getMLHealth();

    return res.status(200).json(data);

  } catch (error) {
    return handlePredictionError(res, error);
  }
};

// Retrieve trained model information

const GetModelInformation = async (req, res) => {
  try {
    const data = await getModelInformation();

    return res.status(200).json(data);

  } catch (error) {
    return handlePredictionError(res, error);
  }
};

// Retrieve latest predictions for all stocks

const GetAllPredictions = async (req, res) => {
  try {
    const data = await getAllPredictions();

    return res.status(200).json(data);

  } catch (error) {
    return handlePredictionError(res, error);
  }
};

// Retrieve individual stock prediction

const GetStockPrediction = async (req, res) => {
  try {
    const { symbol } = req.params;

    const data = await getStockPrediction(symbol);

    return res.status(200).json(data);

  } catch (error) {
    return handlePredictionError(res, error);
  }
};

// Retrieve persistent prediction history from MongoDB

const GetPredictionHistory = async (req, res) => {
  try {
    const {
      filter,
      page,
      limit,
      appliedFilters,
    } = prepareHistoryQuery(req.query);

    const skip = (page - 1) * limit;

    // Retrieve records and total count

    const [records, totalRecords] =
      await Promise.all([

        Prediction.find(filter)
          .sort({
            asOfDate: -1,
            symbol: 1,
            horizon: 1,
            _id: 1,
          })
          .skip(skip)
          .limit(limit)
          .maxTimeMS(5000)
          .lean()
          .exec(),

        Prediction.countDocuments(filter)
          .maxTimeMS(5000)
          .exec(),
      ]);

    const totalPages = Math.ceil(
      totalRecords / limit
    );

    return res.status(200).json({
      success: true,

      source: "TradeX Prediction History",

      count: records.length,

      records,

      filters: appliedFilters,

      pagination: {
        page,

        limit,

        totalRecords,

        totalPages,

        hasNextPage:
          page < totalPages && page < MAX_PAGE,

        hasPreviousPage: page > 1,
      },
    });

  } catch (error) {
    if (error instanceof QueryValidationError) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error(
      "Prediction history error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve prediction history.",
    });
  }
};

module.exports = {
  GetMLHealth,
  GetModelInformation,
  GetAllPredictions,
  GetStockPrediction,
  GetPredictionHistory,
};
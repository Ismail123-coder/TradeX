const {
  getMarketData,
  getHistoricalData,
} = require("../services/marketService");

// Get market quotes

const GetMarketQuotes = async (req, res) => {
  try {
    const marketData = await getMarketData();

    return res.status(200).json({
      success: true,
      message: "Market data fetched successfully",
      ...marketData,
    });
  } catch (error) {
    console.error(
      "Market data error:",
      error.message
    );

    return res.status(503).json({
      success: false,
      message:
        "Market data is temporarily unavailable. Please try again later.",
    });
  }
};

// Get historical stock data

const GetHistoricalData = async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();

    const range = String(
      req.query.range || "1M"
    ).toUpperCase();

    const historicalData =
      await getHistoricalData(symbol, range);

    return res.status(200).json({
      success: true,

      message:
        "Historical market data fetched successfully",

      ...historicalData,
    });

  } catch (error) {
    console.error(
      "Historical data error:",
      error.message
    );

    if (
      error.statusCode === 400 ||
      error.statusCode === 404
    ) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(503).json({
      success: false,
      message:
        "Historical market data is temporarily unavailable.",
    });
  }
};

module.exports = {
  GetMarketQuotes,
  GetHistoricalData,
};
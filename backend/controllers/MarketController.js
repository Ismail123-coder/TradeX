const {
  getMarketData,
} = require("../services/marketService");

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

module.exports = {
  GetMarketQuotes,
};
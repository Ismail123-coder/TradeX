const {
  Watchlist,
  SUPPORTED_SYMBOLS,
  DEFAULT_SYMBOLS,
} = require("../models/WatchlistModel");

// Get user's watchlist

const GetWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;

    const watchlist = await Watchlist.findOne({
      userId,
    }).lean();

    return res.status(200).json({
      success: true,

      message: "Watchlist fetched successfully",

      symbols: watchlist
        ? watchlist.symbols
        : [...DEFAULT_SYMBOLS],
    });

  } catch (error) {
    console.error(
      "Get watchlist error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch watchlist",
    });
  }
};

// Add or remove a stock

const UpdateWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;

    const symbol = req.params.symbol
      .trim()
      .toUpperCase();

    const { saved } = req.body || {};

    if (!SUPPORTED_SYMBOLS.includes(symbol)) {
      return res.status(400).json({
        success: false,
        message: "Stock is not supported",
      });
    }

    if (typeof saved !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Saved must be true or false",
      });
    }

    // Initialize watchlist for a new user

    try {
      await Watchlist.updateOne(
        { userId },

        {
          $setOnInsert: {
            userId,
            symbols: [...DEFAULT_SYMBOLS],
          },
        },

        {
          upsert: true,
          setDefaultsOnInsert: false,
          runValidators: true,
        }
      );

    } catch (error) {
      // Handle simultaneous first-time requests

      if (error.code !== 11000) {
        throw error;
      }
    }

    // Add or remove the requested stock

    const update = saved
      ? {
          $addToSet: {
            symbols: symbol,
          },
        }
      : {
          $pull: {
            symbols: symbol,
          },
        };

    const watchlist =
      await Watchlist.findOneAndUpdate(
        { userId },

        update,

        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!watchlist) {
      throw new Error("Watchlist not found");
    }

    return res.status(200).json({
      success: true,

      message: saved
        ? "Stock saved to watchlist"
        : "Stock removed from watchlist",

      symbols: watchlist.symbols,
    });

  } catch (error) {
    console.error(
      "Update watchlist error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update watchlist",
    });
  }
};

module.exports = {
  GetWatchlist,
  UpdateWatchlist,
};
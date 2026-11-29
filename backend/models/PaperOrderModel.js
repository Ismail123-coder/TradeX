const mongoose = require("mongoose");

const moneyField = () => ({
  type: Number,
  required: true,
  min: 0,
  validate: Number.isSafeInteger,
});

const paperOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    requestId: {
      type: String,
      required: true,
    },

    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    company: {
      type: String,
      required: true,
    },

    exchange: {
      type: String,
      enum: ["NSE"],
      default: "NSE",
    },

    side: {
      type: String,
      enum: ["BUY", "SELL"],
      required: true,
    },

    orderType: {
      type: String,
      enum: ["MARKET"],
      default: "MARKET",
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    pricePaise: moneyField(),

    totalPaise: moneyField(),

    feesPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    realizedPnlPaise: {
      type: Number,
      default: null,
      validate: {
        validator: (value) =>
          value === null ||
          Number.isSafeInteger(value),
      },
    },

    balanceAfterPaise: moneyField(),

    status: {
      type: String,
      enum: ["FILLED"],
      default: "FILLED",
    },

    executionMode: {
      type: String,
      enum: ["PAPER"],
      default: "PAPER",
    },

    quoteSource: {
      type: String,
      required: true,
    },

    quoteTime: {
      type: Date,
      required: true,
    },

    quoteMarketState: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

paperOrderSchema.index(
  {
    userId: 1,
    requestId: 1,
  },
  {
    unique: true,
  }
);

paperOrderSchema.index({
  userId: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "PaperOrder",
  paperOrderSchema
);
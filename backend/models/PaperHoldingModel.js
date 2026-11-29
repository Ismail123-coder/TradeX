const mongoose = require("mongoose");

const paperHoldingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    exchange: {
      type: String,
      enum: ["NSE"],
      default: "NSE",
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    costBasisPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
  },
  {
    timestamps: true,
  }
);

paperHoldingSchema.index(
  {
    userId: 1,
    exchange: 1,
    symbol: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model(
  "PaperHolding",
  paperHoldingSchema
);
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    otpChallenge: {
      type: String,
      select: false,
    },

    otpHash: {
      type: String,
      select: false,
    },

    otpExpiresAt: {
      type: Date,
      select: false,
    },

    otpSentAt: {
      type: Date,
      select: false,
    },

    otpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    resetChallenge: {
  type: String,
  select: false,
},

resetOtpHash: {
  type: String,
  select: false,
},

resetOtpExpiresAt: {
  type: Date,
  select: false,
},

resetOtpSentAt: {
  type: Date,
  select: false,
},

resetOtpAttempts: {
  type: Number,
  default: 0,
  select: false,
},

sessionVersion: {
  type: Number,
  default: 0,
},

    virtualBalancePaise: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
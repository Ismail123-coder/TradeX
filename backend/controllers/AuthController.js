const User = require("../models/UserModel");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const sendOTP = require("../services/emailService");
const { generateOTP, hashOTP } = require("../utils/otp");

const INITIAL_BALANCE = 100000000; // ₹10,00,000 in paise

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validEmail = (email) =>
  typeof email === "string" &&
  email.length <= 254 &&
  emailRegex.test(email);

const validChallenge = (challengeId) =>
  typeof challengeId === "string" &&
  /^[a-f0-9]{64}$/.test(challengeId);

const respond = (res, status, success, message, extra = {}) =>
  res.status(status).json({
    success,
    message,
    ...extra,
  });

const deliverOTP = async (res, email, otp, challengeId, status) => {
  try {
    await sendOTP(email, otp);

    return respond(res, status, true, "Verification OTP sent", {
      verificationRequired: true,
      challengeId,
    });
  } catch (error) {
    console.error("Email delivery failed:", error.code || error.name);

    return respond(res, 503, false, "Unable to send OTP. Try resending after 60 seconds.", {
      challengeId,
      verificationRequired: true,
    });
  }
};

// User Registration

const Signup = async (req, res) => {
  try {
    let { username, email, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return respond(res, 400, false, "All fields are required");
    }

    username = username.trim();
    email = email.trim().toLowerCase();

    if (!username || username.length > 80) {
      return respond(res, 400, false, "Enter a valid username");
    }

    if (!validEmail(email)) {
      return respond(res, 400, false, "Enter a valid email address");
    }

    if (
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return respond(res, 400, false, "Password must be at least 8 characters and at most 72 bytes");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const challengeId = crypto.randomBytes(32).toString("hex");

    const { otp, ...otpData } = generateOTP(challengeId);

    await User.findOneAndUpdate(
      {
        email,
        isEmailVerified: false,
        $or: [
          { otpSentAt: null },
          { otpSentAt: { $lte: new Date(Date.now() - 60000) } },
        ],
      },
      {
        $set: {
          username,
          email,
          password: hashedPassword,
          otpChallenge: challengeId,
          ...otpData,
        },
        $setOnInsert: {
          virtualBalancePaise: 0,
        },
      },
      {
        upsert: true,
       new: true,
        runValidators: true,
      }
    );

    return deliverOTP(res, email, otp, challengeId, 201);

  } catch (error) {
    if (error.code === 11000) {
      return respond(
        res,
        409,
        false,
        "Email already registered or OTP recently sent"
      );
    }

    console.error("Signup error:", error.name);

    return respond(res, 500, false, "Internal server error");
  }
};

// Verify Email OTP

const VerifyOTP = async (req, res) => {
  try {
    let { email, otp, challengeId } = req.body || {};

    email = typeof email === "string"
      ? email.trim().toLowerCase()
      : "";

    if (
      !validEmail(email) ||
      !validChallenge(challengeId) ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return respond(res, 400, false, "Invalid verification details");
    }

    const filter = {
      email,
      isEmailVerified: false,
      otpChallenge: challengeId,
      otpExpiresAt: { $gt: new Date() },
      otpAttempts: { $gt: 0 },
    };

    const user = await User.findOneAndUpdate(
      {
        ...filter,
        otpHash: hashOTP(challengeId, otp),
      },
      {
        $set: {
          isEmailVerified: true,
          virtualBalancePaise: INITIAL_BALANCE,
        },
        $unset: {
          otpChallenge: "",
          otpHash: "",
          otpExpiresAt: "",
          otpSentAt: "",
          otpAttempts: "",
        },
      },
      { returnDocument: "after" }
    );

    if (!user) {
      await User.updateOne(filter, {
        $inc: { otpAttempts: -1 },
      });

      return respond(
        res,
        400,
        false,
        "Invalid or expired OTP, or attempts exhausted"
      );
    }

    return respond(res, 200, true, "Email verified successfully", {
      virtualBalance: user.virtualBalancePaise / 100,
    });

  } catch (error) {
    console.error("OTP verification error:", error.name);

    return respond(res, 500, false, "Internal server error");
  }
};

// Resend OTP

const ResendOTP = async (req, res) => {
  try {
    let { email, challengeId } = req.body || {};

    email = typeof email === "string"
      ? email.trim().toLowerCase()
      : "";

    if (!validEmail(email) || !validChallenge(challengeId)) {
      return respond(res, 400, false, "Invalid verification details");
    }

    const { otp, ...otpData } = generateOTP(challengeId);

    const user = await User.findOneAndUpdate(
      {
        email,
        isEmailVerified: false,
        otpChallenge: challengeId,
        otpSentAt: {
          $lte: new Date(Date.now() - 60000),
        },
      },
      { $set: otpData },
      {returnDocument: "after" }
    );

    if (!user) {
      return respond(
        res,
        400,
        false,
        "Unable to resend OTP. Check registration or wait 60 seconds."
      );
    }

    return deliverOTP(res, email, otp, challengeId, 200);

  } catch (error) {
    console.error("Resend OTP error:", error.name);

    return respond(res, 500, false, "Internal server error");
  }
};

module.exports = { Signup, VerifyOTP, ResendOTP };
const User = require("../models/UserModel");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const sendOTP = require("../services/emailService");
const { generateOTP, hashOTP } = require("../utils/otp");

const respond = (res, status, success, message, extra = {}) =>
  res.status(status).json({
    success,
    message,
    ...extra,
  });

const normalizeEmail = (email) =>
  typeof email === "string"
    ? email.trim().toLowerCase()
    : "";

const validEmail = (email) =>
  email.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Forgot Password

const ForgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!validEmail(email)) {
      return respond(res, 400, false, "Enter a valid email address");
    }

    const challengeId = crypto.randomBytes(32).toString("hex");

    const {
      otp,
      otpHash,
      otpExpiresAt,
      otpSentAt,
      otpAttempts,
    } = generateOTP(`reset:${challengeId}`);

    const user = await User.findOneAndUpdate(
      {
        email,
        isEmailVerified: true,
        $or: [
          { resetOtpSentAt: null },
          {
            resetOtpSentAt: {
              $lte: new Date(Date.now() - 60000),
            },
          },
        ],
      },
      {
        $set: {
          resetChallenge: challengeId,
          resetOtpHash: otpHash,
          resetOtpExpiresAt: otpExpiresAt,
          resetOtpSentAt: otpSentAt,
          resetOtpAttempts: otpAttempts,
        },
      },
      { returnDocument: "after" }
    );

    if (user) {
      try {
        await sendOTP(email, otp, "reset");
      } catch (error) {
        console.error(
          "Reset email delivery failed:",
          error.code || error.name
        );
      }
    }

    return respond(
      res,
      200,
      true,
      "If an eligible account exists, a recovery OTP will be sent.",
      { challengeId }
    );

  } catch (error) {
    console.error("Forgot password error:", error.name);

    return respond(res, 500, false, "Internal server error");
  }
};

// Reset Password

const ResetPassword = async (req, res) => {
  try {
    const {
      email,
      otp,
      challengeId,
      newPassword,
    } = req.body || {};

    const normalizedEmail = normalizeEmail(email);

    if (
      !validEmail(normalizedEmail) ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp) ||
      typeof challengeId !== "string" ||
      !/^[a-f0-9]{64}$/.test(challengeId)
    ) {
      return respond(res, 400, false, "Invalid recovery details");
    }

    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      Buffer.byteLength(newPassword, "utf8") > 72
    ) {
      return respond(
        res,
        400,
        false,
        "Password must be at least 8 characters and at most 72 bytes"
      );
    }

    const filter = {
      email: normalizedEmail,
      isEmailVerified: true,
      resetChallenge: challengeId,
      resetOtpExpiresAt: { $gt: new Date() },
      resetOtpAttempts: { $gt: 0 },
    };

    const otpHash = hashOTP(`reset:${challengeId}`, otp);

    const validRequest = await User.exists({
      ...filter,
      resetOtpHash: otpHash,
    });

    if (!validRequest) {
      await User.updateOne(
        {
          ...filter,
          resetOtpHash: { $ne: otpHash },
        },
        {
          $inc: { resetOtpAttempts: -1 },
        }
      );

      return respond(
        res,
        400,
        false,
        "Invalid or expired OTP, or attempts exhausted"
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    const user = await User.findOneAndUpdate(
      {
        ...filter,
        resetOtpHash: otpHash,
        resetOtpExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          password: hashedPassword,
        },

        $inc: {
          sessionVersion: 1,
        },

        $unset: {
          resetChallenge: "",
          resetOtpHash: "",
          resetOtpExpiresAt: "",
          resetOtpSentAt: "",
          resetOtpAttempts: "",
          otpChallenge: "",
          otpHash: "",
          otpExpiresAt: "",
          otpSentAt: "",
          otpAttempts: "",
        },
      },
      { returnDocument: "after"}
    );

    if (!user) {
      return respond(res, 400, false, "Recovery request is no longer valid");
    }

    return respond(
      res,
      200,
      true,
      "Password reset successfully. Please log in again."
    );

  } catch (error) {
    console.error("Reset password error:", error.name);

    return respond(res, 500, false, "Internal server error");
  }
};

module.exports = {
  ForgotPassword,
  ResetPassword,
};
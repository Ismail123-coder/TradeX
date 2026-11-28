const crypto = require("crypto");

const hashOTP = (challengeId, otp) => {
  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(`${challengeId}:${otp}`)
    .digest("hex");
};

const generateOTP = (challengeId) => {
  const otp = crypto
    .randomInt(0, 1000000)
    .toString()
    .padStart(6, "0");

  return {
    otp,
    otpHash: hashOTP(challengeId, otp),
    otpExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
    otpSentAt: new Date(),
    otpAttempts: 5,
  };
};

module.exports = { generateOTP, hashOTP };
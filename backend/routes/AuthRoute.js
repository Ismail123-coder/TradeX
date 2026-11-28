const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  Signup,
  VerifyOTP,
  ResendOTP,
} = require("../controllers/AuthController");

const router = express.Router();

const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Try again later.",
  },
});

const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many verification attempts.",
  },
});

router.post("/signup", emailLimiter, Signup);

router.post("/verify-otp", verificationLimiter, VerifyOTP);

router.post("/resend-otp", emailLimiter, ResendOTP);

module.exports = router;
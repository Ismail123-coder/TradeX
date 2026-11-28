const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  Signup,
  VerifyOTP,
  ResendOTP,
} = require("../controllers/AuthController");

const {
  Login,
  VerifyLoginOTP,
  GetCurrentUser,
  Logout,
} = require("../controllers/LoginController");

const {
  ForgotPassword,
  ResetPassword,
} = require("../controllers/PasswordController");

const requireAuth = require("../middleware/AuthMiddleware");

const router = express.Router();

const createLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message,
    },
  });

const emailLimiter = createLimiter(
  10,
  "Too many requests. Try again later."
);

const verificationLimiter = createLimiter(
  30,
  "Too many verification attempts."
);

const loginLimiter = createLimiter(
  10,
  "Too many login attempts. Try again later."
);

// Registration
router.post("/signup", emailLimiter, Signup);
router.post("/verify-otp", verificationLimiter, VerifyOTP);
router.post("/resend-otp", emailLimiter, ResendOTP);

// Login
router.post("/login", loginLimiter, Login);
router.post("/verify-login-otp", verificationLimiter, VerifyLoginOTP);

// Password Recovery
router.post("/forgot-password", emailLimiter, ForgotPassword);
router.post("/reset-password", verificationLimiter, ResetPassword);

// User Session
router.get("/me", requireAuth, GetCurrentUser);
router.post("/logout", Logout);

module.exports = router;
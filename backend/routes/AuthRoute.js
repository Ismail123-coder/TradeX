const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { Signup } = require("../controllers/AuthController");

const router = express.Router();

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Try again later.",
  },
});

router.post("/signup", signupLimiter, Signup);

module.exports = router;
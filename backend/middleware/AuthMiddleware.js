const User = require("../models/UserModel");

const requireAuth = async (req, res, next) => {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await User.findOne({
      _id: req.session.userId,
      isEmailVerified: true,
    });

    if (
      !user ||
      req.session.sessionVersion !== user.sessionVersion
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
      });
    }

    req.user = user;

    next();

  } catch (error) {
    console.error("Authentication error:", error.name);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

module.exports = requireAuth;
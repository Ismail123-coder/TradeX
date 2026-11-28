require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const authRoute = require("./routes/AuthRoute");
const User = require("./models/UserModel");

const app = express();
const PORT = process.env.PORT || 3002;

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json());

app.use("/api/auth", authRoute);

app.get("/", (req, res) => {
  res.send("TradeX Backend is running");
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TradeX API is working",
  });
});

const startServer = async () => {
  try {
    await connectDB();
    await User.init();

    app.listen(PORT, () => {
      console.log(`Server is listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
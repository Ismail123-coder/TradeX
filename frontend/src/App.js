import React, { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";

import HomePage from "./pages/home/HomePage";
import Login from "./pages/login/Login";
import Signup from "./pages/signup/Signup";
import VerifyOTP from "./pages/verification/VerifyOTP";
import ForgotPassword from "./pages/forgotpassword/ForgotPassword";
import ResetPassword from "./pages/forgotpassword/ResetPassword";

import Dashboard from "./pages/dashboard/Dashboard";
import Markets from "./pages/market/Markets";
import Watchlist from "./pages/watchlist/Watchlist";
import StockDetails from "./pages/market/StockDetails";
import OrderWindow from "./pages/orders/OrderWindow";
import Orders from "./pages/orders/Orders";
import Holdings from "./pages/holdings/Holdings";
import Positions from "./pages/positions/Positions";
import Funds from "./pages/funds/Funds";
import Transactions from "./pages/transactions/Transactions";
import Predictions from "./pages/predictions/Predictions";
import Profile from "./pages/profile/Profile";

function App() {
  const [watchlist, setWatchlist] = useState([
    "RELIANCE",
    "TCS",
    "INFY",
    "HDFCBANK",
  ]);

  const toggleWatchlist = (symbol) => {
    setWatchlist((prev) =>
      prev.includes(symbol)
        ? prev.filter((item) => item !== symbol)
        : [...prev, symbol]
    );
  };

  return (
    <BrowserRouter>
      <Routes>

        {/* Public Routes */}

        <Route path="/" element={<HomePage />} />

        <Route path="/login" element={<Login />} />

        <Route path="/signup" element={<Signup />} />

        <Route
          path="/verify-otp"
          element={<VerifyOTP />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        {/* Protected Routes */}

        <Route element={<ProtectedRoute />}>

          <Route
            path="/dashboard"
            element={<Dashboard watchlist={watchlist} />}
          />

          <Route
            path="/market"
            element={
              <Markets
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
              />
            }
          />

          <Route
            path="/market/:symbol"
            element={
              <StockDetails
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
              />
            }
          />

          <Route
            path="/market/:symbol/order"
            element={<OrderWindow />}
          />

          <Route
            path="/watchlist"
            element={
              <Watchlist
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
              />
            }
          />

          <Route
            path="/orders"
            element={<Orders />}
          />

          <Route
            path="/holdings"
            element={<Holdings />}
          />

          <Route
            path="/holdings/positions"
            element={<Positions />}
          />

          <Route
            path="/funds"
            element={<Funds />}
          />

          <Route
            path="/transactions"
            element={<Transactions />}
          />

          <Route
            path="/predictions"
            element={<Predictions />}
          />

          <Route
            path="/profile"
            element={<Profile />}
          />

        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
import React from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  useOutletContext,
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
import StockDetails from "./pages/market/StockDetails";

import Watchlist from "./pages/watchlist/Watchlist";

import OrderWindow from "./pages/orders/OrderWindow";
import Orders from "./pages/orders/Orders";

import Holdings from "./pages/holdings/Holdings";
import Positions from "./pages/positions/Positions";

import Funds from "./pages/funds/Funds";
import Transactions from "./pages/transactions/Transactions";

import Predictions from "./pages/predictions/Predictions";

import Profile from "./pages/profile/Profile";

// Supply watchlist props to existing pages

function WatchlistPage({ Page }) {
  const {
    watchlist,
    toggleWatchlist,
  } = useOutletContext();

  return (
    <Page
      watchlist={watchlist}
      onToggleWatchlist={toggleWatchlist}
    />
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public Routes */}

        <Route
          path="/"
          element={<HomePage />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />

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
            element={
              <WatchlistPage Page={Dashboard} />
            }
          />

          <Route
            path="/market"
            element={
              <WatchlistPage Page={Markets} />
            }
          />

          <Route
            path="/market/:symbol"
            element={
              <WatchlistPage Page={StockDetails} />
            }
          />

          <Route
            path="/market/:symbol/order"
            element={<OrderWindow />}
          />

          <Route
            path="/watchlist"
            element={
              <WatchlistPage Page={Watchlist} />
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
import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import HomePage from "./pages/home/HomePage";
import Login from "./pages/login/Login";
import Signup from "./pages/signup/Signup";
import VerifyOTP from "./pages/verification/VerifyOTP";
import ForgotPassword from "./pages/forgotpassword/ForgotPassword";
import ResetPassword from "./pages/forgotpassword/ResetPassword";
import Dashboard from "./pages/dashboard/Dashboard";
import Markets from "./pages/market/Markets";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/market" element={<Markets />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
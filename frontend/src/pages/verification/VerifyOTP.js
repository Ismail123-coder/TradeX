import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import api from "../../services/api";

function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const { email, challengeId, notice, purpose } =
    location.state || {};

  const isLogin = purpose === "login";

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState(notice || "");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!email || (!isLogin && !challengeId)) {
      setError("Verification details missing. Please try again.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        await api.post("/api/auth/verify-login-otp", {
          otp,
        });

        navigate("/dashboard", {
          replace: true,
        });
      } else {
        await api.post("/api/auth/verify-otp", {
          email,
          otp,
          challengeId,
        });

        navigate("/login", {
          replace: true,
          state: {
            message: "Email verified successfully. Please log in.",
          },
        });
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "OTP verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setError("");
    setMessage("");

    if (isLogin) {
      setMessage(
        "Return to login and try again after 60 seconds to request a new OTP."
      );
      return;
    }

    if (!email || !challengeId) {
      setError("Please complete registration first.");
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.post("/api/auth/resend-otp", {
        email,
        challengeId,
      });

      setOtp("");
      setMessage(data.message);
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Unable to resend OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Verify your identity."
      description="Secure your TradeX account with email verification."
    >
      <h2 className="auth-heading">Verify OTP</h2>

      <p className="auth-description">
        {isLogin
          ? "Enter the 6-digit login code sent to your email address."
          : "Enter the 6-digit verification code sent to your email address."}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-form-group">
          <label htmlFor="otp">Verification code</label>

          <input
            type="text"
            id="otp"
            className="auth-input w-100 text-center"
            placeholder="Enter 6-digit OTP"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            required
          />
        </div>

        <button
          type="submit"
          className="btn w-100 text-white fw-semibold py-3"
          style={{
            backgroundColor: "#08796d",
            borderRadius: "9px",
          }}
          disabled={loading || otp.length !== 6}
        >
          {loading ? "Please wait..." : "Verify and continue"}
        </button>

        {error && (
          <div className="alert alert-danger mt-3" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="alert alert-info mt-3" role="status">
            {message}
          </div>
        )}

        <p className="mt-3 small">
          Didn't receive the code?{" "}

          <button
            type="button"
            className="auth-link btn btn-link p-0 small text-decoration-none"
            onClick={handleResendOTP}
            disabled={loading}
          >
            Resend OTP
          </button>
        </p>

        <Link to="/login" className="auth-link">
          Back to login
        </Link>
      </form>
    </AuthLayout>
  );
}

export default VerifyOTP;
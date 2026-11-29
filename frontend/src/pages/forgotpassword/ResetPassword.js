import React, { useState, useEffect } from "react";
import {
  Link,
  useNavigate,
  useLocation,
  Navigate,
} from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import api from "../../services/api";

function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();

  const { email } = location.state || {};

  const [challengeId, setChallengeId] = useState(
    location.state?.challengeId || ""
  );

  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [message, setMessage] = useState(
    location.state?.message || ""
  );

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  // OTP resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  // Prevent direct access without recovery details
  if (!email || !challengeId) {
    return <Navigate to="/forgot-password" replace />;
  }

  // Reset password
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid 6-digit OTP.");
      return;
    }

    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must not exceed 72 bytes.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/api/auth/reset-password", {
        email,
        otp,
        challengeId,
        newPassword: password,
      });

      navigate("/login", {
        replace: true,
        state: {
          message:
            "Password reset successfully. Please log in.",
        },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Password reset failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Resend recovery OTP
  const handleResendOTP = async () => {
    if (cooldown > 0 || loading) return;

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const { data } = await api.post(
        "/api/auth/forgot-password",
        { email }
      );

      setChallengeId(data.challengeId);
      setOtp("");
      setMessage(data.message);
      setCooldown(60);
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
      title="Secure your account."
      description="Create a new password to regain access to your TradeX account."
    >
      <h2 className="auth-heading">Reset your password</h2>

      <p className="auth-description">
        Enter the OTP sent to {email} and create
        a new password.
      </p>

      <form onSubmit={handleSubmit}>
        {/* OTP */}
        <div className="auth-form-group">
          <label htmlFor="otp">Verification code</label>

          <input
            type="text"
            id="otp"
            className="form-control auth-input text-center"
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

        {/* New Password */}
        <div className="auth-form-group">
          <label htmlFor="password">New password</label>

          <div className="password-wrapper">
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              className="form-control auth-input password-input"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? "Hide passwords" : "Show passwords"
              }
            >
              <i
                className={
                  showPassword
                    ? "fa-regular fa-eye-slash"
                    : "fa-regular fa-eye"
                }
                aria-hidden="true"
              />
            </button>
          </div>

          <small className="signup-password-hint">
            Use at least 8 characters.
          </small>
        </div>

        {/* Confirm Password */}
        <div className="auth-form-group">
          <label htmlFor="confirmPassword">
            Confirm password
          </label>

          <input
            type={showPassword ? "text" : "password"}
            id="confirmPassword"
            className="form-control auth-input"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) =>
              setConfirmPassword(e.target.value)
            }
            autoComplete="new-password"
            required
          />
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={loading || otp.length !== 6}
        >
          {loading ? "Please wait..." : "Reset password"}
        </button>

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
            disabled={loading || cooldown > 0}
          >
            {cooldown > 0
              ? `Resend OTP in ${cooldown}s`
              : "Resend OTP"}
          </button>
        </p>

        <div className="mt-3">
          <Link to="/login" className="auth-link">
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default ResetPassword;
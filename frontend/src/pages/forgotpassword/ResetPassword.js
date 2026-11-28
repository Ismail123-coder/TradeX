import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setMessage(
      "Password reset will be connected during backend development."
    );
  };

  return (
    <AuthLayout
      title="Secure your account."
      description="Create a new password to regain access to your TradeX account."
    >
      <h2 className="auth-heading">Reset your password</h2>

      <p className="auth-description">
        Enter and confirm your new password.
      </p>

      <form onSubmit={handleSubmit}>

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
              minLength={12}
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
              ></i>
            </button>
          </div>

          <small className="signup-password-hint">
            Use at least 12 characters.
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
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="auth-submit-btn">
          Reset password
        </button>

        {message && (
          <div className="alert alert-info mt-3" role="status">
            {message}
          </div>
        )}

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
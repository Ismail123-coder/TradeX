import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import api from "../../services/api";

function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.post(
        "/api/auth/forgot-password",
        {
          email: normalizedEmail,
        }
      );

      navigate("/reset-password", {
        state: {
          email: normalizedEmail,
          challengeId: data.challengeId,
          message: data.message,
        },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to request OTP. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Get back to your account securely."
      description="Recover access to your TradeX account using email verification."
    >
      <h2 className="auth-heading">Forgot password?</h2>

      <p className="auth-description">
        Enter your registered email address to receive
        a password reset OTP.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-form-group">
          <label htmlFor="email">Email address</label>

          <input
            type="email"
            id="email"
            className="form-control auth-input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            autoComplete="email"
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
          disabled={loading}
        >
          {loading ? "Sending OTP..." : "Send OTP"}
        </button>

        <div className="mt-3">
          <Link to="/login" className="auth-link">
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default ForgotPassword;
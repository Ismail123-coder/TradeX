import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import api from "../../services/api";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(
    location.state?.message || ""
  );

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      await api.post("/api/auth/login", {
        email: normalizedEmail,
        password,
      });

      navigate("/verify-otp", {
        state: {
          email: normalizedEmail,
          purpose: "login",
        },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back."
      description="Sign in securely to access your markets, watchlists and paper portfolio."
    >
      <h2 className="auth-heading">Sign in to TradeX</h2>

      <p className="auth-description">
        Enter your credentials to continue.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-form-group">
          <label htmlFor="email">Email address</label>

          <input
            type="email"
            id="email"
            className="auth-input w-100"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="auth-form-group">
          <label htmlFor="password">Password</label>

          <div className="position-relative">
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              className="auth-input w-100 pe-5"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button
              type="button"
              className="btn position-absolute top-50 end-0 translate-middle-y text-secondary me-2"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
            >
              <i
                className={`fa-regular ${
                  showPassword ? "fa-eye-slash" : "fa-eye"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="mb-3">
          <Link to="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          className="btn w-100 text-white fw-semibold py-3"
          style={{
            backgroundColor: "#08796d",
            borderRadius: "9px",
          }}
          disabled={loading}
        >
          {loading ? "Signing in..." : "Continue securely"}
        </button>

        {error && (
          <div className="alert alert-danger mt-3" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="alert alert-success mt-3" role="status">
            {message}
          </div>
        )}

        <p className="auth-description small mt-3">
          After your credentials are verified, complete email
          OTP verification.
        </p>

        <p className="small mt-3">
          New to TradeX?{" "}
          <Link to="/signup" className="auth-link">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default Login;
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

function Signup() {
  const [inputValue, setInputValue] = useState({
    fullname: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [agreeTerms, setAgreeTerms] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const {
    fullname,
    email,

    password,
    confirmPassword,
  } = inputValue;

  // Handle input changes
  const handleOnChange = (e) => {
    const { name, value } = e.target;

    setInputValue((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
    setMessage("");
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    const { fullname, email, password, confirmPassword } =
      inputValue;

    if (!fullname.trim() || !email.trim() || !password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!agreeTerms) {
      setError("Please accept the terms and conditions.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    setLoading(true);

    try {
      const { data } = await api.post("/api/auth/signup", {
        username: fullname.trim(),
        email: normalizedEmail,
        password,
      });

      navigate("/verify-otp", {
        state: {
          email: normalizedEmail,
          challengeId: data.challengeId,
          purpose: "signup",
        },
      });

    } catch (error) {
      const data = error.response?.data;

      if (data?.challengeId && data?.verificationRequired) {
        navigate("/verify-otp", {
          state: {
            email: normalizedEmail,
            challengeId: data.challengeId,
            purpose: "signup",
            notice: data.message,
          },
        });
        return;
      }

      setError(
        data?.message || "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page signup-page">
      <div className="row g-0 min-vh-100">

        {/* Left Branding Panel */}
        <div className="col-lg-5 auth-brand-panel">

          <Link to="/" className="auth-logo">
            ◆ TradeX
          </Link>

          <h1 className="auth-brand-heading">
            Start with a secure foundation.
          </h1>

          <p className="auth-brand-description">
            Create your account to explore markets,
            build watchlists and track your demo portfolio.
          </p>

        </div>

        {/* Right Signup Panel */}
        <div className="col-lg-7 auth-form-panel">
          <div className="auth-form-container">

            <h2 className="auth-heading">
              Create your TradeX account
            </h2>

            <p className="auth-description">
              A few details to get started.
            </p>

            <form onSubmit={handleSubmit}>

              {/* Full Name */}
              <div className="auth-form-group">
                <label htmlFor="fullname">Full name</label>

                <input
                  type="text"
                  id="fullname"
                  name="fullname"
                  className="form-control auth-input"
                  placeholder="Enter your full name"
                  value={fullname}
                  onChange={handleOnChange}
                  autoComplete="name"
                  required
                />
              </div>

              {/* Email Address */}
              <div className="auth-form-group">
                <label htmlFor="email">Email address</label>

                <input
                  type="email"
                  id="email"
                  name="email"
                  className="form-control auth-input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={handleOnChange}
                  autoComplete="email"
                  required
                />
              </div>

              {/* Phone Number */}
              {/* <div className="auth-form-group">
                <label htmlFor="phone">
                  Phone number (optional)
                </label>

                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  className="form-control auth-input"
                  placeholder="+91 00000 00000"
                  value={phone}
                  onChange={handleOnChange}
                  autoComplete="tel"
                />
              </div> */}

              {/* Password */}
              <div className="auth-form-group">
                <label htmlFor="password">Password</label>

                <div className="password-wrapper">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    name="password"
                    className="form-control auth-input password-input"
                    placeholder="Create a strong password"
                    value={password}
                    onChange={handleOnChange}
                    autoComplete="new-password"
                    minLength={12}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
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

                <div className="password-wrapper">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    id="confirmPassword"
                    name="confirmPassword"
                    className="form-control auth-input password-input"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={handleOnChange}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                  >
                    <i
                      className={
                        showConfirmPassword
                          ? "fa-regular fa-eye-slash"
                          : "fa-regular fa-eye"
                      }
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </div>

              {/* Terms and Privacy Policy */}
              <div className="form-check signup-terms">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="agreeTerms"
                  checked={agreeTerms}
                  onChange={(e) => {
                    setAgreeTerms(e.target.checked);
                    setError("");
                    setMessage("");
                  }}
                  required
                />

                <label
                  className="form-check-label"
                  htmlFor="agreeTerms"
                >
                  I agree to the Terms and Privacy Policy.
                </label>
              </div>

              {/* Error Message */}
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="auth-submit-btn"
                disabled={loading}
              >
                {loading ? "Creating account..." : "Create account"}
              </button>

              {/* Temporary Message */}
              {message && (
                <div className="alert alert-info mt-3" role="status">
                  {message}
                </div>
              )}

              {/* Login Link */}
              <p className="auth-switch mt-3">
                Already have an account?{" "}
                <Link to="/login" className="auth-link">
                  Log in
                </Link>
              </p>

              <p className="auth-security-note">
                Verification will be required before account access.
              </p>

            </form>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Signup;
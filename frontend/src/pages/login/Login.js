import React, { useState } from "react";
import { Link } from "react-router-dom";

function Login() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState("");

    const handleSubmit = (e) => {
        e.preventDefault();

        setMessage(
            "Login UI is ready. Authentication will be connected during backend development."
        );
    };

    return (
        <div className="auth-page">

            <div className="row g-0 min-vh-100">

                {/* Left Branding Panel */}
                <div className="col-lg-5 auth-brand-panel">

                    <Link to="/" className="auth-logo">
                        ◆ TradeX
                    </Link>

                    <h1 className="auth-brand-heading">
                        Welcome back.
                    </h1>

                    <p className="auth-brand-description">
                        Sign in securely to access your markets,
                        watchlists and paper portfolio.
                    </p>

                    <p className="auth-brand-note">
                        2FA protected · Demo trading mode
                    </p>

                </div>

                {/* Right Login Panel */}
                <div className="col-lg-7 auth-form-panel">

                    <div className="auth-form-container">

                        <h2 className="auth-heading">
                            Sign in to TradeX
                        </h2>

                        <p className="auth-description">
                            Enter your credentials to continue.
                        </p>

                        <form onSubmit={handleSubmit}>

                            {/* Email Field */}
                            <div className="auth-form-group">

                                <label htmlFor="email">
                                    Email address
                                </label>

                                <input
                                    type="email"
                                    id="email"
                                    className="form-control auth-input"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    autoComplete="email"
                                    required
                                />

                            </div>

                            {/* Password Field */}
                            <div className="auth-form-group">

                                <label htmlFor="password">
                                    Password
                                </label>

                                <div className="password-wrapper">

                                    <input
                                        type={showPassword ? "text" : "password"}
                                        id="password"
                                        className="form-control auth-input password-input"
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        autoComplete="current-password"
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

                            </div>

                            {/* Forgot Password */}
                            <button
                                type="button"
                                className="auth-link auth-forgot"
                                onClick={() =>
                                    setMessage("Password recovery is coming soon.")
                                }
                            >
                                Forgot password?
                            </button>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                className="auth-submit-btn"
                            >
                                Continue securely
                            </button>

                            {message && (
                                <div
                                    className="alert alert-info mt-3"
                                    role="status"
                                >
                                    {message}
                                </div>
                            )}

                            <p className="auth-security-note">
                                After credentials are verified, complete
                                your configured second factor.
                            </p>

                            {/* Signup Link */}
                            <p className="auth-switch">
                                New to TradeX?{" "}
                                <Link to="/signup" className="auth-link">
                                    Create an account
                                </Link>
                            </p>

                        </form>

                    </div>

                </div>

            </div>

        </div>
    );
}

export default Login;
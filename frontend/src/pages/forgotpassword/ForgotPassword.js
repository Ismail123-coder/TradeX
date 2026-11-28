import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();

    setMessage(
      "Password recovery will be connected during backend development."
    );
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
              setMessage("");
            }}
            autoComplete="email"
            required
          />
        </div>

        <button type="submit" className="auth-submit-btn">
          Send OTP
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

export default ForgotPassword;
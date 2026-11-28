import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";

function VerifyOTP() {
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");

  const handleChange = (e) => {
    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
    setMessage("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    setMessage(
      "OTP verification will be connected during backend development."
    );
  };

  return (
    <AuthLayout
      title="Verify your identity."
      description="Secure your TradeX account with email verification."
    >
      <h2 className="auth-heading">Verify OTP</h2>

      <p className="auth-description">
        Enter the 6-digit verification code sent to your email address.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-form-group">
          <label htmlFor="otp">Verification code</label>

          <input
            type="text"
            id="otp"
            name="otp"
            className="form-control auth-input otp-input"
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={handleChange}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="[0-9]{6}"
            required
          />
        </div>

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={otp.length !== 6}
        >
          Verify and continue
        </button>

        {message && (
          <div className="alert alert-info mt-3" role="status">
            {message}
          </div>
        )}

        <p className="auth-switch mt-3">
          Didn't receive the code?{" "}

          <button
            type="button"
            className="auth-link"
            onClick={() =>
              setMessage("OTP delivery will be connected during backend development.")
            }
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
import React from "react";
import { Link } from "react-router-dom";

function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-page">
      <div className="row g-0 min-vh-100">

        <div className="col-lg-5 auth-brand-panel">
          <Link to="/" className="auth-logo">
            ◆ TradeX
          </Link>

          <h1 className="auth-brand-heading">{title}</h1>

          <p className="auth-brand-description">
            {description}
          </p>
        </div>

        <div className="col-lg-7 auth-form-panel">
          <div className="auth-form-container">
            {children}
          </div>
        </div>

      </div>
    </div>
  );
}

export default AuthLayout;
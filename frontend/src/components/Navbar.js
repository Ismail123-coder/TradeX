import React from "react";
import { Link } from "react-router-dom";

function Navbar() {
  return (
    <nav className="navbar navbar-expand-lg tradex-navbar">
      <div className="container-fluid">

        {/* Brand Logo */}
        <Link className="navbar-brand tradex-logo" to="/">
          <span className="brand-icon">◆</span> TradeX
        </Link>

        {/* Mobile Menu Button */}
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#tradexNavbar"
          aria-controls="tradexNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        {/* Navigation Links */}
        <div
          className="collapse navbar-collapse"
          id="tradexNavbar"
        >
          <ul className="navbar-nav ms-auto align-items-lg-center">

            <li className="nav-item">
              <a className="nav-link" href="#markets">
                Markets
              </a>
            </li>

            <li className="nav-item">
              <a className="nav-link" href="#ai-insights">
                AI insights
              </a>
            </li>

            <li className="nav-item">
              <a className="nav-link" href="#how-it-works">
                How it works
              </a>
            </li>

            <li className="nav-item">
              <a className="nav-link" href="#risk-disclosure">
                Risk disclosure
              </a>
            </li>

            <li className="nav-item">
              <Link className="tradex-login-btn" to="/login">
                Log in
              </Link>
            </li>

            <li className="nav-item">
              <Link
                className="tradex-start-btn"
                to="/signup"
              >
                Get started
              </Link>
            </li>

          </ul>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
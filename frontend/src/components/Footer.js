import React from "react";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="tradex-footer">
      <div className="container-fluid">
        <div className="row g-4">

          {/* Brand Section */}
          <div className="col-lg-6 col-md-12">

            <Link to="/" className="footer-logo">
              ◆ TradeX
            </Link>

            <p className="footer-description">
              Explore Indian markets, practice trading
              and make informed decisions with
              AI-assisted insights.
            </p>

            <p className="footer-demo-text">
              Virtual funds. No real-money trading.
            </p>

          </div>

          {/* Quick Links */}
          <div className="col-lg-3 col-md-6">

            <h5 className="footer-heading">
              Quick links
            </h5>

            <ul className="footer-links">

              <li>
                <Link to="/about">About TradeX</Link>
              </li>

              <li>
                <a href="#markets">Markets</a>
              </li>

              <li>
                <a href="#ai-insights">AI insights</a>
              </li>

              <li>
                <a href="#how-it-works">How it works</a>
              </li>

            </ul>

          </div>

          {/* Support and Legal */}
          <div className="col-lg-3 col-md-6">

            <h5 className="footer-heading">
              Support & Legal
            </h5>

            <ul className="footer-links">

              <li>
                <Link to="/support">Help Center</Link>
              </li>

              <li>
                <Link to="/faq">FAQs</Link>
              </li>

              <li>
                <Link to="/contact">Contact</Link>
              </li>

              <li>
                <Link to="/terms">
                  Terms & Conditions
                </Link>
              </li>

              <li>
                <Link to="/privacy">Privacy Policy</Link>
              </li>

              <li>
                <a href="#risk-disclosure">
                  Risk Disclosure
                </a>
              </li>

            </ul>

          </div>

        </div>

        <hr className="footer-divider" />

        {/* Copyright Section */}
        <div className="footer-bottom">

          <p>
            © {new Date().getFullYear()} TradeX.
            All rights reserved.
          </p>

          <p>Built for smarter trading practice.</p>

        </div>

      </div>
    </footer>
  );
}

export default Footer;
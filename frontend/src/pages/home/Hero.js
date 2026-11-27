import React from "react";
import { Link } from "react-router-dom";
import MarketPreview from "./MarketPreview";

function Hero() {
  return (
    <section className="tradex-hero">
      <div className="container-fluid">
        <div className="row align-items-center g-5">

          {/* Left Section */}
          <div className="col-lg-6">

            <div className="hero-content">

              <p className="hero-tagline">
                INDIAN MARKETS. CLEARER DECISIONS.
              </p>

              <h1 className="hero-heading">
                Explore markets with a smarter view.
              </h1>

              <p className="hero-description">
                Discover NSE/BSE stocks, track a portfolio,
                and explore AI-assisted stock market
                estimates in one secure workspace.
              </p>

              <div className="hero-actions">

                <Link
                  to="/signup"
                  className="hero-primary-btn"
                >
                  Explore TradeX
                </Link>

                <a
                  href="#how-it-works"
                  className="hero-secondary-btn"
                >
                  View how it works
                </a>

              </div>

              <p className="hero-disclaimer">
                Paper trading demo · ₹10,00,000 in virtual
                funds · No real-money trading.
              </p>

            </div>

          </div>

          {/* Right Section */}
          <div className="col-lg-6">
            <MarketPreview />
          </div>

        </div>
      </div>
    </section>
  );
}

export default Hero;
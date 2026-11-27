import React from "react";

function MarketPreview() {
  return (
    <div className="market-preview" id="markets">

      <p className="market-label">MARKET SNAPSHOT</p>

      <h6 className="market-name">NIFTY 50</h6>

      <h2 className="market-price">24,854.05</h2>

      <p className="market-change">+0.62% today</p>

      <div className="market-chart">

        <p>Market chart preview · sample data</p>

        <svg
          viewBox="0 0 240 65"
          width="100%"
          height="90"
          role="img"
          aria-label="Illustrative stock market chart"
        >
          <path
            d="M0 55 L20 48 L35 52 L55 30 L70 39 
               L90 20 L110 34 L125 23 L140 40 L165 17
               L180 22 L200 9 L220 19 L240 3
               L240 65 L0 65 Z"
            fill="#059482"
            fillOpacity="0.09"
          />

          <path
            d="M0 55 L20 48 L35 52 L55 30 L70 39
               L90 20 L110 34 L125 23 L140 40 L165 17
               L180 22 L200 9 L220 19 L240 3"
            fill="none"
            stroke="#059482"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>

      </div>

      <p className="market-disclaimer">
        Illustrative market data. Not live prices.
      </p>

    </div>
  );
}

export default MarketPreview;
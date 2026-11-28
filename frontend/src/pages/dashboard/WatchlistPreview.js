import React from "react";

const watchlistData = [
  { symbol: "RELIANCE", price: 1462.20, change: 1.24 },
  { symbol: "TCS", price: 3248.50, change: -0.38 },
  { symbol: "INFY", price: 1518.70, change: 0.82 },
  { symbol: "HDFCBANK", price: 1002.30, change: 0.45 },
];

function WatchlistPreview() {
  return (
    <section className="dashboard-card watchlist-preview">
      <h3 className="dashboard-card-heading">
        My watchlist
      </h3>

      <p className="dashboard-card-subtitle">
        Sample watchlist · Not live
      </p>

      {watchlistData.map(({ symbol, price, change }) => (
        <div className="market-index-row" key={symbol}>
          <span className="index-name">{symbol}</span>

          <span className="index-price">
            {price.toLocaleString("en-IN", {
              style: "currency",
              currency: "INR",
            })}
          </span>

          <span className={change >= 0 ? "positive" : "negative"}>
            {change > 0 ? "+" : ""}
            {change.toFixed(2)}%
          </span>
        </div>
      ))}
    </section>
  );
}

export default WatchlistPreview;
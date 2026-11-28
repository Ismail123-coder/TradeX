import React from "react";
import { Link } from "react-router-dom";
import stocks from "../market/stockData";

function WatchlistPreview({ watchlist }) {
  const savedStocks = stocks.filter((stock) =>
    watchlist.includes(stock.symbol)
  );

  return (
    <section className="dashboard-card watchlist-preview">
      <div className="d-flex justify-content-between align-items-center">
        <h3 className="dashboard-card-heading">
          My watchlist
        </h3>

        <Link to="/watchlist" className="auth-link">
          View all
        </Link>
      </div>

      <p className="dashboard-card-subtitle">
        Sample watchlist · Not live
      </p>

      {savedStocks.slice(0, 4).map(({ symbol, price, change }) => (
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

      {savedStocks.length === 0 && (
        <p className="dashboard-card-subtitle">
          Your watchlist is empty.
        </p>
      )}
    </section>
  );
}

export default WatchlistPreview;
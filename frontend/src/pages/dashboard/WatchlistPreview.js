import React from "react";
import { Link } from "react-router-dom";
import {
  formatMarketTime,
} from "../../hooks/useMarketData";

function WatchlistPreview({ watchlist, stocks, loading }) {

  const savedStocks = watchlist.slice(0, 4).map((symbol) => {
    const stock = stocks.find(
      (item) => item.symbol === symbol
    );

    return stock || {
      symbol,
      price: null,
      changePercent: null,
      lastUpdated: null,
    };
  });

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
        Yahoo Finance · NSE · May be delayed
      </p>

      {savedStocks.length === 0 ? (
        <p className="dashboard-card-subtitle">
          Your watchlist is empty.
        </p>
      ) : loading ? (
        <p className="dashboard-card-subtitle">
          <span
            className="spinner-border spinner-border-sm me-2"
            role="status"
            aria-label="Loading"
          />
          Loading stock prices...
        </p>
      ) : (
        savedStocks.map(
          ({
            symbol,
            price,
            changePercent,
            lastUpdated,
          }) => (
            <div className="market-index-row" key={symbol}>

              <span className="index-name">
                {symbol}

                <small className="d-block text-muted fw-normal">
                  {Number.isFinite(price)
                    ? formatMarketTime(lastUpdated)
                    : "Quote unavailable"}
                </small>
              </span>

              <span className="index-price">
                {Number.isFinite(price)
                  ? price.toLocaleString("en-IN", {
                      style: "currency",
                      currency: "INR",
                    })
                  : "—"}
              </span>

              <span
                className={
                  Number.isFinite(changePercent)
                    ? changePercent >= 0
                      ? "positive"
                      : "negative"
                    : "text-muted"
                }
              >
                {Number.isFinite(changePercent)
                  ? `${changePercent > 0 ? "+" : ""}${changePercent.toFixed(2)}%`
                  : "—"}
              </span>

            </div>
          )
        )
      )}

    </section>
  );
}

export default WatchlistPreview;
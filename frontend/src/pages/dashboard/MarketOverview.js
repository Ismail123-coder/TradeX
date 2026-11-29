import React from "react";
import {
  formatMarketTime,
  formatMarketState,
} from "../../hooks/useMarketData";

function MarketOverview({ indices, loading }) {
  return (
    <section className="dashboard-card">

      <h3 className="dashboard-card-heading">
        Market overview
      </h3>

      <p className="dashboard-card-subtitle">
        Yahoo Finance · NSE / BSE · May be delayed
      </p>

      {loading ? (
        <p className="dashboard-card-subtitle">
          <span
            className="spinner-border spinner-border-sm me-2"
            role="status"
            aria-label="Loading"
          />
          Loading market indices...
        </p>
      ) : indices.length === 0 ? (
        <p className="dashboard-card-subtitle">
          Market indices are currently unavailable.
        </p>
      ) : (
        indices.map(
          ({
            symbol,
            name,
            price,
            changePercent,
            marketState,
            lastUpdated,
          }) => (
            <div className="market-index-row" key={symbol}>

              <span className="index-name">
                {name}

                <small className="d-block text-muted fw-normal">
                  {formatMarketState(marketState)}
                </small>

                <small className="d-block text-muted fw-normal">
                  {formatMarketTime(lastUpdated)}
                </small>
              </span>

              <span className="index-price">
                {Number.isFinite(price)
                  ? price.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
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

export default MarketOverview;
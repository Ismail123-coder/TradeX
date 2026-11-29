import React from "react";
import { Link, useParams } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";
import AIPredictionPreview from "../dashboard/AIPredictionPreview";
import StockChart from "./StockChart";

import useMarketData, {
  formatMarketTime,
  formatMarketState,
} from "../../hooks/useMarketData";

const formatCurrency = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

const formatVolume = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN")
    : "—";

function StockDetails({ watchlist, onToggleWatchlist }) {
  const { symbol } = useParams();

  const {
    stocks,
    source,
    fetchedAt,
    loading,
    error,
  } = useMarketData();

  const quote = stocks.find(
    (item) => item.symbol === symbol.toUpperCase()
  );

  // Loading state
  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-5">
          <div
            className="spinner-border text-success"
            role="status"
          >
            <span className="visually-hidden">
              Loading...
            </span>
          </div>

          <p className="dashboard-card-subtitle mt-3">
            Fetching stock details...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  // Stock not found or provider unavailable
  if (!quote) {
    return (
      <DashboardLayout>
        <h2 className="dashboard-heading">
          {error ? "Market data unavailable" : "Stock not found"}
        </h2>

        <p className="dashboard-subtitle">
          {error ||
            "This stock is not currently supported by TradeX."}
        </p>

        <Link to="/market" className="auth-link">
          Back to markets
        </Link>
      </DashboardLayout>
    );
  }

  // Map backend fields to existing component format
  const stock = {
    ...quote,
    company: quote.name,
    change: quote.changePercent,
    volume: Number.isFinite(quote.volume)
      ? quote.volume / 100000
      : null,
  };

  const isSaved = watchlist.includes(stock.symbol);

  const hasPrice = Number.isFinite(stock.price);

  const hasChange = Number.isFinite(stock.change);

  const stockStats = [
    {
      label: "Open",
      value: formatCurrency(stock.open),
    },
    {
      label: "Previous close",
      value: formatCurrency(stock.previousClose),
    },
    {
      label: "Day high",
      value: formatCurrency(stock.high),
    },
    {
      label: "Day low",
      value: formatCurrency(stock.low),
    },
    {
      label: "Trading volume",
      value: formatVolume(quote.volume),
    },
    {
      label: "Market status",
      value: formatMarketState(stock.marketState),
    },
  ];

  return (
    <DashboardLayout>

      {/* Breadcrumb */}

      <p className="dashboard-card-subtitle">
        <Link to="/market" className="auth-link">
          Markets
        </Link>

        {" / Stock details"}
      </p>

      {/* Market Data Error */}

      {error && (
        <div className="alert alert-warning" role="alert">
          <i
            className="fa-solid fa-triangle-exclamation me-2"
            aria-hidden="true"
          />

          {error}

          {fetchedAt && (
            <span className="d-block small mt-1">
              Showing previously fetched market data.
            </span>
          )}
        </div>
      )}

      {/* Stock Header */}

      <div className="stock-details-header">
        <div>
          <h2 className="dashboard-heading">
            {stock.symbol}
          </h2>

          <p className="dashboard-subtitle mb-2">
            {stock.company} · {stock.exchange}
          </p>

          <div className="d-flex align-items-center gap-3 flex-wrap">

            <h3 className="stock-details-price">
              {formatCurrency(stock.price)}
            </h3>

            <span
              className={
                hasChange
                  ? stock.change >= 0
                    ? "positive"
                    : "negative"
                  : "text-muted"
              }
            >
              {hasChange
                ? `${stock.change > 0 ? "+" : ""}${stock.change.toFixed(2)}%`
                : "—"}
            </span>

          </div>

          <p className="dashboard-card-subtitle mb-1">
            {source} · May be delayed
          </p>

          <p className="dashboard-card-subtitle mb-1">
            {formatMarketState(stock.marketState)}
          </p>

          <p className="dashboard-card-subtitle mb-0">
            Last updated:{" "}
            {formatMarketTime(stock.lastUpdated)}
          </p>
        </div>

        {/* Action Buttons */}

        <div className="stock-actions">

          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() =>
              onToggleWatchlist(stock.symbol)
            }
            aria-pressed={isSaved}
          >
            <i
              className={`${
                isSaved
                  ? "fa-solid text-warning"
                  : "fa-regular"
              } fa-star me-2`}
              aria-hidden="true"
            />

            {isSaved ? "Saved" : "Watchlist"}
          </button>

          {hasPrice ? (
            <>
              <Link
                to={`/market/${stock.symbol}/order?side=BUY`}
                className="btn stock-buy-btn"
              >
                Buy
              </Link>

              <Link
                to={`/market/${stock.symbol}/order?side=SELL`}
                className="btn stock-sell-btn"
              >
                Sell
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn stock-buy-btn"
                disabled
              >
                Buy
              </button>

              <button
                type="button"
                className="btn stock-sell-btn"
                disabled
              >
                Sell
              </button>
            </>
          )}

        </div>
      </div>

      {/* Order Window Notice */}

      <p className="dashboard-card-subtitle mb-3">
        Buy and Sell open the demo order window.
        Order prices and execution are not connected yet.
      </p>

      {/* Stock Statistics */}

      <section className="dashboard-card mb-4">

        <h3 className="dashboard-card-heading">
          Stock overview
        </h3>

        <p className="dashboard-card-subtitle">
          Latest available trading session
        </p>

        <div className="row g-3">

          {stockStats.map(({ label, value }) => (
            <div
              className="col-lg-4 col-md-6 col-6"
              key={label}
            >
              <div className="border-bottom py-2">

                <p className="dashboard-card-subtitle mb-1">
                  {label}
                </p>

                <strong>{value}</strong>

              </div>
            </div>
          ))}

        </div>
      </section>

      {/* Chart and AI Prediction */}

      <div className="row g-3">

        <div className="col-xl-7">

          <div className="alert alert-warning py-2 small">
            <i
              className="fa-solid fa-circle-info me-2"
              aria-hidden="true"
            />

            Chart uses synthetic demonstration data.
            Historical market data integration is pending.
          </div>

          {hasPrice &&
          hasChange &&
          Number.isFinite(stock.volume) ? (
            <StockChart
              key={stock.symbol}
              stock={stock}
            />
          ) : (
            <section className="dashboard-card">
              <p className="dashboard-card-subtitle mb-0">
                Chart preview is unavailable.
              </p>
            </section>
          )}

        </div>

        <div className="col-xl-5">
          <AIPredictionPreview
            symbol={stock.symbol}
          />
        </div>

      </div>

      <p className="dashboard-card-subtitle mt-3">
        Last fetched: {formatMarketTime(fetchedAt)}
        {" · Automatic refresh every 60 seconds"}
      </p>

    </DashboardLayout>
  );
}

export default StockDetails;
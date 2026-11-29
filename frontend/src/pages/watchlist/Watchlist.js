import React from "react";
import { Link } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";
import StockTable from "../../components/StockTable";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

function Watchlist({ watchlist, onToggleWatchlist }) {

  const {
    stocks,
    source,
    fetchedAt,
    loading,
    error,
  } = useMarketData();

  // Find saved stocks from backend market data
  const savedStocks = watchlist
    .map((symbol) =>
      stocks.find((stock) => stock.symbol === symbol)
    )
    .filter(
      (stock) =>
        stock &&
        Number.isFinite(stock.price) &&
        Number.isFinite(stock.changePercent) &&
        Number.isFinite(stock.volume)
    )
    .map((stock) => ({
      symbol: stock.symbol,
      company: stock.name,
      price: stock.price,
      change: stock.changePercent,

      // Convert volume into lakhs
      volume: stock.volume / 100000,

      exchange: stock.exchange,
      lastUpdated: stock.lastUpdated,
      marketState: stock.marketState,
    }));

  // Preserve saved symbols with unavailable quotes
  const unavailableStocks = watchlist.filter(
    (symbol) =>
      !savedStocks.some(
        (stock) => stock.symbol === symbol
      )
  );

  const quoteTimes = savedStocks
    .filter((stock) => stock.lastUpdated)
    .map((stock) =>
      new Date(stock.lastUpdated).getTime()
    )
    .filter(Number.isFinite);

  const oldestQuoteTime =
    quoteTimes.length > 0
      ? new Date(Math.min(...quoteTimes))
      : null;

  return (
    <DashboardLayout>

      {/* Page Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">

        <h2 className="dashboard-heading mb-0">
          My watchlist
        </h2>

        <Link
          to="/market"
          className="btn btn-dark btn-sm"
        >
          Browse markets
        </Link>

      </div>

      <p className="dashboard-subtitle">
        Monitor your favourite stocks in one place.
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
              Showing previously fetched stock prices.
            </span>
          )}

          <span className="d-block small mt-1">
            The application will retry automatically.
          </span>

        </div>
      )}

      {/* Saved Stocks */}

      <section className="dashboard-card">

        <h3 className="dashboard-card-heading">
          Saved stocks ({watchlist.length})
        </h3>

        <p className="dashboard-card-subtitle">
          {source} · Market data may be delayed
        </p>

        {watchlist.length === 0 ? (

          <div className="text-center py-5">

            <i
              className="fa-regular fa-star fa-3x text-secondary mb-3"
              aria-hidden="true"
            />

            <h5>Your watchlist is empty</h5>

            <p className="dashboard-card-subtitle">
              Add your favourite stocks to monitor
              their market prices.
            </p>

            <Link
              to="/market"
              className="btn btn-dark btn-sm"
            >
              Explore markets
            </Link>

          </div>

        ) : loading ? (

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
              Fetching watchlist prices...
            </p>

          </div>

        ) : (

          <>
            {savedStocks.length > 0 ? (
              <StockTable
                stocks={savedStocks}
                watchlist={watchlist}
                onToggleWatchlist={onToggleWatchlist}
              />
            ) : (
              <p className="dashboard-card-subtitle">
                No complete stock quotes are
                currently available.
              </p>
            )}

            {/* Unavailable Quotes */}

            {unavailableStocks.map((symbol) => (
              <div
                className="d-flex justify-content-between align-items-center border-bottom py-3"
                key={symbol}
              >
                <div>
                  <strong>{symbol}</strong>

                  <p className="dashboard-card-subtitle mb-0">
                    Quote unavailable
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() =>
                    onToggleWatchlist(symbol)
                  }
                  aria-label={`Remove ${symbol} from watchlist`}
                >
                  Remove
                </button>
              </div>
            ))}

            <p className="dashboard-card-subtitle mt-3 mb-0">
              Available quotes: {savedStocks.length} of{" "}
              {watchlist.length} saved stocks
            </p>
          </>

        )}

      </section>

      {/* Market Data Information */}

      <div className="mt-3">

        <p className="dashboard-card-subtitle mb-1">
          {source} · May be delayed · Refresh every
          60 seconds
        </p>

        <p className="dashboard-card-subtitle mb-1">
          <i
            className="fa-regular fa-clock me-2"
            aria-hidden="true"
          />

          Last fetched: {formatMarketTime(fetchedAt)}
        </p>

        <p className="dashboard-card-subtitle mb-0">
          Oldest available quote:{" "}
          {formatMarketTime(oldestQuoteTime)}
        </p>

      </div>

    </DashboardLayout>
  );
}

export default Watchlist;
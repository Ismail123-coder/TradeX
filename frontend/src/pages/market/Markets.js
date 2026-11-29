import React, { useState } from "react";

import DashboardLayout from "../../components/DashboardLayout";
import StockTable from "../../components/StockTable";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

const filters = [
  "All stocks",
  "NSE",
  "BSE",
  "Top gainers",
  "Top losers",
  "Most active",
];

function Markets({ watchlist, onToggleWatchlist }) {
  const [search, setSearch] = useState("");

  const [activeFilter, setActiveFilter] =
    useState("All stocks");

  const {
    stocks: marketStocks,
    source,
    fetchedAt,
    loading,
    error,
  } = useMarketData();

  // Convert backend response into StockTable format
  const stocks = marketStocks
    .filter(
      (stock) =>
        Number.isFinite(stock.price) &&
        Number.isFinite(stock.changePercent) &&
        Number.isFinite(stock.volume)
    )
    .map((stock) => ({
      symbol: stock.symbol,

      company: stock.name,

      price: stock.price,

      change: stock.changePercent,

      // Convert raw volume into lakhs
      volume: stock.volume / 100000,

      exchange: stock.exchange,

      lastUpdated: stock.lastUpdated,

      marketState: stock.marketState,

      dataStatus: stock.dataStatus,
    }));

  const unavailableCount =
    marketStocks.length - stocks.length;

  const query = search.trim().toLowerCase();

  // Search stocks
  let filteredStocks = stocks.filter(
    (stock) =>
      stock.symbol.toLowerCase().includes(query) ||
      stock.company.toLowerCase().includes(query)
  );

  // Apply selected filter
  switch (activeFilter) {
    case "NSE":
    case "BSE":
      filteredStocks = filteredStocks.filter(
        (stock) => stock.exchange === activeFilter
      );
      break;

    case "Top gainers":
      filteredStocks = filteredStocks
        .filter((stock) => stock.change > 0)
        .sort((a, b) => b.change - a.change);
      break;

    case "Top losers":
      filteredStocks = filteredStocks
        .filter((stock) => stock.change < 0)
        .sort((a, b) => a.change - b.change);
      break;

    case "Most active":
      filteredStocks.sort(
        (a, b) => b.volume - a.volume
      );
      break;

    default:
      break;
  }

  // Determine the oldest available quote timestamp
  const quoteTimes = filteredStocks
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

      <h2 className="dashboard-heading">
        Stock discovery & watchlists
      </h2>

      <p className="dashboard-subtitle">
        Search by company name or ticker and
        explore market movements.
      </p>

      {/* Search Bar */}

      <div className="market-search">

        <i
          className="fa-solid fa-magnifying-glass"
          aria-hidden="true"
        />

        <input
          type="search"
          placeholder="Search company or symbol"
          aria-label="Search stocks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

      </div>

      {/* Market Filters */}

      <div className="market-filters">

        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            className={
              activeFilter === filter ? "active" : ""
            }
            aria-pressed={activeFilter === filter}
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
          </button>
        ))}

      </div>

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
              Showing previously fetched data.
            </span>
          )}

          <span className="d-block small mt-1">
            The application will retry automatically.
          </span>

        </div>
      )}

      {/* Market Discovery */}

      <section className="dashboard-card">

        <h3 className="dashboard-card-heading">
          Market discovery
        </h3>

        <p className="dashboard-card-subtitle">
          {source} · Market data may be delayed
        </p>

        {loading ? (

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
              Fetching stock market data...
            </p>

          </div>

        ) : activeFilter === "BSE" ? (

          <p className="dashboard-card-subtitle py-3">
            Individual BSE stock quotes are not
            supported yet.
          </p>

        ) : stocks.length === 0 ? (

          <p className="dashboard-card-subtitle py-3">
            Stock market data is currently unavailable.
          </p>

        ) : (

          <>
            <StockTable
              stocks={filteredStocks}
              watchlist={watchlist}
              onToggleWatchlist={onToggleWatchlist}
            />

            <p className="dashboard-card-subtitle mb-0">
              Showing {filteredStocks.length} of{" "}
              {stocks.length} available stocks
            </p>
          </>

        )}

        {unavailableCount > 0 && (
          <p className="dashboard-card-subtitle mt-2 mb-0">
            {unavailableCount} supported stock(s)
            have incomplete quote data.
          </p>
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
          Oldest available displayed quote:{" "}
          {formatMarketTime(oldestQuoteTime)}
        </p>

      </div>

    </DashboardLayout>
  );
}

export default Markets;
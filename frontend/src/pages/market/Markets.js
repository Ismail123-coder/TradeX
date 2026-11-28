import React, { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import StockTable from "../../components/StockTable";
import stocks from "./stockData";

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
  const [activeFilter, setActiveFilter] = useState("All stocks");

  const query = search.trim().toLowerCase();

  let filteredStocks = stocks.filter(
    (stock) =>
      stock.symbol.toLowerCase().includes(query) ||
      stock.company.toLowerCase().includes(query)
  );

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
      filteredStocks.sort((a, b) => b.volume - a.volume);
      break;

    default:
      break;
  }

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        Stock discovery & watchlists
      </h2>

      <p className="dashboard-subtitle">
        Search by company name or ticker and explore market movements.
      </p>

      <div className="market-search">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>

        <input
          type="search"
          placeholder="Search company or symbol"
          aria-label="Search stocks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="market-filters">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            className={activeFilter === filter ? "active" : ""}
            aria-pressed={activeFilter === filter}
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
          </button>
        ))}
      </div>

      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          Market discovery
        </h3>

        <StockTable
          stocks={filteredStocks}
          watchlist={watchlist}
          onToggleWatchlist={onToggleWatchlist}
        />

        <p className="dashboard-card-subtitle mb-0">
          Showing {filteredStocks.length} of {stocks.length} stocks
        </p>
      </section>

      <p className="dashboard-card-subtitle mt-3">
        Sample data · Not live · Updated: —
      </p>
    </DashboardLayout>
  );
}

export default Markets;
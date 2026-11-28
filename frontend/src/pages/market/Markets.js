import React, { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";

const stocks = [
  {
    symbol: "RELIANCE",
    company: "Reliance Industries",
    price: 1462.20,
    change: 1.24,
    volume: 18.4,
    exchange: "NSE",
  },
  {
    symbol: "TCS",
    company: "Tata Consultancy Services",
    price: 3248.50,
    change: -0.38,
    volume: 8.2,
    exchange: "NSE",
  },
  {
    symbol: "INFY",
    company: "Infosys",
    price: 1518.70,
    change: 0.82,
    volume: 12.1,
    exchange: "NSE",
  },
  {
    symbol: "HDFCBANK",
    company: "HDFC Bank",
    price: 1002.30,
    change: 0.45,
    volume: 10.4,
    exchange: "BSE",
  },
  {
    symbol: "ITC",
    company: "ITC Limited",
    price: 438.15,
    change: -0.12,
    volume: 15.2,
    exchange: "NSE",
  },
];

const filters = [
  "All stocks",
  "NSE",
  "BSE",
  "Top gainers",
  "Top losers",
  "Most active",
];

function Markets() {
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
        Search by company name or ticker and explore
        market movements.
      </p>

      {/* Stock Search */}
      <div className="market-search">
        <i
          className="fa-solid fa-magnifying-glass"
          aria-hidden="true"
        ></i>

        <input
          type="search"
          placeholder="Search company or symbol (e.g. RELIANCE)"
          aria-label="Search company or stock symbol"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Stock Filters */}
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

      {/* Stock Table */}
      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          Market discovery
        </h3>

        <div className="table-responsive">
          <table className="table align-middle market-table">
            <thead>
              <tr>
                <th scope="col">Symbol / Company</th>
                <th scope="col">Price</th>
                <th scope="col">Change</th>
                <th scope="col">Volume</th>
                <th scope="col">Exchange</th>
              </tr>
            </thead>

            <tbody>
              {filteredStocks.map((stock) => (
                <tr key={`${stock.exchange}-${stock.symbol}`}>
                  <td>
                    <strong>{stock.symbol}</strong>

                    <small className="stock-company">
                      {stock.company}
                    </small>
                  </td>

                  <td>
                    {stock.price.toLocaleString("en-IN", {
                      style: "currency",
                      currency: "INR",
                    })}
                  </td>

                  <td>
                    <span
                      className={
                        stock.change >= 0 ? "positive" : "negative"
                      }
                    >
                      {stock.change > 0 ? "+" : ""}
                      {stock.change.toFixed(2)}%
                    </span>
                  </td>

                  <td>{stock.volume.toFixed(1)}L</td>

                  <td>{stock.exchange}</td>
                </tr>
              ))}

              {filteredStocks.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-4">
                    No matching stocks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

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
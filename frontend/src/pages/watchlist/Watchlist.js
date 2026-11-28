import React from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import StockTable from "../../components/StockTable";
import stocks from "../market/stockData";

function Watchlist({ watchlist, onToggleWatchlist }) {
  const savedStocks = stocks.filter((stock) =>
    watchlist.includes(stock.symbol)
  );

  return (
    <DashboardLayout>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
        <h2 className="dashboard-heading mb-0">
          My watchlist
        </h2>

        <Link to="/market" className="btn btn-dark btn-sm">
          Browse markets
        </Link>
      </div>

      <p className="dashboard-subtitle">
        Monitor your favourite stocks in one place.
      </p>

      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          Saved stocks ({savedStocks.length})
        </h3>

        <StockTable
          stocks={savedStocks}
          watchlist={watchlist}
          onToggleWatchlist={onToggleWatchlist}
        />
      </section>

      <p className="dashboard-card-subtitle mt-3">
        Sample data · Not live · Updated: —
      </p>
    </DashboardLayout>
  );
}

export default Watchlist;
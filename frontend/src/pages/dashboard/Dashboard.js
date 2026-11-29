import React from "react";
import { useOutletContext } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

import PortfolioOverview from "./PortfolioOverview";
import MarketOverview from "./MarketOverview";
import WatchlistPreview from "./WatchlistPreview";
import RecentOrders from "./RecentOrders";
import AIPredictionPreview from "./AIPredictionPreview";

function Dashboard({ watchlist }) {
  const { user } = useOutletContext();

  const {
    stocks,
    indices,
    source,
    fetchedAt,
    loading,
    error,
  } = useMarketData();

  return (
    <DashboardLayout>

      <h2 className="dashboard-heading">
        Welcome, {user.username}
      </h2>

      <p className="dashboard-subtitle">
        Your market overview at a glance.
      </p>

      {/* Paper Trading Notice */}

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Paper trading is enabled. All balances and orders
        are simulated.
      </div>

      {/* Portfolio Overview */}

      <PortfolioOverview />

      {/* Market Data Status */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">

        <small className="text-muted">
          <i
            className="fa-solid fa-clock me-2"
            aria-hidden="true"
          />

          {loading
            ? "Fetching market data..."
            : fetchedAt
              ? `Last fetched: ${formatMarketTime(fetchedAt)}`
              : "Market data unavailable"}
        </small>

        <small className="text-muted">
          {source} · Refresh every 60 seconds · May be delayed
        </small>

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
              Showing previously fetched market data where available.
            </span>
          )}

          <span className="d-block small mt-1">
            Another request will be attempted automatically.
          </span>

        </div>
      )}

      {/* Market Overview and Watchlist */}

      <div className="row g-3 mb-4">

        <div className="col-xl-7">
          <MarketOverview
            indices={indices}
            loading={loading}
          />
        </div>

        <div className="col-xl-5">
          <WatchlistPreview
            watchlist={watchlist}
            stocks={stocks}
            loading={loading}
          />
        </div>

      </div>

      {/* Recent Orders and AI Predictions */}

      <div className="row g-3">

        <div className="col-xl-7">
          <RecentOrders />
        </div>

        <div className="col-xl-5">
          <AIPredictionPreview />
        </div>

      </div>

    </DashboardLayout>
  );
}

export default Dashboard;
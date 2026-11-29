import React from "react";
import { useOutletContext } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import PortfolioOverview from "./PortfolioOverview";
import MarketOverview from "./MarketOverview";
import WatchlistPreview from "./WatchlistPreview";
import RecentOrders from "./RecentOrders";
import AIPredictionPreview from "./AIPredictionPreview";

function Dashboard({ watchlist }) {
  const { user } = useOutletContext();

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        Welcome, {user.username}
      </h2>

      <p className="dashboard-subtitle">
        Your market overview at a glance.
      </p>

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        ></i>

        Paper trading is enabled. All balances and orders
        are simulated.
      </div>

      <PortfolioOverview />

      <div className="row g-3 mb-4">
        <div className="col-xl-7">
          <MarketOverview />
        </div>

        <div className="col-xl-5">
          <WatchlistPreview watchlist={watchlist} />
        </div>
      </div>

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
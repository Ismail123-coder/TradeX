import React from "react";
import Sidebar from "../../components/Sidebar";
import Topbar from "../../components/Topbar";
import PortfolioOverview from "./PortfolioOverview";

function Dashboard() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-workspace">
        <Topbar />

        <main className="dashboard-content">

          <h2 className="dashboard-heading">
            Welcome, Trader
          </h2>

          <p className="dashboard-subtitle">
            Your market overview at a glance.
          </p>

          <div className="paper-trading-banner">
            <i className="fa-solid fa-circle-info me-2" aria-hidden="true"></i>
            Paper trading is enabled. All balances and orders
            are simulated.
          </div>

          <PortfolioOverview />

        </main>
      </div>
    </div>
  );
}

export default Dashboard;
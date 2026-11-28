import React from "react";
import Sidebar from "../../components/Sidebar";
import Topbar from "../../components/Topbar";

function Dashboard() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-workspace">
        <Topbar />

        <main className="dashboard-content">
          <h2>Dashboard</h2>

          <p className="text-muted">
            Welcome to your TradeX trading workspace.
          </p>
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
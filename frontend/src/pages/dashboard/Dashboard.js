import React from "react";
import Sidebar from "../../components/Sidebar";

function Dashboard() {
  return (
    <div className="dashboard-layout">

      <Sidebar />

      <main className="dashboard-content">
        <h2>Dashboard</h2>

        <p className="text-muted">
          Welcome to your TradeX trading workspace.
        </p>
      </main>

    </div>
  );
}

export default Dashboard;
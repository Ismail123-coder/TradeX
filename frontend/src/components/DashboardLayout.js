import React from "react";

import { useOutletContext } from "react-router-dom";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function DashboardLayout({ children }) {
  const {
    watchlistBusy,
    watchlistError,
  } = useOutletContext() || {};

  return (
    <div className="dashboard-layout">

      <Sidebar />

      <div className="dashboard-workspace">

        <Topbar />

        <main className="dashboard-content">

          {/* Watchlist Loading State */}

          {watchlistBusy && (
            <div
              className="alert alert-info py-2 small"
              role="status"
            >

              <span
                className="spinner-border spinner-border-sm me-2"
                aria-hidden="true"
              />

              Updating your watchlist...

            </div>
          )}

          {/* Watchlist Error */}

          {watchlistError && (
            <div
              className="alert alert-danger py-2"
              role="alert"
            >

              <i
                className="fa-solid fa-circle-exclamation me-2"
                aria-hidden="true"
              />

              {watchlistError}

            </div>
          )}

          {children}

        </main>

      </div>

    </div>
  );
}

export default DashboardLayout;
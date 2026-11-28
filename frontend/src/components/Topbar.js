import React from "react";
import { Link } from "react-router-dom";

function Topbar() {
  return (
    <header className="dashboard-topbar">
      <div className="topbar-search">
        <i
          className="fa-solid fa-magnifying-glass"
          aria-hidden="true"
        />

        <input
          type="search"
          placeholder="Search stocks, e.g. RELIANCE"
          aria-label="Search stocks"
        />
      </div>

      <div className="topbar-right">
        <span className="exchange-label">NSE</span>

        <span className="market-status">
          Sample data
        </span>

        <Link
          to="/profile"
          className="topbar-profile text-decoration-none"
        >
          <i
            className="fa-regular fa-circle-user"
            aria-hidden="true"
          />

          <span>Demo User</span>

          <i
            className="fa-solid fa-angle-down"
            aria-hidden="true"
          />
        </Link>
      </div>
    </header>
  );
}

export default Topbar;
import React from "react";

function Topbar() {
  return (
    <header className="dashboard-topbar">

      {/* Stock Search */}
      <div className="topbar-search">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>

        <input
          type="search"
          placeholder="Search stocks, e.g. RELIANCE"
          aria-label="Search stocks"
        />
      </div>

      {/* Market Status and Profile */}
      <div className="topbar-right">

        <span className="exchange-label">NSE</span>

        <span className="market-status">
          Sample data
        </span>

        <div className="topbar-profile">
          <i className="fa-regular fa-circle-user" aria-hidden="true"></i>
          <span>Demo User</span>
        </div>

      </div>

    </header>
  );
}

export default Topbar;
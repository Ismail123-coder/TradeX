import React from "react";
import {
  Link,
  useOutletContext,
} from "react-router-dom";

function Topbar() {
  const { user } = useOutletContext();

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
        <span className="exchange-label">
          NSE
        </span>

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

          <span>{user.username}</span>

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
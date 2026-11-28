import React from "react";
import { NavLink } from "react-router-dom";

function PortfolioTabs() {
  return (
    <nav className="market-filters" aria-label="Portfolio navigation">
      <NavLink
        to="/holdings"
        end
        className="btn btn-outline-dark rounded-pill btn-sm px-3"
      >
        Holdings
      </NavLink>

      <NavLink
        to="/holdings/positions"
        className="btn btn-outline-dark rounded-pill btn-sm px-3"
      >
        Positions
      </NavLink>
    </nav>
  );
}

export default PortfolioTabs;
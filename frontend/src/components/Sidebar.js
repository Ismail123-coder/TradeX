import React from "react";
import { NavLink } from "react-router-dom";

const menuItems = [
  { name: "Dashboard", icon: "fa-table-cells-large", path: "/dashboard", ready: true },
  {
  name: "Markets",
  icon: "fa-chart-line",
  path: "/market",
  ready: true,
},
  {
  name: "Watchlist",
  icon: "fa-star",
  path: "/watchlist",
  ready: true,
},
  {
  name: "AI Predictions",
  icon: "fa-wand-magic-sparkles",
  path: "/predictions",
  ready: true,
},
 {
  name: "Orders",
  icon: "fa-right-left",
  path: "/orders",
  ready: true,
},
  {
  name: "Holdings & Positions",
  icon: "fa-briefcase",
  path: "/holdings",
  ready: true,
},
  {
  name: "Funds",
  icon: "fa-indian-rupee-sign",
  path: "/funds",
  ready: true,
},
  {
  name: "Transactions",
  icon: "fa-clock-rotate-left",
  path: "/transactions",
  ready: true,
},
];

function Sidebar() {
  return (
    <aside className="tradex-sidebar">

      <NavLink to="/dashboard" className="sidebar-logo">
        <span>◆</span> TradeX
      </NavLink>

      <p className="sidebar-label">WORKSPACE</p>

      <nav className="sidebar-menu" aria-label="Trading workspace">
        {menuItems.map(({ name, icon, path, ready }) => {
          const content = (
            <>
              <i className={`fa-solid ${icon}`} aria-hidden="true"></i>
              <span>{name}</span>
            </>
          );

          return ready ? (
            <NavLink key={path} to={path} className="sidebar-link">
              {content}
            </NavLink>
          ) : (
            <span
              key={path}
              className="sidebar-link sidebar-disabled"
              aria-disabled="true"
            >
              {content}
            </span>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <h6>PAPER TRADING</h6>
        <p>₹10,00,000 virtual starting funds</p>
      </div>

    </aside>
  );
}

export default Sidebar;
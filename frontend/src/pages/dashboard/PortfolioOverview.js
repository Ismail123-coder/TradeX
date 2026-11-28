import React from "react";
import fundsData, { availableBalance } from "../funds/fundsData";

const portfolioData = [
  {
    title: "PORTFOLIO VALUE",
    value: fundsData.initialBalance,
    description: "Initial simulated account equity",
    highlight: true,
  },
  {
    title: "AVAILABLE VIRTUAL FUNDS",
    value: availableBalance,
    description: "Available for paper trading",
  },
  {
    title: "DAY'S P&L",
    value: 0,
    description: "No trading activity",
  },
  {
    title: "INVESTED VALUE",
    value: fundsData.utilizedFunds,
    description: "Demo invested capital",
  },
];

function PortfolioOverview() {
  return (
    <div className="row g-3 mb-4">
      {portfolioData.map(({ title, value, description, highlight }) => (
        <div className="col-xl-3 col-md-6" key={title}>
          <div className="portfolio-card">

            <p className="portfolio-label">{title}</p>

            <h3 className={highlight ? "portfolio-highlight" : ""}>
              {value.toLocaleString("en-IN", {
                style: "currency",
                currency: "INR",
              })}
            </h3>

            <p className="portfolio-description">
              {description}
            </p>

          </div>
        </div>
      ))}
    </div>
  );
}

export default PortfolioOverview;
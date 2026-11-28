import React from "react";

const portfolioData = [
  {
    title: "PORTFOLIO VALUE",
    value: 1000000,
    description: "Total simulated account equity",
    highlight: true,
  },
  {
    title: "AVAILABLE VIRTUAL FUNDS",
    value: 1000000,
    description: "Starting virtual balance",
  },
  {
    title: "DAY'S P&L",
    value: 0,
    description: "No trading activity",
  },
  {
    title: "INVESTED VALUE",
    value: 0,
    description: "Across 0 holdings",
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
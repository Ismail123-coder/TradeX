import React from "react";
import { useOutletContext } from "react-router-dom";

const formatCurrency = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
};

function PortfolioOverview() {
  const { user } = useOutletContext();

  const virtualBalance = user.virtualBalance;

  const portfolioData = [
    {
      title: "PORTFOLIO VALUE",
      value: virtualBalance,
      description: "Cash-only estimate, excludes holdings",
      highlight: true,
    },
    {
      title: "AVAILABLE VIRTUAL FUNDS",
      value: virtualBalance,
      description: "Available for paper trading",
    },
    {
      title: "DAY'S P&L",
      value: null,
      description: "Trading engine not connected",
    },
    {
      title: "INVESTED VALUE",
      value: null,
      description: "Holdings integration pending",
    },
  ];

  return (
    <div className="row g-3 mb-4">
      {portfolioData.map(
        ({ title, value, description, highlight }) => (
          <div className="col-xl-3 col-md-6" key={title}>
            <div className="portfolio-card">
              <p className="portfolio-label">
                {title}
              </p>

              <h3
                className={
                  highlight ? "portfolio-highlight" : ""
                }
              >
                {formatCurrency(value)}
              </h3>

              <p className="portfolio-description">
                {description}
              </p>
            </div>
          </div>
        )
      )}
    </div>
  );
}

export default PortfolioOverview;
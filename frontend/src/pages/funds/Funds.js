import React from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import fundsData, { availableBalance } from "./fundsData";

const formatCurrency = (value) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

function Funds() {
  const { initialBalance, utilizedFunds, reservedFunds } =
    fundsData;

  const summary = [
    {
      title: "INITIAL VIRTUAL CAPITAL",
      value: initialBalance,
    },
    {
      title: "AVAILABLE VIRTUAL FUNDS",
      value: availableBalance,
      highlight: true,
    },
    {
      title: "UTILIZED FUNDS",
      value: utilizedFunds,
    },
    {
      title: "RESERVED FUNDS",
      value: reservedFunds,
    },
  ];

  const allocation = [
    {
      label: "Available funds",
      value: availableBalance,
      color: "#7a8b5f",
    },
    {
      label: "Utilized funds",
      value: utilizedFunds,
      color: "#394351",
    },
    {
      label: "Reserved funds",
      value: reservedFunds,
      color: "#d4ad85",
    },
  ].map((item) => ({
    ...item,
    percentage:
      initialBalance > 0
        ? (item.value / initialBalance) * 100
        : 0,
  }));

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">Funds</h2>

      <p className="dashboard-subtitle">
        Manage your virtual trading balance.
      </p>

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />
        Paper trading only. Virtual funds cannot be
        withdrawn as real money.
      </div>

      <div className="row g-3 mb-4">
        {summary.map(({ title, value, highlight }) => (
          <div className="col-xl-3 col-md-6" key={title}>
            <div className="portfolio-card">
              <p className="portfolio-label">{title}</p>

              <h3 className={highlight ? "portfolio-highlight" : ""}>
                {formatCurrency(value)}
              </h3>
            </div>
          </div>
        ))}
      </div>

      <section className="portfolio-card mb-4">
        <h3 className="dashboard-card-heading">
          Fund utilization
        </h3>

        <div
          className="progress my-4"
          aria-hidden="true"
        >
          {allocation.map(({ label, percentage, color }) => (
            <div
              key={label}
              className="progress-bar"
              style={{
                width: `${percentage}%`,
                backgroundColor: color,
              }}
            />
          ))}
        </div>

        {allocation.map(({ label, value, percentage, color }) => (
          <div
            className="d-flex justify-content-between
                       align-items-center flex-wrap gap-2 mb-3"
            key={label}
          >
            <span className="small">
              <i
                className="fa-solid fa-circle me-2"
                style={{ color }}
                aria-hidden="true"
              />
              {label}
            </span>

            <strong className="small">
              {formatCurrency(value)} · {percentage.toFixed(2)}%
            </strong>
          </div>
        ))}
      </section>

      <section className="portfolio-card">
        <h3 className="dashboard-card-heading">
          Virtual trading account
        </h3>

        <p className="dashboard-card-subtitle">
          Practice stock trading without depositing real money.
        </p>

        <Link to="/market" className="btn btn-dark">
          Explore markets
        </Link>
      </section>
    </DashboardLayout>
  );
}

export default Funds;
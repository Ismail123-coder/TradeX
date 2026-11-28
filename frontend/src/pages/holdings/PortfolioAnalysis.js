import React from "react";

function PortfolioAnalysis({
  holdings,
  totalInvested,
  totalCurrentValue,
}) {
  const totalPnl = totalCurrentValue - totalInvested;

  const totalReturn =
    totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

  const allocation = holdings
    .map((stock) => ({
      symbol: stock.symbol,
      weight:
        totalCurrentValue > 0
          ? (stock.currentValue / totalCurrentValue) * 100
          : 0,
    }))
    .sort((a, b) => b.weight - a.weight);

  return (
    <section className="portfolio-card mt-4">
      <h3 className="dashboard-card-heading">
        Portfolio analysis
      </h3>

      <p className="dashboard-card-subtitle">
        Performance and allocation · Sample holdings
      </p>

      <div className="row g-4">
        {/* Investment Performance */}
        <div className="col-lg-4">
          <p className="portfolio-label">
            OVERALL RETURN
          </p>

          <h3>
            <span className={totalReturn >= 0 ? "positive" : "negative"}>
              {totalReturn > 0 ? "+" : ""}
              {totalReturn.toFixed(2)}%
            </span>
          </h3>

          <p className="portfolio-description">
            Unrealized return on current holdings
          </p>

          <p className="portfolio-label mt-4">
            TOTAL HOLDINGS
          </p>

          <h3>{holdings.length} stocks</h3>
        </div>

        {/* Portfolio Allocation */}
        <div className="col-lg-8">
          <h3 className="dashboard-card-heading">
            Portfolio allocation
          </h3>

          {allocation.map(({ symbol, weight }) => (
            <div className="mb-3" key={symbol}>
              <div className="d-flex justify-content-between mb-2">
                <span className="small fw-semibold">
                  {symbol}
                </span>

                <span className="small">
                  {weight.toFixed(2)}%
                </span>
              </div>

              <div
                className="progress"
                role="progressbar"
                aria-label={`${symbol} portfolio allocation`}
                aria-valuenow={weight}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="progress-bar bg-dark"
                  style={{ width: `${weight}%` }}
                />
              </div>
            </div>
          ))}

          {allocation.length === 0 && (
            <p className="dashboard-card-subtitle">
              No investments available.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default PortfolioAnalysis;
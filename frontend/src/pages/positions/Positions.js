import React from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import PortfolioTabs from "../../components/PortfolioTabs";
import stocks from "../market/stockData";

const samplePositions = [
  { symbol: "RELIANCE", quantity: 10, entryPrice: 1450 },
  { symbol: "ITC", quantity: 10, entryPrice: 440 },
];

const formatCurrency = (value) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

const columns = [
  "Symbol",
  "Side",
  "Quantity",
  "Entry price",
  "LTP",
  "P&L",
  "Return %",
];

function Positions() {
  const positions = samplePositions.map((position) => {
    const stock = stocks.find(
      (item) => item.symbol === position.symbol
    );

    const entryValue = position.quantity * position.entryPrice;

    const pnl =
      (stock.price - position.entryPrice) * position.quantity;

    return {
      ...position,
      currentPrice: stock.price,
      entryValue,
      pnl,
      pnlPercent: (pnl / entryValue) * 100,
    };
  });

  const totalEntryValue = positions.reduce(
    (total, position) => total + position.entryValue,
    0
  );

  const totalPnl = positions.reduce(
    (total, position) => total + position.pnl,
    0
  );

  const summary = [
    {
      title: "OPEN POSITIONS",
      value: positions.length,
    },
    {
      title: "TOTAL ENTRY VALUE",
      value: formatCurrency(totalEntryValue),
    },
    {
      title: "UNREALIZED P&L",
      value: formatCurrency(totalPnl),
      color: totalPnl >= 0 ? "positive" : "negative",
    },
  ];

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">Positions</h2>

      <p className="dashboard-subtitle">
        Monitor your active simulated trades.
      </p>

      <PortfolioTabs />

      <div className="paper-trading-banner">
        Paper trading · All positions and returns are simulated.
      </div>

      {/* Position Summary */}
      <div className="row g-3 mb-4">
        {summary.map(({ title, value, color }) => (
          <div className="col-md-4" key={title}>
            <div className="portfolio-card">
              <p className="portfolio-label">{title}</p>

              <h3>
                <span className={color}>{value}</span>
              </h3>
            </div>
          </div>
        ))}
      </div>

      {/* Positions Table */}
      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          Open positions ({positions.length})
        </h3>

        <p className="dashboard-card-subtitle">
          Sample positions · Not live
        </p>

        <div className="table-responsive">
          <table className="table align-middle market-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th scope="col" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {positions.map((position) => {
                const color =
                  position.pnl >= 0 ? "positive" : "negative";

                return (
                  <tr key={position.symbol}>
                    <td>
                      <Link
                        to={`/market/${position.symbol}`}
                        className="fw-semibold text-dark"
                      >
                        {position.symbol}
                      </Link>
                    </td>

                    <td className="positive">BUY</td>

                    <td>{position.quantity}</td>

                    <td>
                      {formatCurrency(position.entryPrice)}
                    </td>

                    <td>
                      {formatCurrency(position.currentPrice)}
                    </td>

                    <td>
                      <span className={color}>
                        {formatCurrency(position.pnl)}
                      </span>
                    </td>

                    <td>
                      <span className={color}>
                        {position.pnlPercent.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                );
              })}

              {positions.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center py-4"
                  >
                    No open positions.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default Positions;
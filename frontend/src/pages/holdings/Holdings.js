import React from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import holdings from "./holdingsData";
import PortfolioTabs from "../../components/PortfolioTabs";
import PortfolioAnalysis from "./PortfolioAnalysis";

const formatCurrency = (value) =>
    value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
    });

const columns = [
    "Symbol",
    "Quantity",
    "Avg. price",
    "LTP",
    "Invested value",
    "Current value",
    "P&L",
    "Return %",
];

function Holdings() {
    const totalInvested = holdings.reduce(
        (total, stock) => total + stock.investedValue,
        0
    );

    const totalCurrentValue = holdings.reduce(
        (total, stock) => total + stock.currentValue,
        0
    );

    const totalPnl = totalCurrentValue - totalInvested;

    const summary = [
        {
            title: "CURRENT VALUE",
            value: formatCurrency(totalCurrentValue),
        },
        {
            title: "INVESTED VALUE",
            value: formatCurrency(totalInvested),
        },
        {
            title: "UNREALIZED P&L",
            value: formatCurrency(totalPnl),
            color: totalPnl >= 0 ? "positive" : "negative",
        },
        {
            title: "REALIZED P&L",
            value: "Unavailable",
        },
    ];

    return (
        <DashboardLayout>
            <h2 className="dashboard-heading">
                Portfolio holdings
            </h2>

            <p className="dashboard-subtitle">
                Monitor your simulated investments and returns.
            </p>
            <h2 className="dashboard-heading">
                Portfolio holdings
            </h2>

            <p className="dashboard-subtitle">
                Monitor your simulated investments and returns.
            </p>

            <PortfolioTabs />

            <div className="paper-trading-banner">
                Paper trading portfolio — all holdings and returns
                are simulated.
            </div>

            {/* Portfolio Summary */}
            <div className="row g-3 mb-4">
                {summary.map(({ title, value, color }) => (
                    <div className="col-xl-3 col-md-6" key={title}>
                        <div className="portfolio-card">
                            <p className="portfolio-label">{title}</p>

                            <h3>
                                <span className={color}>{value}</span>
                            </h3>
                        </div>
                    </div>
                ))}
            </div>

            {/* Holdings Table */}
            <section className="dashboard-card">
                <h3 className="dashboard-card-heading">
                    Your holdings ({holdings.length})
                </h3>

                <p className="dashboard-card-subtitle">
                    Sample holdings · Not live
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
                            {holdings.map((stock) => {
                                const color =
                                    stock.pnl >= 0 ? "positive" : "negative";

                                return (
                                    <tr key={stock.symbol}>
                                        <td>
                                            <Link
                                                to={`/market/${stock.symbol}`}
                                                className="fw-semibold text-dark"
                                            >
                                                {stock.symbol}
                                            </Link>
                                        </td>

                                        <td>{stock.quantity}</td>

                                        <td>{formatCurrency(stock.avgPrice)}</td>

                                        <td>{formatCurrency(stock.currentPrice)}</td>

                                        <td>{formatCurrency(stock.investedValue)}</td>

                                        <td>{formatCurrency(stock.currentValue)}</td>

                                        <td>
                                            <span className={color}>
                                                {formatCurrency(stock.pnl)}
                                            </span>
                                        </td>

                                        <td>
                                            <span className={color}>
                                                {stock.pnlPercent > 0 ? "+" : ""}
                                                {stock.pnlPercent.toFixed(2)}%
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}

                            {holdings.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={columns.length}
                                        className="text-center py-4"
                                    >
                                        No holdings available.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
            <PortfolioAnalysis
                holdings={holdings}
                totalInvested={totalInvested}
                totalCurrentValue={totalCurrentValue}
            />
        </DashboardLayout>
    );
}

export default Holdings;
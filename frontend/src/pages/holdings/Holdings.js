import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";
import PortfolioTabs from "../../components/PortfolioTabs";
import PortfolioAnalysis from "./PortfolioAnalysis";

import useMarketData, {
    formatMarketTime,
} from "../../hooks/useMarketData";

import api from "../../services/api";

const formatCurrency = (value) =>
    Number.isFinite(value)
        ? value.toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
        })
        : "—";

const formatPercent = (value) =>
    Number.isFinite(value)
        ? `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
        : "—";

const getPnlColor = (value) =>
    Number.isFinite(value)
        ? value >= 0
            ? "positive"
            : "negative"
        : "text-muted";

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
    const navigate = useNavigate();

    // Trading account states

    const [account, setAccount] = useState(null);
    const [accountLoading, setAccountLoading] = useState(true);
    const [accountError, setAccountError] = useState("");
    const [retry, setRetry] = useState(0);

    // Retrieve market prices

    const {
        stocks,
        source,
        fetchedAt,
        loading: marketLoading,
        error: marketError,
    } = useMarketData();

    // Retrieve actual holdings from MongoDB

    useEffect(() => {
        let active = true;

        const controller = new AbortController();

        const fetchAccount = async () => {
            setAccountLoading(true);
            setAccountError("");
            setAccount(null);

            try {
                const { data } = await api.get(
                    "/api/trading/account",
                    {
                        signal: controller.signal,
                        timeout: 15000,
                    }
                );

                if (!active) return;

                if (
                    !data.success ||
                    !Array.isArray(data.holdings)
                ) {
                    throw new Error("Invalid holdings response");
                }

                setAccount(data);

            } catch (error) {
                if (!active) return;

                if (error.response?.status === 401) {
                    navigate("/login", { replace: true });
                    return;
                }

                setAccountError(
                    error.response?.data?.message ||
                    "Unable to retrieve your holdings."
                );

            } finally {
                if (active) {
                    setAccountLoading(false);
                }
            }
        };

        fetchAccount();

        return () => {
            active = false;
            controller.abort();
        };

    }, [retry, navigate]);

    // Combine MongoDB holdings with market quotes

    const holdings = (account?.holdings || []).map(
        (holding) => {
            const quote = stocks.find(
                (stock) =>
                    stock.symbol === holding.symbol &&
                    stock.exchange === holding.exchange
            );

            const quantity = holding.quantity;

            const investedValue =
                holding.costBasisPaise / 100;

            const avgPrice =
                quantity > 0
                    ? investedValue / quantity
                    : null;

            const currentPricePaise =
                Number.isFinite(quote?.price) &&
                quote.price > 0 &&
                quote.currency === "INR"
                    ? Math.round(quote.price * 100)
                    : null;

            const currentValuePaise =
                currentPricePaise !== null
                    ? quantity * currentPricePaise
                    : null;

            const currentPrice =
                currentPricePaise !== null
                    ? currentPricePaise / 100
                    : null;

            const currentValue =
                Number.isSafeInteger(currentValuePaise)
                    ? currentValuePaise / 100
                    : null;

            const pnl =
                currentValue !== null
                    ? currentValue - investedValue
                    : null;

            const pnlPercent =
                pnl !== null && investedValue > 0
                    ? (pnl / investedValue) * 100
                    : null;

            return {
                symbol: holding.symbol,
                exchange: holding.exchange,
                quantity,
                avgPrice,
                currentPrice,
                investedValue,
                currentValue,
                pnl,
                pnlPercent,
                lastUpdated: quote?.lastUpdated || null,
            };
        }
    );

    // Calculate portfolio totals

    const totalInvested = account
        ? holdings.reduce(
            (total, stock) => total + stock.investedValue,
            0
        )
        : null;

    const hasCompleteQuotes =
        account !== null &&
        holdings.every(
            (stock) => Number.isFinite(stock.currentValue)
        );

    const totalCurrentValue = hasCompleteQuotes
        ? holdings.reduce(
            (total, stock) => total + stock.currentValue,
            0
        )
        : null;

    const totalPnl =
        totalCurrentValue !== null &&
        totalInvested !== null
            ? totalCurrentValue - totalInvested
            : null;

    const unavailableCount = holdings.filter(
        (stock) => stock.currentPrice === null
    ).length;

    // Portfolio summary cards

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
            color: getPnlColor(totalPnl),
        },
        {
            title: "REALIZED P&L",
            value: "Unavailable",
        },
    ];

    return (
        <DashboardLayout>

            {/* Page Header */}

            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

                <h2 className="dashboard-heading">
                    Portfolio holdings
                </h2>

                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={accountLoading}
                    onClick={() =>
                        setRetry((previous) => previous + 1)
                    }
                >
                    <i
                        className="fa-solid fa-rotate me-2"
                        aria-hidden="true"
                    />

                    Refresh holdings
                </button>

            </div>

            <p className="dashboard-subtitle">
                Monitor your simulated investments and returns.
            </p>

            <PortfolioTabs />

            <div className="paper-trading-banner">
                Paper trading portfolio — all holdings and returns
                are simulated.
            </div>

            {/* Account Error */}

            {accountError && (
                <div className="alert alert-danger" role="alert">

                    <p className="mb-2">{accountError}</p>

                    <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() =>
                            setRetry((previous) => previous + 1)
                        }
                    >
                        Try again
                    </button>

                </div>
            )}

            {/* Market Data Error */}

            {marketError && (
                <div className="alert alert-warning" role="alert">

                    {marketError}

                    <p className="small mb-0 mt-1">
                        Previously fetched prices are displayed
                        where available. Market data will retry
                        automatically.
                    </p>

                </div>
            )}

            {/* Missing Quote Notice */}

            {!marketLoading &&
                account &&
                unavailableCount > 0 && (
                    <div className="alert alert-warning">

                        Market prices are unavailable for{" "}
                        {unavailableCount} holding(s).

                        Portfolio value, overall P&L and allocation
                        cannot be calculated completely.

                    </div>
                )}

            {/* Portfolio Summary */}

            <div className="row g-3 mb-4">

                {summary.map(({ title, value, color }) => (
                    <div
                        className="col-xl-3 col-md-6"
                        key={title}
                    >
                        <div className="portfolio-card">

                            <p className="portfolio-label">
                                {title}
                            </p>

                            <h3>
                                <span className={color}>
                                    {value}
                                </span>
                            </h3>

                        </div>
                    </div>
                ))}

            </div>

            {/* Holdings Table */}

            <section className="dashboard-card">

                <h3 className="dashboard-card-heading">
                    Your holdings
                    {account ? ` (${holdings.length})` : ""}
                </h3>

                <p className="dashboard-card-subtitle">
                    Simulated holdings · {source} · Prices may be delayed
                </p>

                {accountLoading ? (

                    <div className="text-center py-5">

                        <div
                            className="spinner-border text-success"
                            role="status"
                        >
                            <span className="visually-hidden">
                                Loading...
                            </span>
                        </div>

                        <p className="dashboard-card-subtitle mt-3">
                            Loading your holdings...
                        </p>

                    </div>

                ) : accountError ? (

                    <p className="dashboard-card-subtitle py-3">
                        Holdings are currently unavailable.
                    </p>

                ) : (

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
                                        getPnlColor(stock.pnl);

                                    return (
                                        <tr
                                            key={`${stock.exchange}:${stock.symbol}`}
                                        >

                                            <td>
                                                <Link
                                                    to={`/market/${stock.symbol}`}
                                                    className="fw-semibold text-dark"
                                                >
                                                    {stock.symbol}
                                                </Link>

                                                <small className="d-block text-muted">
                                                    {stock.exchange}
                                                </small>
                                            </td>

                                            <td>
                                                {stock.quantity}
                                            </td>

                                            <td>
                                                {formatCurrency(stock.avgPrice)}
                                            </td>

                                            <td>
                                                {formatCurrency(stock.currentPrice)}
                                            </td>

                                            <td>
                                                {formatCurrency(stock.investedValue)}
                                            </td>

                                            <td>
                                                {formatCurrency(stock.currentValue)}
                                            </td>

                                            <td>
                                                <span className={color}>
                                                    {formatCurrency(stock.pnl)}
                                                </span>
                                            </td>

                                            <td>
                                                <span className={color}>
                                                    {formatPercent(stock.pnlPercent)}
                                                </span>
                                            </td>

                                        </tr>
                                    );
                                })}

                                {holdings.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={columns.length}
                                            className="text-center py-5"
                                        >

                                            <i
                                                className="fa-solid fa-briefcase fs-2 text-secondary mb-3"
                                                aria-hidden="true"
                                            />

                                            <h5>No holdings yet</h5>

                                            <p className="dashboard-card-subtitle">
                                                Purchase your first stock
                                                to start building your portfolio.
                                            </p>

                                            <Link
                                                to="/market"
                                                className="btn btn-dark btn-sm"
                                            >
                                                Explore markets
                                            </Link>

                                        </td>
                                    </tr>
                                )}

                            </tbody>
                        </table>

                    </div>

                )}

                <p className="dashboard-card-subtitle mt-3 mb-1">
                    Market data last fetched:{" "}
                    {formatMarketTime(fetchedAt)}
                </p>

                <p className="dashboard-card-subtitle mb-0">
                    {marketLoading
                        ? "Fetching market prices..."
                        : "Market prices refresh automatically every 60 seconds."}
                </p>

            </section>

            {/* Portfolio Analysis */}

            {account && !accountLoading && (
                <PortfolioAnalysis
                    holdings={holdings}
                    totalInvested={totalInvested}
                    totalCurrentValue={totalCurrentValue}
                />
            )}

        </DashboardLayout>
    );
}

export default Holdings;
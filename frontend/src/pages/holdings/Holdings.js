import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";
import PortfolioTabs from "../../components/PortfolioTabs";
import PortfolioAnalysis from "./PortfolioAnalysis";

import useMarketData, {
    formatMarketTime,
} from "../../hooks/useMarketData";

import api from "../../services/api";

const INITIAL_BALANCE_PAISE = 100000000;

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

    // Retrieve holdings and available virtual balance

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
                    !Number.isSafeInteger(data.virtualBalancePaise) ||
                    data.virtualBalancePaise < 0 ||
                    !Array.isArray(data.holdings) ||
                    !data.holdings.every(
                        (holding) =>
                            Number.isSafeInteger(holding.quantity) &&
                            holding.quantity > 0 &&
                            Number.isSafeInteger(holding.costBasisPaise) &&
                            holding.costBasisPaise >= 0
                    )
                ) {
                    throw new Error("Invalid trading account");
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

    // Combine MongoDB holdings with market prices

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
                investedValue / quantity;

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
                    ? (
                        currentValuePaise -
                        holding.costBasisPaise
                    ) / 100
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
                currentValuePaise:
                    currentValue !== null
                        ? currentValuePaise
                        : null,
                pnl,
                pnlPercent,
                lastUpdated: quote?.lastUpdated || null,
            };
        }
    );

    // Calculate total invested amount in paise

    const totalInvestedPaise = account
        ? account.holdings.reduce(
            (total, holding) =>
                total + holding.costBasisPaise,
            0
        )
        : null;

    const totalInvested =
        Number.isSafeInteger(totalInvestedPaise)
            ? totalInvestedPaise / 100
            : null;

    // Check whether all holdings have valid market prices

    const hasCompleteQuotes =
        account !== null &&
        holdings.every(
            (stock) =>
                Number.isSafeInteger(stock.currentValuePaise)
        );

    // Calculate current portfolio value

    const totalCurrentValuePaise = hasCompleteQuotes
        ? holdings.reduce(
            (total, stock) =>
                total + stock.currentValuePaise,
            0
        )
        : null;

    const totalCurrentValue =
        Number.isSafeInteger(totalCurrentValuePaise)
            ? totalCurrentValuePaise / 100
            : null;

    // Calculate total unrealized P&L

    const totalPnl =
        totalCurrentValue !== null &&
        totalInvested !== null
            ? (
                totalCurrentValuePaise -
                totalInvestedPaise
            ) / 100
            : null;

    // Calculate lifetime realized P&L

    const realizedPnlPaise =
        account &&
        Number.isSafeInteger(totalInvestedPaise)
            ? account.virtualBalancePaise +
              totalInvestedPaise -
              INITIAL_BALANCE_PAISE
            : null;

    const realizedPnl =
        Number.isSafeInteger(realizedPnlPaise)
            ? realizedPnlPaise / 100
            : null;

    // Calculate overall account P&L

    const overallPnl =
        realizedPnl !== null &&
        totalPnl !== null
            ? (
                realizedPnlPaise +
                totalCurrentValuePaise -
                totalInvestedPaise
            ) / 100
            : null;

    // Calculate overall account return

    const overallReturn =
        overallPnl !== null
            ? (
                overallPnl /
                (INITIAL_BALANCE_PAISE / 100)
            ) * 100
            : null;

    const unavailableCount = holdings.filter(
        (stock) =>
            !Number.isFinite(stock.currentValue)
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
            value: formatCurrency(realizedPnl),
            color: getPnlColor(realizedPnl),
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

                        Unrealized P&L and portfolio valuation
                        cannot be calculated completely.
                        Realized P&L is unaffected.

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

            {/* Overall Account Performance */}

            <section className="portfolio-card mb-4">

                <h3 className="dashboard-card-heading">
                    Overall account performance
                </h3>

                <p className="dashboard-card-subtitle">
                    Lifetime realized and current unrealized
                    profit and loss.
                </p>

                <div className="row g-3">

                    <div className="col-md-4">

                        <p className="portfolio-label">
                            TOTAL REALIZED P&L
                        </p>

                        <h3 className={getPnlColor(realizedPnl)}>
                            {formatCurrency(realizedPnl)}
                        </h3>

                    </div>

                    <div className="col-md-4">

                        <p className="portfolio-label">
                            OVERALL P&L
                        </p>

                        <h3 className={getPnlColor(overallPnl)}>
                            {formatCurrency(overallPnl)}
                        </h3>

                    </div>

                    <div className="col-md-4">

                        <p className="portfolio-label">
                            OVERALL ACCOUNT RETURN
                        </p>

                        <h3 className={getPnlColor(overallReturn)}>
                            {formatPercent(overallReturn)}
                        </h3>

                    </div>

                </div>

                <p className="dashboard-card-subtitle mt-3 mb-0">
                    Account return is measured against the
                    initial ₹10,00,000 virtual capital.
                </p>

            </section>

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

                                                <small className="d-block text-muted">
                                                    {formatMarketTime(stock.lastUpdated)}
                                                </small>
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

                                            <h5>No holdings available</h5>

                                            <p className="dashboard-card-subtitle">
                                                Purchase stocks to build
                                                your virtual portfolio.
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
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";
import PortfolioTabs from "../../components/PortfolioTabs";

import api from "../../services/api";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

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
  "Side",
  "Quantity",
  "Entry price",
  "LTP",
  "P&L",
  "Return %",
];

function Positions() {
  const navigate = useNavigate();

  // Trading account states

  const [account, setAccount] = useState(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [retry, setRetry] = useState(0);

  // Retrieve current market prices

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

    const fetchPositions = async () => {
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
          throw new Error("Invalid positions response");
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
            "Unable to retrieve your positions."
        );

      } finally {
        if (active) {
          setAccountLoading(false);
        }
      }
    };

    fetchPositions();

    return () => {
      active = false;
      controller.abort();
    };

  }, [retry, navigate]);

  // Combine actual holdings with market prices

  const positions = (account?.holdings || []).map(
    (holding) => {
      const quote = stocks.find(
        (stock) =>
          stock.symbol === holding.symbol &&
          stock.exchange === holding.exchange
      );

      const quantity = holding.quantity;

      // Remaining acquisition cost

      const entryValue =
        holding.costBasisPaise / 100;

      const entryPrice =
        quantity > 0
          ? entryValue / quantity
          : null;

      // Latest available market price

      const currentPricePaise =
        Number.isFinite(quote?.price) &&
        quote.price > 0 &&
        quote.currency === "INR"
          ? Math.round(quote.price * 100)
          : null;

      const currentPrice =
        currentPricePaise !== null
          ? currentPricePaise / 100
          : null;

      // Current position value

      const currentValuePaise =
        currentPricePaise !== null
          ? quantity * currentPricePaise
          : null;

      // Unrealized profit and loss

      const pnlPaise =
        Number.isSafeInteger(currentValuePaise)
          ? currentValuePaise - holding.costBasisPaise
          : null;

      const pnl =
        pnlPaise !== null
          ? pnlPaise / 100
          : null;

      // Percentage return

      const pnlPercent =
        pnl !== null && entryValue > 0
          ? (pnl / entryValue) * 100
          : null;

      return {
        symbol: holding.symbol,
        exchange: holding.exchange,
        side: "LONG",
        quantity,
        entryPrice,
        entryValue,
        currentPrice,
        pnl,
        pnlPercent,
        lastUpdated: quote?.lastUpdated || null,
      };
    }
  );

  // Calculate summary values

  const totalEntryValue = account
    ? positions.reduce(
        (total, position) =>
          total + position.entryValue,
        0
      )
    : null;

  const hasCompleteQuotes =
    account !== null &&
    positions.every(
      (position) => Number.isFinite(position.pnl)
    );

  const totalPnl = hasCompleteQuotes
    ? positions.reduce(
        (total, position) =>
          total + position.pnl,
        0
      )
    : null;

  const unavailableCount = positions.filter(
    (position) => !Number.isFinite(position.pnl)
  ).length;

  const summary = [
    {
      title: "OPEN POSITIONS",
      value: account ? positions.length : "—",
    },
    {
      title: "TOTAL ENTRY VALUE",
      value: formatCurrency(totalEntryValue),
    },
    {
      title: "UNREALIZED P&L",
      value: formatCurrency(totalPnl),
      color: getPnlColor(totalPnl),
    },
  ];

  return (
    <DashboardLayout>

      {/* Page Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h2 className="dashboard-heading">
          Positions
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

          Refresh positions
        </button>

      </div>

      <p className="dashboard-subtitle">
        Monitor your active simulated trading exposure.
      </p>

      <PortfolioTabs />

      <div className="paper-trading-banner">
        Paper trading · All positions and returns are simulated.
      </div>

      <p className="dashboard-card-subtitle">
        Currently displaying open long positions from
        your delivery holdings. Intraday trading and
        short selling are not supported yet.
      </p>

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

          <p className="small mt-1 mb-0">
            Previously fetched prices are displayed
            where available.
          </p>

        </div>
      )}

      {/* Missing Quotes */}

      {!marketLoading &&
        account &&
        unavailableCount > 0 && (
          <div className="alert alert-warning">
            Market prices are unavailable for{" "}
            {unavailableCount} position(s).
            Total unrealized P&L cannot be calculated
            completely.
          </div>
        )}

      {/* Position Summary */}

      <div className="row g-3 mb-4">

        {summary.map(({ title, value, color }) => (
          <div className="col-md-4" key={title}>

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

      {/* Positions Table */}

      <section className="dashboard-card">

        <h3 className="dashboard-card-heading">
          Open positions
          {account ? ` (${positions.length})` : ""}
        </h3>

        <p className="dashboard-card-subtitle">
          Simulated positions · {source} · Prices may be delayed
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
              Loading your positions...
            </p>

          </div>

        ) : accountError ? (

          <p className="dashboard-card-subtitle py-3">
            Positions are currently unavailable.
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

                {positions.map((position) => {
                  const color = getPnlColor(position.pnl);

                  return (
                    <tr
                      key={`${position.exchange}:${position.symbol}`}
                    >

                      <td>

                        <Link
                          to={`/market/${position.symbol}`}
                          className="fw-semibold text-dark"
                        >
                          {position.symbol}
                        </Link>

                        <small className="d-block text-muted">
                          {position.exchange}
                        </small>

                      </td>

                      <td className="positive">
                        {position.side}
                      </td>

                      <td>
                        {position.quantity}
                      </td>

                      <td>
                        {formatCurrency(position.entryPrice)}
                      </td>

                      <td>
                        {formatCurrency(position.currentPrice)}

                        <small className="d-block text-muted">
                          {formatMarketTime(position.lastUpdated)}
                        </small>
                      </td>

                      <td>
                        <span className={color}>
                          {formatCurrency(position.pnl)}
                        </span>
                      </td>

                      <td>
                        <span className={color}>
                          {formatPercent(position.pnlPercent)}
                        </span>
                      </td>

                    </tr>
                  );
                })}

                {/* Empty State */}

                {positions.length === 0 && (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="text-center py-5"
                    >

                      <i
                        className="fa-solid fa-chart-line fs-2 text-secondary mb-3"
                        aria-hidden="true"
                      />

                      <h5>No open positions</h5>

                      <p className="dashboard-card-subtitle">
                        Purchase a stock to create your
                        first simulated position.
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

    </DashboardLayout>
  );
}

export default Positions;
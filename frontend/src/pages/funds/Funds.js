import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import api from "../../services/api";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

const INITIAL_BALANCE = 1000000;

const formatCurrency = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

function Funds() {
  const navigate = useNavigate();

  // Trading account states

  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  // Retrieve market prices

  const {
    stocks,
    source,
    fetchedAt,
    loading: marketLoading,
    error: marketError,
  } = useMarketData();

  // Retrieve virtual balance and holdings

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const fetchFunds = async () => {
      setLoading(true);
      setError("");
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
          !Number.isSafeInteger(
            data.virtualBalancePaise
          ) ||
          data.virtualBalancePaise < 0 ||
          !Array.isArray(data.holdings) ||
          !data.holdings.every(
            (holding) =>
              Number.isSafeInteger(holding.quantity) &&
              holding.quantity > 0 &&
              Number.isSafeInteger(
                holding.costBasisPaise
              ) &&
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

        setError(
          error.response?.data?.message ||
            "Unable to retrieve your virtual funds."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchFunds();

    return () => {
      active = false;
      controller.abort();
    };

  }, [retry, navigate]);

  // Calculate available virtual funds

  const availableBalance = account
    ? account.virtualBalancePaise / 100
    : null;

  // Calculate acquisition cost of current holdings

  const utilizedFunds = account
    ? account.holdings.reduce(
        (total, holding) =>
          total + holding.costBasisPaise,
        0
      ) / 100
    : null;

  // Pending and limit orders are not supported yet

  const reservedFunds = account ? 0 : null;

  // Calculate total funds on a cost basis

  const totalFunds = account
    ? availableBalance +
      utilizedFunds +
      reservedFunds
    : null;

  // Calculate current market value of holdings

  const holdingValues = (account?.holdings || []).map(
    (holding) => {
      const quote = stocks.find(
        (stock) =>
          stock.symbol === holding.symbol &&
          stock.exchange === holding.exchange
      );

      if (
        !Number.isFinite(quote?.price) ||
        quote.price <= 0 ||
        quote.currency !== "INR"
      ) {
        return null;
      }

      const valuePaise =
        Math.round(quote.price * 100) *
        holding.quantity;

      return Number.isSafeInteger(valuePaise)
        ? valuePaise
        : null;
    }
  );

  const hasCompleteValuation =
    account !== null &&
    holdingValues.every(
      (value) => Number.isSafeInteger(value)
    );

  const currentHoldingsValue =
    hasCompleteValuation
      ? holdingValues.reduce(
          (total, value) => total + value,
          0
        ) / 100
      : null;

  // Calculate current total account value

  const totalAccountValue =
    currentHoldingsValue !== null &&
    availableBalance !== null
      ? availableBalance + currentHoldingsValue
      : null;

  // Calculate unrealized profit and loss

  const unrealizedPnl =
    currentHoldingsValue !== null &&
    utilizedFunds !== null
      ? currentHoldingsValue - utilizedFunds
      : null;

  // Calculate overall account profit and loss

  const overallPnl =
    totalAccountValue !== null
      ? totalAccountValue - INITIAL_BALANCE
      : null;

  const overallReturn =
    overallPnl !== null
      ? (overallPnl / INITIAL_BALANCE) * 100
      : null;

  const getPnlColor = (value) =>
    Number.isFinite(value)
      ? value >= 0
        ? "positive"
        : "negative"
      : "text-muted";

  // Funds summary

  const summary = [
    {
      title: "INITIAL VIRTUAL CAPITAL",
      value: INITIAL_BALANCE,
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

  // Fund utilization allocation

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

    percentage: !account
      ? null
      : totalFunds > 0
        ? (item.value / totalFunds) * 100
        : 0,
  }));

  return (
    <DashboardLayout>

      {/* Page Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h2 className="dashboard-heading">
          Funds
        </h2>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          disabled={loading}
          onClick={() =>
            setRetry((previous) => previous + 1)
          }
        >
          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          Refresh funds
        </button>

      </div>

      <p className="dashboard-subtitle">
        Manage your virtual trading balance.
      </p>

      {/* Paper Trading Banner */}

      <div className="paper-trading-banner">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Paper trading only. Virtual funds cannot be
        withdrawn as real money.

      </div>

      {/* Account Error */}

      {error && (
        <div className="alert alert-danger" role="alert">

          <p className="mb-2">{error}</p>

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
            Previously fetched prices are used where
            available. Your virtual cash balance is
            independent of market prices.
          </p>

        </div>
      )}

      {/* Loading State */}

      {loading && (
        <div className="text-center py-4">

          <div
            className="spinner-border text-success"
            role="status"
          >
            <span className="visually-hidden">
              Loading...
            </span>
          </div>

          <p className="dashboard-card-subtitle mt-3">
            Loading your virtual funds...
          </p>

        </div>
      )}

      {/* Funds Summary */}

      <div className="row g-3 mb-4">

        {summary.map(({ title, value, highlight }) => (
          <div
            className="col-xl-3 col-md-6"
            key={title}
          >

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

            </div>

          </div>
        ))}

      </div>

      {/* Fund Utilization */}

      <section className="portfolio-card mb-4">

        <h3 className="dashboard-card-heading">
          Fund utilization
        </h3>

        <p className="dashboard-card-subtitle">
          Allocation of virtual cash and the acquisition
          cost of your current investments.
        </p>

        {account ? (

          <>

            <div
              className="progress my-4"
              aria-hidden="true"
            >

              {allocation.map(
                ({ label, percentage, color }) => (
                  <div
                    key={label}
                    className="progress-bar"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: color,
                    }}
                  />
                )
              )}

            </div>

            {allocation.map(
              ({ label, value, percentage, color }) => (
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
                    {formatCurrency(value)}
                    {" · "}
                    {percentage.toFixed(2)}%
                  </strong>

                </div>
              )
            )}

            <div className="border-top pt-3 d-flex justify-content-between">

              <span className="small fw-semibold">
                Total funds (cost basis)
              </span>

              <strong>
                {formatCurrency(totalFunds)}
              </strong>

            </div>

          </>

        ) : (

          <p className="dashboard-card-subtitle py-3">
            {loading
              ? "Loading fund allocation..."
              : "Fund allocation is currently unavailable."}
          </p>

        )}

        <p className="dashboard-card-subtitle mt-3 mb-0">
          Reserved funds are zero because pending and
          limit orders are not supported yet.
        </p>

      </section>

      {/* Account Valuation */}

      <section className="portfolio-card mb-4">

        <h3 className="dashboard-card-heading">
          Account valuation
        </h3>

        <p className="dashboard-card-subtitle">
          Current value of virtual cash and investments.
        </p>

        {!marketLoading &&
          account &&
          !hasCompleteValuation && (
            <div className="alert alert-warning small">

              Some market prices are unavailable.
              Complete account valuation cannot be
              calculated.

            </div>
          )}

        <div className="row g-3">

          <div className="col-lg-3 col-md-6">

            <p className="portfolio-label">
              CURRENT HOLDINGS VALUE
            </p>

            <h3>
              {formatCurrency(currentHoldingsValue)}
            </h3>

          </div>

          <div className="col-lg-3 col-md-6">

            <p className="portfolio-label">
              TOTAL ACCOUNT VALUE
            </p>

            <h3 className="portfolio-highlight">
              {formatCurrency(totalAccountValue)}
            </h3>

          </div>

          <div className="col-lg-3 col-md-6">

            <p className="portfolio-label">
              UNREALIZED P&L
            </p>

            <h3 className={getPnlColor(unrealizedPnl)}>
              {formatCurrency(unrealizedPnl)}
            </h3>

          </div>

          <div className="col-lg-3 col-md-6">

            <p className="portfolio-label">
              OVERALL ACCOUNT RETURN
            </p>

            <h3 className={getPnlColor(overallPnl)}>
              {formatCurrency(overallPnl)}
            </h3>

            <span
              className={`small ${getPnlColor(overallReturn)}`}
            >
              {overallReturn !== null
                ? `${overallReturn > 0 ? "+" : ""}${overallReturn.toFixed(2)}%`
                : "—"}
            </span>

          </div>

        </div>

        <p className="dashboard-card-subtitle mt-3 mb-1">
          {source} · Market prices may be delayed
        </p>

        <p className="dashboard-card-subtitle mb-0">
          Market data last fetched:{" "}
          {formatMarketTime(fetchedAt)}
        </p>

      </section>

      {/* Virtual Trading Account */}

      <section className="portfolio-card">

        <h3 className="dashboard-card-heading">
          Virtual trading account
        </h3>

        <p className="dashboard-card-subtitle">
          Practice stock trading without depositing
          real money.
        </p>

        <div className="d-flex gap-2 flex-wrap">

          <Link
            to="/market"
            className="btn btn-dark"
          >
            Explore markets
          </Link>

          <Link
            to="/transactions"
            className="btn btn-outline-secondary"
          >
            View transactions
          </Link>

        </div>

      </section>

    </DashboardLayout>
  );
}

export default Funds;
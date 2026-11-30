import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import api from "../../services/api";

import {
  formatMarketTime,
} from "../../hooks/useMarketData";

const INITIAL_BALANCE_PAISE = 100000000;

const filters = [
  "All transactions",
  "Credits",
  "Debits",
];

const columns = [
  "Transaction ID",
  "Description",
  "Type",
  "Amount",
  "Balance",
  "Date",
];

// Convert paise into rupees

const formatCurrency = (paise) =>
  Number.isSafeInteger(paise)
    ? (paise / 100).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

function Transactions() {
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] =
    useState("All transactions");

  const [orders, setOrders] = useState([]);
  const [account, setAccount] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState("");

  const [lastFetched, setLastFetched] =
    useState(null);

  // Retrieve actual orders and account balance

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const fetchTransactions = async () => {
      setLoading(true);
      setError("");

      try {
        const [ordersResponse, accountResponse] =
          await Promise.all([
            api.get("/api/trading/orders", {
              signal: controller.signal,
              timeout: 15000,
            }),

            api.get("/api/trading/account", {
              signal: controller.signal,
              timeout: 15000,
            }),
          ]);

        if (!active) return;

        const ordersData = ordersResponse.data;
        const accountData = accountResponse.data;

        if (
          !ordersData.success ||
          !Array.isArray(ordersData.orders) ||
          !accountData.success ||
          !Number.isSafeInteger(
            accountData.virtualBalancePaise
          )
        ) {
          throw new Error(
            "Invalid transaction response"
          );
        }

        setOrders(ordersData.orders);
        setAccount(accountData);

        setLastFetched(
          new Date().toISOString()
        );

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          navigate("/login", {
            replace: true,
          });

          return;
        }

        setError(
          error.response?.data?.message ||
            "Unable to retrieve your transactions."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchTransactions();

    return () => {
      active = false;
      controller.abort();
    };

  }, [retry, navigate]);

  // Convert completed orders into transactions

  const tradingTransactions = orders
    .filter(
      (order) =>
        order.status === "FILLED" &&
        ["BUY", "SELL"].includes(order.side)
    )
    .map((order) => {
      const isBuy = order.side === "BUY";

      return {
        id: order._id,

        symbol: order.symbol,

        description: isBuy
          ? `Purchased ${order.quantity} ${order.symbol} shares`
          : `Sold ${order.quantity} ${order.symbol} shares`,

        type: isBuy ? "Debit" : "Credit",

        amountPaise: order.totalPaise,

        balancePaise: order.balanceAfterPaise,

        date: order.createdAt,
      };
    });

  // Opening capital entry
  // Derived from the existing registration rules

  const initialTransaction = {
    id: "INITIAL-CAPITAL",

    description: "Initial virtual capital",

    type: "Credit",

    amountPaise: INITIAL_BALANCE_PAISE,

    balancePaise: INITIAL_BALANCE_PAISE,

    date: null,
  };

  // Combine completed trades and opening capital
  // The backend already returns newest orders first

  const transactions = account
    ? [
        ...tradingTransactions,
        initialTransaction,
      ]
    : [];

  // Calculate credit total for retrieved history

  const totalCredits = account
    ? transactions
        .filter(
          (item) => item.type === "Credit"
        )
        .reduce(
          (total, item) =>
            total + item.amountPaise,
          0
        )
    : null;

  // Calculate debit total for retrieved history

  const totalDebits = account
    ? transactions
        .filter(
          (item) => item.type === "Debit"
        )
        .reduce(
          (total, item) =>
            total + item.amountPaise,
          0
        )
    : null;

  // Actual balance retrieved from MongoDB

  const currentBalance =
    account?.virtualBalancePaise ?? null;

  // Transaction summary

  const summary = [
    {
      title: "RETRIEVED CREDITS",
      value: totalCredits,
      color: "positive",
    },
    {
      title: "RETRIEVED DEBITS",
      value: totalDebits,
      color: "negative",
    },
    {
      title: "CURRENT BALANCE",
      value: currentBalance,
      color: "portfolio-highlight",
    },
  ];

  // Search and transaction filters

  const query = search.trim().toLowerCase();

  const filteredTransactions =
    transactions.filter((item) => {
      const matchesFilter =
        activeFilter === "All transactions" ||
        (activeFilter === "Credits" &&
          item.type === "Credit") ||
        (activeFilter === "Debits" &&
          item.type === "Debit");

      const matchesSearch = [
        item.id,
        item.description,
        item.symbol,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

      return matchesFilter && matchesSearch;
    });

  return (
    <DashboardLayout>

      {/* Page Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h2 className="dashboard-heading">
          Transactions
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

          Refresh transactions
        </button>

      </div>

      <p className="dashboard-subtitle">
        Track your virtual account activity.
      </p>

      {/* Paper Trading Banner */}

      <div className="paper-trading-banner">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Paper trading · All transactions are simulated.

      </div>

      {/* Error State */}

      {error && (
        <div
          className="alert alert-danger"
          role="alert"
        >

          <p className="mb-2">{error}</p>

          {lastFetched && (
            <p className="small mb-2">
              Previously retrieved transactions and
              account balance are displayed.
            </p>
          )}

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

      {/* Transaction Summary */}

      <div className="row g-3 mb-4">

        {summary.map(
          ({ title, value, color }) => (
            <div
              className="col-md-4"
              key={title}
            >

              <div className="portfolio-card">

                <p className="portfolio-label">
                  {title}
                </p>

                <h3 className={color}>
                  {formatCurrency(value)}
                </h3>

              </div>

            </div>
          )
        )}

      </div>

      <p className="dashboard-card-subtitle">
        Credit and debit totals include the latest
        100 completed orders at most, plus the initial
        virtual capital entry. The current balance
        comes directly from your trading account.
      </p>

      {/* Transaction Search */}

      <div className="market-search">

        <i
          className="fa-solid fa-magnifying-glass"
          aria-hidden="true"
        />

        <input
          type="search"
          placeholder="Search transactions by symbol or ID"
          aria-label="Search transactions"
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />

      </div>

      {/* Transaction Filters */}

      <div className="market-filters">

        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            className={
              activeFilter === filter
                ? "active"
                : ""
            }
            aria-pressed={
              activeFilter === filter
            }
            onClick={() =>
              setActiveFilter(filter)
            }
          >
            {filter}
          </button>
        ))}

      </div>

      {/* Transaction History */}

      <section className="dashboard-card">

        <h3 className="dashboard-card-heading">
          Transaction history
          {account
            ? ` (${filteredTransactions.length})`
            : ""}
        </h3>

        <p className="dashboard-card-subtitle">
          Virtual account activity · Recorded trading transactions
        </p>

        {loading ? (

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
              Loading your transactions...
            </p>

          </div>

        ) : error && !account ? (

          <p className="dashboard-card-subtitle py-3">
            Transaction history is currently unavailable.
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

                {filteredTransactions.map((item) => {
                  const isCredit =
                    item.type === "Credit";

                  const color = isCredit
                    ? "positive"
                    : "negative";

                  return (
                    <tr key={item.id}>

                      {/* Transaction ID */}

                      <td>
                        <small className="fw-semibold text-break">
                          {item.id}
                        </small>
                      </td>

                      {/* Description */}

                      <td>
                        {item.description}
                      </td>

                      {/* Transaction Type */}

                      <td>
                        <span className={color}>
                          {item.type}
                        </span>
                      </td>

                      {/* Transaction Amount */}

                      <td>

                        <span className={color}>

                          {isCredit ? "+" : "-"}

                          {formatCurrency(
                            item.amountPaise
                          )}

                        </span>

                      </td>

                      {/* Balance After Transaction */}

                      <td>
                        {formatCurrency(
                          item.balancePaise
                        )}
                      </td>

                      {/* Transaction Date */}

                      <td>
                        {item.date
                          ? formatMarketTime(item.date)
                          : "—"}
                      </td>

                    </tr>
                  );
                })}

                {/* Empty State */}

                {filteredTransactions.length === 0 && (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="text-center py-5"
                    >

                      <i
                        className="fa-solid fa-receipt fs-2 text-secondary mb-3"
                        aria-hidden="true"
                      />

                      <h5>No transactions found</h5>

                      <p className="dashboard-card-subtitle">
                        No transactions match your
                        selected filters.
                      </p>

                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => {
                          setSearch("");

                          setActiveFilter(
                            "All transactions"
                          );
                        }}
                      >
                        Clear filters
                      </button>

                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>

        )}

        <p className="dashboard-card-subtitle mt-3 mb-1">
          Showing {filteredTransactions.length} of{" "}
          {transactions.length} retrieved entries.
        </p>

        <p className="dashboard-card-subtitle mb-1">
          Last fetched: {formatMarketTime(lastFetched)}
        </p>

        <p className="dashboard-card-subtitle mb-0">
          The opening capital entry is reconstructed
          from the account's initial funding rules.
          Its original credit timestamp is unavailable.
        </p>

      </section>

      {/* Account Navigation */}

      <section className="portfolio-card mt-3">

        <h3 className="dashboard-card-heading">
          Virtual account activity
        </h3>

        <p className="dashboard-card-subtitle">
          View your available funds or review
          your completed paper trades.
        </p>

        <div className="d-flex gap-2 flex-wrap">

          <Link
            to="/funds"
            className="btn btn-dark"
          >
            View funds
          </Link>

          <Link
            to="/orders"
            className="btn btn-outline-secondary"
          >
            View orders
          </Link>

        </div>

      </section>

    </DashboardLayout>
  );
}

export default Transactions;
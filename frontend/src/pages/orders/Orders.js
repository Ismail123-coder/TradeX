import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import api from "../../services/api";

import {
  formatMarketTime,
} from "../../hooks/useMarketData";

const tabs = [
  "Open orders",
  "Order history",
  "Tradebook",
];

const activeStatuses = [
  "OPEN",
  "PENDING",
  "PARTIALLY_FILLED",
];

const columns = [
  "Order ID",
  "Symbol",
  "Side / Qty",
  "Type",
  "Execution price",
  "Order value",
  "Date & time",
  "Status",
];

// Convert paise into rupees

const formatCurrency = (paise) =>
  Number.isSafeInteger(paise)
    ? (paise / 100).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

// Format backend order status

const formatStatus = (status) => {
  const statuses = {
    FILLED: "Filled",
    OPEN: "Open",
    PENDING: "Pending",
    PARTIALLY_FILLED: "Partially filled",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
  };

  return statuses[status] || "Unknown";
};

function Orders() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] =
    useState("Order history");

  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);

  const [search, setSearch] = useState("");

  const [sideFilter, setSideFilter] =
    useState("ALL");

  const [lastFetched, setLastFetched] =
    useState(null);

  // Retrieve completed orders from backend

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const fetchOrders = async () => {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get(
          "/api/trading/orders",
          {
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (!active) return;

        if (
          !data.success ||
          !Array.isArray(data.orders)
        ) {
          throw new Error("Invalid order history response");
        }

        setOrders(data.orders);

        setLastFetched(new Date().toISOString());

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        setError(
          error.response?.data?.message ||
            "Unable to retrieve your orders."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchOrders();

    return () => {
      active = false;
      controller.abort();
    };

  }, [retry, navigate]);

  // Order summary

  const completedOrders = orders.filter(
    (order) => order.status === "FILLED"
  );

  const buyOrders = completedOrders.filter(
    (order) => order.side === "BUY"
  );

  const sellOrders = completedOrders.filter(
    (order) => order.side === "SELL"
  );

  const summary = [
    {
      title: "COMPLETED ORDERS",
      value: completedOrders.length,
    },
    {
      title: "BUY ORDERS",
      value: buyOrders.length,
      color: "positive",
    },
    {
      title: "SELL ORDERS",
      value: sellOrders.length,
      color: "negative",
    },
  ];

  // Filter orders by selected tab

  const tabOrders = orders.filter((order) => {
    if (activeTab === "Open orders") {
      return activeStatuses.includes(order.status);
    }

    if (activeTab === "Tradebook") {
      return order.status === "FILLED";
    }

    return true;
  });

  // Search and side filters

  const query = search.trim().toLowerCase();

  const filteredOrders = tabOrders.filter(
    (order) => {
      const matchesSearch = [
        order._id,
        order.symbol,
        order.company,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

      const matchesSide =
        sideFilter === "ALL" ||
        order.side === sideFilter;

      return matchesSearch && matchesSide;
    }
  );

  return (
    <DashboardLayout>

      {/* Page Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h2 className="dashboard-heading">
          Orders & tradebook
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

          Refresh orders
        </button>

      </div>

      <p className="dashboard-subtitle">
        Monitor your simulated orders and trade history.
      </p>

      {/* Paper Trading Banner */}

      <div className="paper-trading-banner">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Paper trading — all orders are simulated
        using virtual funds.

      </div>

      {/* Error State */}

      {error && (
        <div className="alert alert-danger" role="alert">

          <p className="mb-2">{error}</p>

          {lastFetched && (
            <p className="small mb-2">
              Previously retrieved orders are displayed below.
            </p>
          )}

          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            disabled={loading}
            onClick={() =>
              setRetry((previous) => previous + 1)
            }
          >
            Try again
          </button>

        </div>
      )}

      {/* Order Summary */}

      <div className="row g-3 mb-4">

        {summary.map(({ title, value, color }) => (
          <div
            className="col-md-4"
            key={title}
          >

            <div className="portfolio-card">

              <p className="portfolio-label">
                {title}
              </p>

              <h3>
                <span className={color}>
                  {!lastFetched
                    ? "—"
                    : value}
                </span>
              </h3>

            </div>
          </div>
        ))}

      </div>

      <p className="dashboard-card-subtitle">
        Summary based on the latest 100 completed orders.
      </p>

      {/* Search Bar */}

      <div className="market-search">

        <i
          className="fa-solid fa-magnifying-glass"
          aria-hidden="true"
        />

        <input
          type="search"
          placeholder="Search symbol, company or order ID"
          aria-label="Search orders"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

      </div>

      {/* Order Tabs */}

      <div className="market-filters">

        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            className={
              activeTab === tab ? "active" : ""
            }
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}

      </div>

      {/* BUY / SELL Filters */}

      <div className="market-filters mb-3">

        {[
          { label: "All orders", value: "ALL" },
          { label: "Buy", value: "BUY" },
          { label: "Sell", value: "SELL" },
        ].map(({ label, value }) => (
          <button
            key={value}
            type="button"
            className={
              sideFilter === value ? "active" : ""
            }
            aria-pressed={sideFilter === value}
            onClick={() => setSideFilter(value)}
          >
            {label}
          </button>
        ))}

      </div>

      {/* Orders Table */}

      <section className="dashboard-card">

        <h3 className="dashboard-card-heading">
          {activeTab}
          {lastFetched
            ? ` (${filteredOrders.length})`
            : ""}
        </h3>

        <p className="dashboard-card-subtitle">
          Simulated orders · Recorded execution prices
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
              Loading your orders...
            </p>

          </div>

        ) : error && !lastFetched ? (

          <p className="dashboard-card-subtitle py-3">
            Order history is currently unavailable.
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

                {filteredOrders.map((order) => {
                  const status = formatStatus(
                    order.status
                  );

                  return (
                    <tr key={order._id}>

                      {/* Order ID */}

                      <td>
                        <small
                          className="fw-semibold text-break"
                          title={order._id}
                        >
                          {order._id}
                        </small>
                      </td>

                      {/* Stock Symbol */}

                      <td>

                        <Link
                          to={`/market/${order.symbol}`}
                          className="text-dark fw-semibold"
                        >
                          {order.symbol}
                        </Link>

                        <small className="d-block text-muted">
                          {order.exchange}
                        </small>

                      </td>

                      {/* Order Side and Quantity */}

                      <td>

                        <span
                          className={
                            order.side === "BUY"
                              ? "positive"
                              : "negative"
                          }
                        >
                          {order.side}
                        </span>

                        {" · "}{order.quantity}

                      </td>

                      {/* Order Type */}

                      <td>
                        {order.orderType === "MARKET"
                          ? "Market"
                          : order.orderType}
                      </td>

                      {/* Execution Price */}

                      <td>
                        {formatCurrency(order.pricePaise)}
                      </td>

                      {/* Total Order Value */}

                      <td>
                        {formatCurrency(order.totalPaise)}
                      </td>

                      {/* Order Date */}

                      <td>
                        {formatMarketTime(order.createdAt)}
                      </td>

                      {/* Order Status */}

                      <td>

                        <span
                          className={`order-status ${status
                            .toLowerCase()
                            .replaceAll(" ", "-")}`}
                        >
                          {status}
                        </span>

                      </td>

                    </tr>
                  );
                })}

                {/* Empty State */}

                {filteredOrders.length === 0 && (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="text-center py-5"
                    >

                      <i
                        className="fa-solid fa-file-invoice fs-2 text-secondary mb-3"
                        aria-hidden="true"
                      />

                      <h5>
                        {activeTab === "Open orders"
                          ? "No open orders"
                          : "No orders found"}
                      </h5>

                      <p className="dashboard-card-subtitle">
                        {activeTab === "Open orders"
                          ? "Pending and limit orders are not supported yet."
                          : tabOrders.length > 0
                            ? "No orders match your selected filters."
                            : "Your completed paper trades will appear here."}
                      </p>

                      {orders.length === 0 &&
                        activeTab !== "Open orders" && (
                          <Link
                            to="/market"
                            className="btn btn-dark btn-sm"
                          >
                            Explore markets
                          </Link>
                        )}

                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>

        )}

        <p className="dashboard-card-subtitle mt-3 mb-1">
          Showing {filteredOrders.length} of{" "}
          {tabOrders.length} retrieved orders.
        </p>

        <p className="dashboard-card-subtitle mb-0">
          Last fetched: {formatMarketTime(lastFetched)}
        </p>

      </section>

      {/* Supported Order States */}

      <section className="dashboard-card order-state-note mt-3">

        <h3 className="dashboard-card-heading">
          Order states
        </h3>

        <p className="dashboard-card-subtitle mb-1">
          Currently supported: Filled market orders.
        </p>

        <p className="dashboard-card-subtitle mb-0">
          Pending, Open, Partially filled, Rejected
          and Cancelled order records are planned
          for future development.
        </p>

      </section>

    </DashboardLayout>
  );
}

export default Orders;
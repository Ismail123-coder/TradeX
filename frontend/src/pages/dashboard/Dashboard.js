import React, { useEffect, useState } from "react";

import {
  useOutletContext,
  useNavigate,
} from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import api from "../../services/api";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

import PortfolioOverview from "./PortfolioOverview";
import MarketOverview from "./MarketOverview";
import WatchlistPreview from "./WatchlistPreview";
import RecentOrders from "./RecentOrders";
import AIPredictionPreview from "./AIPredictionPreview";

function Dashboard({ watchlist }) {
  const { user } = useOutletContext();

  const navigate = useNavigate();

  // Trading account states

  const [account, setAccount] = useState(null);
  const [accountLoading, setAccountLoading] =
    useState(true);

  const [accountError, setAccountError] =
    useState("");

  // Recent order states

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] =
    useState(true);

  const [ordersError, setOrdersError] =
    useState("");

  const [retry, setRetry] = useState(0);

  // Market data

  const {
    stocks,
    indices,
    source,
    fetchedAt,
    loading,
    error,
  } = useMarketData();

  // Retrieve account and recent orders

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
          navigate("/login", {
            replace: true,
          });

          return;
        }

        setAccountError(
          error.response?.data?.message ||
            "Unable to retrieve portfolio information."
        );

      } finally {
        if (active) {
          setAccountLoading(false);
        }
      }
    };

    // Retrieve completed paper orders

    const fetchOrders = async () => {
      setOrdersLoading(true);
      setOrdersError("");
      setOrders([]);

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
          throw new Error(
            "Invalid order history response"
          );
        }

        setOrders(data.orders);

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          navigate("/login", {
            replace: true,
          });

          return;
        }

        setOrdersError(
          error.response?.data?.message ||
            "Unable to retrieve recent orders."
        );

      } finally {
        if (active) {
          setOrdersLoading(false);
        }
      }
    };

    fetchAccount();
    fetchOrders();

    return () => {
      active = false;
      controller.abort();
    };

  }, [retry, navigate]);

  const refreshDashboard = () => {
    setRetry((previous) => previous + 1);
  };

  return (
    <DashboardLayout>

      {/* Dashboard Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h2 className="dashboard-heading">
          Welcome, {user.username}
        </h2>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          disabled={accountLoading || ordersLoading}
          onClick={refreshDashboard}
        >
          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          Refresh account

        </button>

      </div>

      <p className="dashboard-subtitle">
        Your market overview at a glance.
      </p>

      {/* Paper Trading Notice */}

      <div className="paper-trading-banner">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Paper trading is enabled. All balances and orders
        are simulated.

      </div>

      {/* Account Error */}

      {accountError && (
        <div className="alert alert-danger" role="alert">

          <p className="mb-2">{accountError}</p>

          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            disabled={accountLoading || ordersLoading}
            onClick={refreshDashboard}
          >
            Try again
          </button>

        </div>
      )}

      {/* Portfolio Overview */}

      <PortfolioOverview
        account={account}
        stocks={stocks}
        accountLoading={accountLoading}
        marketLoading={loading}
      />

      {/* Market Data Status */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">

        <small className="text-muted">

          <i
            className="fa-solid fa-clock me-2"
            aria-hidden="true"
          />

          {loading
            ? "Fetching market data..."
            : fetchedAt
              ? `Last fetched: ${formatMarketTime(fetchedAt)}`
              : "Market data unavailable"}

        </small>

        <small className="text-muted">
          {source} · Refresh every 60 seconds · May be delayed
        </small>

      </div>

      {/* Market Data Error */}

      {error && (
        <div className="alert alert-warning" role="alert">

          <i
            className="fa-solid fa-triangle-exclamation me-2"
            aria-hidden="true"
          />

          {error}

          {fetchedAt && (
            <span className="d-block small mt-1">
              Showing previously fetched market data
              where available.
            </span>
          )}

          <span className="d-block small mt-1">
            Another request will be attempted automatically.
          </span>

        </div>
      )}

      {/* Market Overview and Watchlist */}

      <div className="row g-3 mb-4">

        <div className="col-xl-7">

          <MarketOverview
            indices={indices}
            loading={loading}
          />

        </div>

        <div className="col-xl-5">

          <WatchlistPreview
            watchlist={watchlist}
            stocks={stocks}
            loading={loading}
          />

        </div>

      </div>

      {/* Recent Orders and AI Predictions */}

      <div className="row g-3">

        <div className="col-xl-7">

          <RecentOrders
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onRetry={refreshDashboard}
          />

        </div>

        <div className="col-xl-5">

          <AIPredictionPreview />

        </div>

      </div>

    </DashboardLayout>
  );
}

export default Dashboard;
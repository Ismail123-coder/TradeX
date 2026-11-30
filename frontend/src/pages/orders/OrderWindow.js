import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useParams,
  useSearchParams,
  useOutletContext,
  useNavigate,
} from "react-router-dom";

import DashboardLayout from "../../components/DashboardLayout";

import useMarketData, {
  formatMarketTime,
} from "../../hooks/useMarketData";

import api from "../../services/api";

const MAX_QUANTITY = 10000;

const formatCurrency = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

const readPendingOrder = (key) => {
  try {
    const value = sessionStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

function OrderWindow() {
  const { symbol } = useParams();
  const { user } = useOutletContext();

  const navigate = useNavigate();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const side =
    searchParams.get("side") === "SELL"
      ? "SELL"
      : "BUY";

  const storageKey =
    `tradex.pendingOrder.${user.id}`;

  const {
    stocks,
    loading: marketLoading,
    error: marketError,
  } = useMarketData();

  const stock = stocks.find(
    (item) => item.symbol === symbol.toUpperCase()
  );

  // Order form states

  const [quantity, setQuantity] = useState("1");
  const [review, setReview] = useState(null);

  // Trading account states

  const [account, setAccount] = useState(null);
  const [accountLoading, setAccountLoading] =
    useState(true);

  const [accountError, setAccountError] =
    useState("");

  const [accountVersion, setAccountVersion] =
    useState(0);

  // Order execution states

  const [submitting, setSubmitting] =
    useState(false);

  const [orderError, setOrderError] =
    useState("");

  const [completedOrder, setCompletedOrder] =
    useState(null);

  const [pendingOrder, setPendingOrder] =
    useState(() => readPendingOrder(storageKey));

  const submitLock = useRef(false);

  // Retrieve actual virtual balance and holdings

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const fetchAccount = async () => {
      setAccountLoading(true);
      setAccountError("");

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
          !Array.isArray(data.holdings)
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
            "Unable to retrieve trading account."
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
  }, [accountVersion, navigate]);

  // Calculate available funds

  const virtualBalancePaise =
    account?.virtualBalancePaise ?? null;

  const virtualBalance =
    Number.isSafeInteger(virtualBalancePaise)
      ? virtualBalancePaise / 100
      : null;

  // Calculate available shares

  const holding = account?.holdings.find(
    (item) =>
      item.symbol === stock?.symbol &&
      item.exchange === stock?.exchange
  );

  const availableShares =
    holding?.quantity || 0;

  // Calculate estimated price and order value

  const pricePaise =
    Number.isFinite(stock?.price) &&
    stock.price > 0
      ? Math.round(stock.price * 100)
      : null;

  const price =
    pricePaise !== null
      ? pricePaise / 100
      : null;

  const orderQuantity = Number(quantity);

  const validQuantity =
    Number.isSafeInteger(orderQuantity) &&
    orderQuantity >= 1 &&
    orderQuantity <= MAX_QUANTITY;

  const totalPaise =
    validQuantity && pricePaise !== null
      ? pricePaise * orderQuantity
      : null;

  const validTotal =
    Number.isSafeInteger(totalPaise) &&
    totalPaise > 0;

  const total = validTotal
    ? totalPaise / 100
    : null;

  // Validate available balance

  const insufficientFunds =
    side === "BUY" &&
    validTotal &&
    virtualBalancePaise !== null &&
    totalPaise > virtualBalancePaise;

  // Validate available shares

  const insufficientShares =
    side === "SELL" &&
    validQuantity &&
    account !== null &&
    orderQuantity > availableShares;

  // Final frontend validation

  const validOrder =
    Boolean(stock) &&
    validQuantity &&
    validTotal &&
    account !== null &&
    !accountLoading &&
    !marketLoading &&
    !accountError &&
    !marketError &&
    !insufficientFunds &&
    !insufficientShares &&
    !submitting &&
    !pendingOrder;

  const formLocked =
    submitting || Boolean(pendingOrder);

  // Clear saved request after a confirmed outcome

  const clearPendingOrder = () => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // A previously completed request is still
      // protected by backend idempotency.
    }

    setPendingOrder(null);
  };

  // Review order before confirmation

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validOrder) return;

    setOrderError("");
    setCompletedOrder(null);

    setReview({
      symbol: stock.symbol,
      exchange: stock.exchange,
      side,
      quantity: orderQuantity,
      estimatedPricePaise: pricePaise,
      estimatedTotalPaise: totalPaise,
    });
  };

  // Execute simulated order

  const executeOrder = async (payload) => {
    if (submitLock.current) return;

    submitLock.current = true;

    setSubmitting(true);
    setOrderError("");

    try {
      // Save request before sending it.
      // A retry must reuse the same request ID.

      sessionStorage.setItem(
        storageKey,
        JSON.stringify(payload)
      );

      setPendingOrder(payload);
    } catch {
      setOrderError(
        "Unable to save the order request safely. No new request was sent."
      );

      submitLock.current = false;
      setSubmitting(false);
      return;
    }

    try {
      const { data } = await api.post(
        "/api/trading/orders",
        payload,
        {
          timeout: 30000,
        }
      );

      if (!data.success || !data.order) {
        throw new Error(
          "Unable to confirm order execution"
        );
      }

      setCompletedOrder(data.order);
      setReview(null);

      clearPendingOrder();

      setQuantity("1");

      // Retrieve updated balance and holdings

      setAccount(null);
      setAccountLoading(true);

      setAccountVersion(
        (previous) => previous + 1
      );
    } catch (error) {
      const status = error.response?.status;

      const message =
        error.response?.data?.message ||
        "Unable to confirm order execution.";

      if (status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      if (status === 400 || status === 409) {
        // Backend explicitly rejected the order

        clearPendingOrder();
        setReview(null);

        setOrderError(message);

        setAccountVersion(
          (previous) => previous + 1
        );
      } else {
        // Network failure, timeout or uncertain result.
        // Keep the original request ID for retrying.

        setOrderError(
          `${message} Retry the same order instead of creating a new one.`
        );
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  // Confirm reviewed order

  const handleConfirm = () => {
    if (
      !review ||
      !validOrder ||
      review.symbol !== stock?.symbol ||
      review.side !== side ||
      review.quantity !== orderQuantity
    ) {
      return;
    }

    const payload = {
      symbol: review.symbol,
      side: review.side,
      quantity: review.quantity,
      requestId: crypto.randomUUID(),
    };

    executeOrder(payload);
  };

  // Order summary

  const summary = review
    ? [
        ["Exchange", review.exchange],
        ["Order type", "Market"],
        ["Quantity", review.quantity],
        [
          "Estimated price",
          formatCurrency(
            review.estimatedPricePaise / 100
          ),
        ],
        [
          "Estimated total",
          formatCurrency(
            review.estimatedTotalPaise / 100
          ),
        ],
        ["Brokerage", formatCurrency(0)],
      ]
    : [];

  // Initial loading state

  if (marketLoading && !pendingOrder) {
    return (
      <DashboardLayout>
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
            Loading stock information...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  // Stock unavailable

  if (!stock && !pendingOrder) {
    return (
      <DashboardLayout>
        <h2 className="dashboard-heading">
          {marketError
            ? "Market data unavailable"
            : "Stock not found"}
        </h2>

        <p className="dashboard-subtitle">
          {marketError ||
            "This stock is not currently supported."}
        </p>

        <Link to="/market" className="auth-link">
          Back to markets
        </Link>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>

      <Link
        to={
          stock
            ? `/market/${stock.symbol}`
            : "/market"
        }
        className="auth-link"
      >
        ← Back to stock details
      </Link>

      <h2 className="dashboard-heading mt-3">
        Place simulated order
      </h2>

      <p className="dashboard-subtitle">
        Trade using virtual funds only.
      </p>

      {/* Market Data Error */}

      {marketError && (
        <div className="alert alert-warning">
          {marketError}
        </div>
      )}

      {/* Trading Account Error */}

      {accountError && (
        <div className="alert alert-warning">
          <p className="mb-2">{accountError}</p>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() =>
              setAccountVersion(
                (previous) => previous + 1
              )
            }
          >
            Try again
          </button>
        </div>
      )}

      {/* Order Execution Error */}

      {orderError && (
        <div
          className="alert alert-danger"
          role="alert"
        >
          {orderError}
        </div>
      )}

      {/* Successful Order */}

      {completedOrder && (
        <div
          className="alert alert-success"
          role="status"
        >
          <h6>
            <i
              className="fa-solid fa-circle-check me-2"
              aria-hidden="true"
            />

            Paper order executed successfully
          </h6>

          <p className="mb-1">
            {completedOrder.side} ·{" "}
            {completedOrder.symbol} ·{" "}
            {completedOrder.quantity} shares
          </p>

          <p className="mb-1">
            Execution price:{" "}
            {formatCurrency(
              completedOrder.pricePaise / 100
            )}
          </p>

          <p className="mb-1">
            Order value:{" "}
            {formatCurrency(
              completedOrder.totalPaise / 100
            )}
          </p>

          <p className="mb-1">
            Balance after execution:{" "}
            {formatCurrency(
              completedOrder.balanceAfterPaise / 100
            )}
          </p>

          <p className="mb-1">
            Reference quote:{" "}
            {formatMarketTime(
              completedOrder.quoteTime
            )}
          </p>

          <small className="d-block text-break">
            Order ID: {completedOrder._id}
          </small>
        </div>
      )}

      {/* Pending Request Recovery */}

      {pendingOrder && (
        <div className="alert alert-warning">

          <h6>Unconfirmed order request</h6>

          <p className="mb-2">
            {pendingOrder.side} ·{" "}
            {pendingOrder.symbol} ·{" "}
            {pendingOrder.quantity} shares
          </p>

          <p className="small">
            The order may already have been executed.
            Retry using the original request ID to
            avoid duplicate execution.
          </p>

          <button
            type="button"
            className="btn btn-outline-dark btn-sm"
            disabled={submitting}
            onClick={() =>
              executeOrder(pendingOrder)
            }
          >
            {submitting
              ? "Checking order..."
              : "Retry same order"}
          </button>

        </div>
      )}

      <div className="row g-3">

        {/* Order Form */}

        <div className="col-xl-7">

          <section className="dashboard-card">

            <h3 className="dashboard-card-heading">
              {stock?.symbol || symbol.toUpperCase()}
            </h3>

            <p className="dashboard-card-subtitle">
              {stock?.exchange || "NSE"} ·{" "}
              {formatCurrency(price)}
              {" · Yahoo Finance"}
            </p>

            <p className="dashboard-card-subtitle">
              Last updated:{" "}
              {formatMarketTime(stock?.lastUpdated)}
            </p>

            <div className="d-flex gap-2 mb-4">

              {["BUY", "SELL"].map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`btn flex-fill ${
                    item === "BUY"
                      ? "stock-buy-btn"
                      : "stock-sell-btn"
                  } ${
                    side !== item
                      ? "opacity-50"
                      : ""
                  }`}
                  aria-pressed={side === item}
                  disabled={formLocked}
                  onClick={() => {
                    setReview(null);
                    setOrderError("");

                    setSearchParams({
                      side: item,
                    });
                  }}
                >
                  {item}
                </button>
              ))}

            </div>

            <form onSubmit={handleSubmit}>

              {/* Order Type */}

              <div className="auth-form-group">

                <label htmlFor="orderType">
                  Order type
                </label>

                <select
                  id="orderType"
                  className="form-select auth-input"
                  value="Market"
                  disabled
                >
                  <option value="Market">
                    Market order
                  </option>

                  <option value="Limit" disabled>
                    Limit order — Coming soon
                  </option>
                </select>

              </div>

              {/* Quantity */}

              <div className="auth-form-group">

                <label htmlFor="quantity">
                  Quantity
                </label>

                <input
                  type="number"
                  id="quantity"
                  className="form-control auth-input"
                  min="1"
                  max={MAX_QUANTITY}
                  step="1"
                  value={quantity}
                  disabled={formLocked}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setReview(null);
                    setOrderError("");
                  }}
                  required
                />

              </div>

              {/* Estimated Order Value */}

              <p className="dashboard-card-subtitle mb-2">
                Estimated order value
              </p>

              <h3 className="stock-details-price mb-3">
                {formatCurrency(total)}
              </h3>

              {/* Virtual Balance */}

              <p className="dashboard-card-subtitle">
                Available virtual balance:{" "}

                <strong>
                  {accountLoading
                    ? "Loading..."
                    : accountError
                      ? "Unavailable"
                      : formatCurrency(virtualBalance)}
                </strong>
              </p>

              {/* Available Shares */}

              <p className="dashboard-card-subtitle">
                Available shares:{" "}

                <strong>
                  {accountLoading
                    ? "Loading..."
                    : accountError
                      ? "Unavailable"
                      : availableShares}
                </strong>
              </p>

              {/* Validation Messages */}

              {!validQuantity && (
                <p className="text-danger small">
                  Enter a quantity between 1 and{" "}
                  {MAX_QUANTITY}.
                </p>
              )}

              {insufficientFunds && (
                <p
                  className="text-danger small"
                  role="alert"
                >
                  Insufficient virtual funds.
                </p>
              )}

              {insufficientShares && (
                <p
                  className="text-danger small"
                  role="alert"
                >
                  You only own {availableShares}{" "}
                  shares of this stock.
                </p>
              )}

              <button
                type="submit"
                className="btn btn-dark w-100"
                disabled={!validOrder}
              >
                Review order
              </button>

              <p className="dashboard-card-subtitle mt-3 mb-0">
                No real-money orders will be placed.
              </p>

            </form>
          </section>
        </div>

        {/* Order Review */}

        <div className="col-xl-5">

          <section className="dashboard-card">

            <h3 className="dashboard-card-heading">
              Review order
            </h3>

            <span className="market-status">
              PAPER TRADING
            </span>

            {review ? (
              <>

                <h6 className="mt-3">
                  {review.side} · {review.symbol}
                </h6>

                <div className="order-summary">

                  {summary.map(([label, value]) => (
                    <div
                      className="order-summary-row"
                      key={label}
                    >
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}

                </div>

                <button
                  type="button"
                  className="btn btn-dark w-100"
                  disabled={!validOrder}
                  onClick={handleConfirm}
                >
                  {submitting
                    ? "Executing order..."
                    : "Confirm simulated order"}
                </button>

                <p className="dashboard-card-subtitle mt-3 mb-0">
                  The final execution price will be
                  determined by the backend using an
                  eligible market quote. It may differ
                  from the estimated price.
                </p>

              </>
            ) : (
              <p className="dashboard-card-subtitle mt-4">
                Enter your order details and click
                Review order.
              </p>
            )}

          </section>
        </div>

      </div>
    </DashboardLayout>
  );
}

export default OrderWindow;
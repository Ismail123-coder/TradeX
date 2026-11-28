import React, { useState } from "react";
import {
  Link,
  useParams,
  useSearchParams,
} from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import stocks from "../market/stockData";
import { availableBalance as virtualBalance } from "../funds/fundsData";



const formatCurrency = (value) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

function OrderWindow() {
  const { symbol } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const side = searchParams.get("side") === "SELL" ? "SELL" : "BUY";

  const stock = stocks.find(
    (item) => item.symbol === symbol.toUpperCase()
  );

  const [orderType, setOrderType] = useState("Market");
  const [quantity, setQuantity] = useState("1");
  const [limitPrice, setLimitPrice] = useState("");
  const [review, setReview] = useState(false);

  if (!stock) {
    return (
      <DashboardLayout>
        <h2 className="dashboard-heading">Stock not found</h2>
        <Link to="/market" className="auth-link">
          Back to markets
        </Link>
      </DashboardLayout>
    );
  }

  const price =
    orderType === "Market" ? stock.price : Number(limitPrice);

  const total = Number((price * Number(quantity)).toFixed(2));

  const insufficientFunds =
    side === "BUY" && total > virtualBalance;

  const validOrder =
    Number.isSafeInteger(Number(quantity)) &&
    Number(quantity) > 0 &&
    price > 0 &&
    Number.isFinite(total) &&
    !insufficientFunds;

  const summary = [
    ["Exchange", stock.exchange],
    ["Order type", orderType],
    ["Quantity", quantity],
    ["Estimated price", formatCurrency(price)],
    ["Estimated total", formatCurrency(total)],
  ];

  const handleSubmit = (e) => {
    e.preventDefault();

    if (validOrder) {
      setReview(true);
    }
  };

  return (
    <DashboardLayout>
      <Link
        to={`/market/${stock.symbol}`}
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

      <div className="row g-3">

        {/* Order Form */}
        <div className="col-xl-7">
          <section className="dashboard-card">
            <h3 className="dashboard-card-heading">
              {stock.symbol}
            </h3>

            <p className="dashboard-card-subtitle">
              {stock.exchange} · {formatCurrency(stock.price)}
              {" · Sample data"}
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
                  } ${side !== item ? "opacity-50" : ""}`}
                  aria-pressed={side === item}
                  onClick={() => {
                    setSearchParams({ side: item });
                    setReview(false);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSubmit}
              onChange={() => setReview(false)}
            >
              <div className="auth-form-group">
                <label htmlFor="orderType">Order type</label>

                <select
                  id="orderType"
                  className="form-select auth-input"
                  value={orderType}
                  onChange={(e) =>
                    setOrderType(e.target.value)
                  }
                >
                  <option value="Market">Market order</option>
                  <option value="Limit">Limit order</option>
                </select>
              </div>

              <div className="auth-form-group">
                <label htmlFor="quantity">Quantity</label>

                <input
                  type="number"
                  id="quantity"
                  className="form-control auth-input"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </div>

              {orderType === "Limit" && (
                <div className="auth-form-group">
                  <label htmlFor="limitPrice">Limit price</label>

                  <input
                    type="number"
                    id="limitPrice"
                    className="form-control auth-input"
                    min="0.01"
                    step="0.01"
                    value={limitPrice}
                    onChange={(e) =>
                      setLimitPrice(e.target.value)
                    }
                    required
                  />
                </div>
              )}

              <p className="dashboard-card-subtitle mb-2">
                Estimated order value
              </p>

              <h3 className="stock-details-price mb-3">
                {Number.isFinite(total) && total >= 0
                  ? formatCurrency(total)
                  : "—"}
              </h3>

              <p className="dashboard-card-subtitle">
                Demo virtual balance:{" "}
                {formatCurrency(virtualBalance)}
              </p>

              {insufficientFunds && (
                <p className="text-danger small" role="alert">
                  Insufficient virtual funds.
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
                  {side} · {stock.symbol}
                </h6>

                <div className="order-summary">
                  {summary.map(([label, value]) => (
                    <div className="order-summary-row" key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn-dark w-100"
                  disabled
                >
                  Confirm simulated order
                </button>

                <p className="dashboard-card-subtitle mt-3 mb-0">
                  Order execution and holdings validation
                  require backend integration.
                </p>
              </>
            ) : (
              <p className="dashboard-card-subtitle mt-4">
                Enter your order details and click Review order.
              </p>
            )}
          </section>
        </div>

      </div>
    </DashboardLayout>
  );
}

export default OrderWindow;
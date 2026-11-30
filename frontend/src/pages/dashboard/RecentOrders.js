import React from "react";
import { Link } from "react-router-dom";

function RecentOrders({
  orders = [],
  loading = false,
  error = "",
  onRetry,
}) {
  // Display latest three completed orders

  const recentOrders = orders
    .filter((order) => order.status === "FILLED")
    .slice(0, 3);

  return (
    <section className="dashboard-card recent-orders">

      {/* Section Header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h3 className="dashboard-card-heading">
          Recent simulated orders
        </h3>

        <Link
          to="/orders"
          className="auth-link small"
        >
          View all
          <i
            className="fa-solid fa-arrow-right ms-2"
            aria-hidden="true"
          />
        </Link>

      </div>

      <p className="dashboard-card-subtitle">
        Your latest completed paper trades
      </p>

      {/* Loading State */}

      {loading ? (

        <div className="text-center py-4">

          <div
            className="spinner-border spinner-border-sm text-success"
            role="status"
          >
            <span className="visually-hidden">
              Loading...
            </span>
          </div>

          <p className="dashboard-card-subtitle mt-3">
            Loading recent orders...
          </p>

        </div>

      ) : error ? (

        /* Error State */

        <div className="alert alert-warning small">

          <p className="mb-2">
            {error}
          </p>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={onRetry}
          >
            Try again
          </button>

        </div>

      ) : (

        /* Recent Orders Table */

        <div className="table-responsive">

          <table className="table table-borderless align-middle orders-table">

            <thead>
              <tr>

                <th scope="col">Symbol</th>

                <th scope="col">Side / Qty</th>

                <th scope="col">Status</th>

              </tr>
            </thead>

            <tbody>

              {recentOrders.map(
                ({
                  _id,
                  symbol,
                  exchange,
                  side,
                  quantity,
                }) => (
                  <tr key={_id}>

                    {/* Stock Symbol */}

                    <td>

                      <Link
                        to={`/market/${symbol}`}
                        className="fw-semibold text-dark"
                      >
                        {symbol}
                      </Link>

                      <small className="d-block text-muted">
                        {exchange}
                      </small>

                    </td>

                    {/* Order Side and Quantity */}

                    <td>

                      <span
                        className={
                          side === "BUY"
                            ? "positive"
                            : "negative"
                        }
                      >
                        {side}
                      </span>

                      {" · "}{quantity}

                    </td>

                    {/* Order Status */}

                    <td>

                      <span className="order-status filled">
                        Filled
                      </span>

                    </td>

                  </tr>
                )
              )}

              {/* Empty State */}

              {recentOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="text-center py-4"
                  >

                    <i
                      className="fa-solid fa-file-invoice fs-2 text-secondary mb-3"
                      aria-hidden="true"
                    />

                    <h6>No recent orders</h6>

                    <p className="dashboard-card-subtitle">
                      Your completed BUY and SELL orders
                      will appear here.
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

    </section>
  );
}

export default RecentOrders;
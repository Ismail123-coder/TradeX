import React from "react";
import orders from "../orders/orderData";


function RecentOrders() {
  return (
    <section className="dashboard-card recent-orders">

      <h3 className="dashboard-card-heading">
        Recent simulated orders
      </h3>

      <p className="dashboard-card-subtitle">
        Sample orders · Demo only
      </p>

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
           {orders.slice(0, 3).map(({ id, symbol, side, quantity, status }) => (
              <tr key={id}>
                <td className="fw-semibold">{symbol}</td>

                <td>{side} · {quantity}</td>

                <td>
                  <span
                    className={`order-status ${status.toLowerCase()}`}
                  >
                    {status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </section>
  );
}

export default RecentOrders;
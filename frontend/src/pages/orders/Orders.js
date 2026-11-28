import React, { useState } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import orders from "./orderData";

const tabs = ["Open orders", "Order history", "Tradebook"];

const activeStatuses = ["Open", "Pending", "Partially filled"];

const columns = [
  "Order ID",
  "Symbol",
  "Side / Qty",
  "Type",
  "Execution price",
  "Date",
  "Status",
];

function Orders() {
  const [activeTab, setActiveTab] = useState("Order history");

  const filteredOrders = orders.filter((order) => {
    if (activeTab === "Open orders") {
      return activeStatuses.includes(order.status);
    }

    if (activeTab === "Tradebook") {
      return order.status === "Filled";
    }

    return true;
  });

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        Orders & tradebook
      </h2>

      <p className="dashboard-subtitle">
        Monitor your simulated orders and trade history.
      </p>

      {/* Order Tabs */}
      <div className="market-filters">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            className={activeTab === tab ? "active" : ""}
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          {activeTab} ({filteredOrders.length})
        </h3>

        <p className="dashboard-card-subtitle">
          Sample orders · Demo only
        </p>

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
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td className="fw-semibold">{order.id}</td>

                  <td>
                    <Link
                      to={`/market/${order.symbol}`}
                      className="text-dark fw-semibold"
                    >
                      {order.symbol}
                    </Link>
                  </td>

                  <td>
                    <span
                      className={
                        order.side === "BUY" ? "positive" : "negative"
                      }
                    >
                      {order.side}
                    </span>
                    {" · "}{order.quantity}
                  </td>

                  <td>{order.type}</td>

                  <td>
                    {order.price === null
                      ? "—"
                      : order.price.toLocaleString("en-IN", {
                          style: "currency",
                          currency: "INR",
                        })}
                  </td>

                  <td>{order.date}</td>

                  <td>
                    <span
                      className={`order-status ${order.status
                        .toLowerCase()
                        .replaceAll(" ", "-")}`}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center py-4"
                  >
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order States */}
      <section className="dashboard-card order-state-note mt-3">
        <h3 className="dashboard-card-heading">
          Order states
        </h3>

        <p className="dashboard-card-subtitle mb-0">
          Pending · Open · Partially filled · Filled ·
          Rejected · Cancelled
        </p>
      </section>
    </DashboardLayout>
  );
}

export default Orders;
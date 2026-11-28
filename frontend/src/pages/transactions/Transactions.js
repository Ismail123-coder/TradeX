import React, { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import fundsData from "../funds/fundsData";

const transactions = [
  {
    id: "DEMO-001",
    description: "Initial virtual capital",
    type: "Credit",
    amount: fundsData.initialBalance,
    date: null,
  },
];

const filters = ["All transactions", "Credits", "Debits"];

const columns = [
  "Transaction ID",
  "Description",
  "Type",
  "Amount",
  "Balance",
  "Date",
];

const formatCurrency = (value) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

function Transactions() {
  const [activeFilter, setActiveFilter] =
    useState("All transactions");

  let balance = 0;

  const ledger = transactions.map((transaction) => {
    balance +=
      transaction.type === "Credit"
        ? transaction.amount
        : -transaction.amount;

    return { ...transaction, balance };
  });

  const totalCredits = transactions
    .filter((item) => item.type === "Credit")
    .reduce((total, item) => total + item.amount, 0);

  const totalDebits = transactions
    .filter((item) => item.type === "Debit")
    .reduce((total, item) => total + item.amount, 0);

  const summary = [
    {
      title: "TOTAL CREDITS",
      value: totalCredits,
    },
    {
      title: "TOTAL DEBITS",
      value: totalDebits,
    },
    {
      title: "CURRENT BALANCE",
      value: balance,
    },
  ];

  const filteredTransactions = ledger
    .filter((item) => {
      if (activeFilter === "Credits") {
        return item.type === "Credit";
      }

      if (activeFilter === "Debits") {
        return item.type === "Debit";
      }

      return true;
    })
    .reverse();

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        Transactions
      </h2>

      <p className="dashboard-subtitle">
        Track your virtual account activity.
      </p>

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />
        Paper trading · All transactions are simulated.
      </div>

      {/* Transaction Summary */}
      <div className="row g-3 mb-4">
        {summary.map(({ title, value }) => (
          <div className="col-md-4" key={title}>
            <div className="portfolio-card">
              <p className="portfolio-label">{title}</p>

              <h3>{formatCurrency(value)}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Transaction Filters */}
      <div className="market-filters">
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            className={activeFilter === filter ? "active" : ""}
            aria-pressed={activeFilter === filter}
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Transaction History */}
      <section className="dashboard-card">
        <h3 className="dashboard-card-heading">
          Transaction history ({filteredTransactions.length})
        </h3>

        <p className="dashboard-card-subtitle">
          Virtual transactions · Demo account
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
              {filteredTransactions.map((item) => (
                <tr key={item.id}>
                  <td className="fw-semibold">{item.id}</td>

                  <td>{item.description}</td>

                  <td>
                    <span
                      className={
                        item.type === "Credit"
                          ? "positive"
                          : "negative"
                      }
                    >
                      {item.type}
                    </span>
                  </td>

                  <td>
                    <span
                      className={
                        item.type === "Credit"
                          ? "positive"
                          : "negative"
                      }
                    >
                      {item.type === "Credit" ? "+" : "-"}
                      {formatCurrency(item.amount)}
                    </span>
                  </td>

                  <td>{formatCurrency(item.balance)}</td>

                  <td>{item.date || "—"}</td>
                </tr>
              ))}

              {filteredTransactions.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center py-4"
                  >
                    No transactions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default Transactions;
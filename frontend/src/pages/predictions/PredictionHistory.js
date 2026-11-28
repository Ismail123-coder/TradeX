import React from "react";

const columns = [
  "Symbol",
  "Forecast date",
  "Horizon",
  "Estimated close",
  "Actual close",
  "Direction",
  "Model",
  "Outcome",
];

function PredictionHistory() {
  return (
    <section className="dashboard-card">
      <h3 className="dashboard-card-heading">
        Prediction history
      </h3>

      <p className="dashboard-card-subtitle">
        Track previous forecasts and their actual outcomes.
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
            <tr>
              <td
                colSpan={columns.length}
                className="text-center py-5"
              >
                <i
                  className="fa-solid fa-clock-rotate-left fa-2x mb-3 text-muted"
                  aria-hidden="true"
                />

                <p className="mb-1">
                  No predictions available yet.
                </p>

                <small className="text-muted">
                  Prediction history will appear after ML integration.
                </small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default PredictionHistory;
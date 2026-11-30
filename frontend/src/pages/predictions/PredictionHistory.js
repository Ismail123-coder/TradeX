import React from "react";

const columns = [
  "Symbol",
  "Forecast generated",
  "Market data date",
  "Horizon",
  "Estimated close",
  "Actual close",
  "Direction",
  "Model",
  "Outcome",
];

const formatCurrency = (value) => {
  if (!Number.isFinite(value)) return "—";

  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return (
    date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
};

function PredictionHistory({
  predictions = [],
  loading = false,
  error = "",
  onRetry,
}) {
  // Convert stock predictions into individual forecast records

  const records = predictions.flatMap((stock) =>
    (stock.forecasts || []).map((forecast) => ({
      id: `${stock.symbol}-${forecast.horizon}`,
      symbol: stock.symbol,
      company: stock.company,
      generatedAt: stock.generatedAt,
      asOfDate: stock.asOfDate,
      horizon: forecast.horizon,
      predictedPrice: forecast.predictedPrice,
      direction: forecast.direction,
      returnModel: forecast.returnModel,
      directionModel: forecast.directionModel,
    }))
  );

  return (
    <section className="dashboard-card">

      {/* Section heading */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h3 className="dashboard-card-heading">
          Prediction history
        </h3>

        <span className="badge bg-secondary">
          Latest snapshot
        </span>

      </div>

      <p className="dashboard-card-subtitle">
        View the latest generated forecasts for supported stocks.
      </p>

      <div className="paper-trading-banner mb-3">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Persistent prediction history and actual outcome
        tracking are not enabled yet. Only the latest
        forecast snapshot is displayed.
      </div>

      {/* Error state */}

      {!loading && error && (

        <div className="alert alert-warning">

          {error}

          {onRetry && (
            <button
              type="button"
              className="btn btn-sm btn-outline-dark ms-3"
              onClick={onRetry}
            >
              Try again
            </button>
          )}

        </div>

      )}

      {/* Prediction table */}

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

            {/* Loading state */}

            {loading && (

              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-5"
                >

                  <div
                    className="spinner-border spinner-border-sm me-2"
                    aria-hidden="true"
                  />

                  Loading forecast records...

                </td>
              </tr>

            )}

            {/* Empty state */}

            {!loading &&
              !error &&
              records.length === 0 && (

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
                      Forecast records will appear when
                      the ML service provides predictions.
                    </small>

                  </td>
                </tr>

              )}

            {/* Unavailable records */}

            {!loading && error && (

              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-4 text-muted"
                >
                  Forecast records are currently unavailable.
                </td>
              </tr>

            )}

            {/* Actual forecast records */}

            {!loading && !error && records.map((record) => (

              <tr key={record.id}>

                {/* Stock */}

                <td>

                  <strong>{record.symbol}</strong>

                  <div className="small text-muted">
                    {record.company}
                  </div>

                </td>

                {/* Forecast generation date */}

                <td>
                  {formatDateTime(record.generatedAt)}
                </td>

                {/* Market reference date */}

                <td>
                  {record.asOfDate || "—"}
                </td>

                {/* Prediction horizon */}

                <td>
                  {record.horizon}{" "}
                  {record.horizon === 1 ? "Day" : "Days"}
                </td>

                {/* Predicted price */}

                <td>
                  <strong>
                    {formatCurrency(record.predictedPrice)}
                  </strong>
                </td>

                {/* Actual price */}

                <td className="text-muted">
                  —
                </td>

                {/* Predicted direction */}

                <td>

                  <span
                    className={
                      record.direction === "UP"
                        ? "text-success fw-semibold"
                        : record.direction === "NON-UP"
                        ? "text-danger fw-semibold"
                        : "text-muted"
                    }
                  >

                    {record.direction === "UP"
                      ? "UP"
                      : record.direction === "NON-UP"
                      ? "NON-UP"
                      : "Unavailable"}

                  </span>

                </td>

                {/* Selected models */}

                <td>

                  <div>
                    {record.returnModel || "—"}
                  </div>

                  <small className="text-muted">
                    Direction: {record.directionModel || "—"}
                  </small>

                </td>

                {/* Evaluation outcome */}

                <td>
                  <span className="badge bg-light text-dark border">
                    Not evaluated
                  </span>
                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      {/* Record summary */}

      {!loading && !error && records.length > 0 && (

        <p className="dashboard-card-subtitle mt-3 mb-2">
          Showing {records.length} forecast records from
          the latest historical data snapshot.
        </p>

      )}

      <p className="dashboard-card-subtitle mb-0">

        Estimated closing prices are model-implied values.
        Actual outcomes require separately collected
        market data and verified forecast evaluation.

      </p>

    </section>
  );
}

export default PredictionHistory;
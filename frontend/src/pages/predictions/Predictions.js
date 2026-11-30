import React, { useState } from "react";

import DashboardLayout from "../../components/DashboardLayout";
import AIPredictionPreview from "../dashboard/AIPredictionPreview";
import ModelPerformance from "./ModelPerformance";
import PredictionHistory from "./PredictionHistory";

import usePredictions from "../../hooks/usePredictions";

const formatCurrency = (value) => {
  if (!Number.isFinite(value)) {
    return "Unavailable";
  }

  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
};

const formatDateTime = (value) => {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return (
    date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
};

function Predictions() {
  const [symbol, setSymbol] = useState("RELIANCE");

  const {
    predictions,
    models,
    loading,
    modelsLoading,
    refreshing,
    modelsRefreshing,
    error,
    modelsError,
    refreshError,
    modelsRefreshError,
    lastFetchedAt,
    modelVersion,
    generatedAt,
    unavailableSymbols,
    disclaimer,
    refresh,
  } = usePredictions({
    includeModels: true,
  });

  const stock =
    predictions.find(
      (item) => item.symbol === symbol
    ) || predictions[0] || null;

  const selectedSymbol = stock?.symbol || "";

  const isFetching =
    loading ||
    modelsLoading ||
    refreshing ||
    modelsRefreshing;

  // Calendar-age warning, not exchange-calendar validation

  const isOldSnapshot =
    Number.isFinite(stock?.dataAgeDays) &&
    stock.dataAgeDays >= 4;

  return (
    <DashboardLayout>

      {/* Page heading */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-2">

        <h2 className="dashboard-heading mb-0">
          AI Predictions
        </h2>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={refresh}
          disabled={isFetching}
        >
          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          {isFetching
            ? "Refreshing..."
            : "Refresh predictions"}
        </button>

      </div>

      <p className="dashboard-subtitle">
        Explore AI-assisted stock market forecasts.
      </p>

      {/* Automatic refresh information */}

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">

        <small className="text-muted">
          <i
            className="fa-solid fa-clock me-2"
            aria-hidden="true"
          />

          Automatic refresh every 5 minutes
        </small>

        <small className="text-muted">
          Last API check: {formatDateTime(lastFetchedAt)}
        </small>

      </div>

      {/* Risk disclosure */}

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        AI forecasts are estimates, not guaranteed returns
        or personalized investment advice. Forecasts use
        historical completed-session data, not live
        intraday prices.
      </div>

      {/* Background refresh warning */}

      {refreshError && (
        <div className="alert alert-warning mb-3">
          <strong>Prediction refresh failed.</strong>{" "}
          Showing the last successfully retrieved forecasts.

          <div className="small mt-1">
            {refreshError}
          </div>

          <button
            type="button"
            className="btn btn-sm btn-outline-dark mt-2"
            onClick={refresh}
            disabled={isFetching}
          >
            Try again
          </button>
        </div>
      )}

      {/* Model refresh warning */}

      {modelsRefreshError && (
        <div className="alert alert-warning mb-3">
          Model performance refresh failed.
          Showing previously retrieved evaluation results.
        </div>
      )}

      {/* Older market snapshot warning */}

      {!loading && !error && isOldSnapshot && (
        <div className="alert alert-warning mb-3">
          Market data is {stock.dataAgeDays} calendar
          days old. Check the reference date before using
          this forecast. Weekends and market holidays may
          contribute to the data age.
        </div>
      )}

      {/* Initial loading state */}

      {loading && (
        <div
          className="dashboard-card text-center mb-4"
          role="status"
        >
          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading AI predictions...
        </div>
      )}

      {/* Initial error state */}

      {!loading && error && (
        <div className="alert alert-danger mb-4">
          {error}

          <button
            type="button"
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={refresh}
            disabled={isFetching}
          >
            Try again
          </button>
        </div>
      )}

      {/* Unavailable stocks */}

      {!loading &&
        !error &&
        unavailableSymbols.length > 0 && (
          <div className="alert alert-warning mb-4">
            Predictions unavailable for:{" "}
            {unavailableSymbols.join(", ")}
          </div>
        )}

      {/* Empty state */}

      {!loading &&
        !error &&
        predictions.length === 0 && (
          <section className="dashboard-card mb-4">
            No stock predictions are currently available.
          </section>
        )}

      {/* Stock selection and forecast */}

      {!loading && !error && stock && (
        <div className="row g-3 mb-4">

          <div className="col-lg-5">
            <section className="dashboard-card">

              <h3 className="dashboard-card-heading">
                Select stock
              </h3>

              <div className="auth-form-group">

                <label htmlFor="predictionStock">
                  Stock symbol
                </label>

                <select
                  id="predictionStock"
                  className="form-select auth-input"
                  value={selectedSymbol}
                  onChange={(e) =>
                    setSymbol(e.target.value)
                  }
                >
                  {predictions.map((item) => (
                    <option
                      key={item.symbol}
                      value={item.symbol}
                    >
                      {item.symbol} - {item.company}
                    </option>
                  ))}
                </select>

              </div>

              <h3 className="stock-details-price">
                {formatCurrency(stock.referencePrice)}
              </h3>

              <p className="dashboard-card-subtitle mt-2">
                Reference closing price · Historical snapshot
              </p>

              <p className="dashboard-subtitle">
                {stock.company} · {stock.exchange}
              </p>

              <div className="border-top pt-3 mt-3">

                <p className="dashboard-card-subtitle mb-2">
                  <strong>Market data date:</strong>{" "}
                  {stock.asOfDate || "Unavailable"}
                </p>

                <p className="dashboard-card-subtitle mb-2">
                  <strong>Data age:</strong>{" "}

                  {Number.isFinite(stock.dataAgeDays)
                    ? `${stock.dataAgeDays} calendar days`
                    : "Unavailable"}
                </p>

                <p className="dashboard-card-subtitle mb-0">
                  <strong>Prediction generated:</strong>{" "}

                  {formatDateTime(
                    stock.generatedAt || generatedAt
                  )}
                </p>

              </div>

            </section>
          </div>

          {/* AI forecast component */}

          <div className="col-lg-7">

            <AIPredictionPreview
              symbol={selectedSymbol}
              prediction={stock}
              showDetails
            />

          </div>

        </div>
      )}

      {/* Model version */}

      {!loading && !error && modelVersion && (
        <div
          className="dashboard-card-subtitle mb-4"
          style={{ overflowWrap: "anywhere" }}
        >
          <i
            className="fa-solid fa-brain me-2"
            aria-hidden="true"
          />

          Model version: {modelVersion}
        </div>
      )}

      {/* Model performance */}

      <ModelPerformance
        models={models}
        loading={modelsLoading}
        error={modelsError}
        onRetry={refresh}
      />

      {/* Latest forecast records */}

      <PredictionHistory
        predictions={predictions}
        loading={loading}
        error={error}
        onRetry={refresh}
      />

      {/* API disclaimer */}

      {!loading && !error && disclaimer && (
        <p className="dashboard-card-subtitle mt-4 mb-0">
          {disclaimer}
        </p>
      )}

    </DashboardLayout>
  );
}

export default Predictions;
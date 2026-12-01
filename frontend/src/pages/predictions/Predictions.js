import React, { useState } from "react";

import DashboardLayout from "../../components/DashboardLayout";

import AIPredictionPreview from "../dashboard/AIPredictionPreview";

import ModelPerformance from "./ModelPerformance";
import ForecastPerformance from "./ForecastPerformance";
import PredictionHistory from "./PredictionHistory";

import usePredictions from "../../hooks/usePredictions";

import AI_BRANDING from "../../config/aiBranding";

// Formatting helpers

const formatCurrency = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

const formatDateTime = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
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
    unavailableSymbols,
    generatedAt,
    disclaimer,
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
    refresh,
  } = usePredictions();

  const availablePredictions = Array.isArray(predictions)
    ? predictions
    : [];

  const stock =
    availablePredictions.find(
      (item) => item.symbol === symbol
    ) ||
    availablePredictions[0] ||
    null;

  const selectedSymbol = stock?.symbol || symbol;

  const isFetching =
    loading ||
    modelsLoading ||
    refreshing ||
    modelsRefreshing;

  const isOldSnapshot =
    Number.isFinite(stock?.dataAgeDays) &&
    stock.dataAgeDays >= 4;

  return (
    <DashboardLayout>

      {/* TradeX Intelligence page header */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">

        <div className="d-flex align-items-center gap-3">

          {/* TradeX brand logo */}

          <div
            className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
            style={{
              width: "56px",
              height: "56px",
              backgroundColor: "#171a20",
            }}
          >
            <i
              className="fa-solid fa-diamond"
              style={{
                fontSize: "30px",
                color: "#F3C9A5",
              }}
              aria-hidden="true"
            />
          </div>

          <div>

            <div className="d-flex align-items-center flex-wrap gap-2">

              <h2 className="mb-0">
                {AI_BRANDING.name}
              </h2>

              <span className="badge bg-light text-dark border">
                {AI_BRANDING.shortName}{" "}
                {AI_BRANDING.version}
              </span>

            </div>

            <p className="text-muted mt-1 mb-0">
              {AI_BRANDING.tagline}
            </p>

          </div>

        </div>

        {/* Refresh button */}

        <button
          type="button"
          className="btn btn-outline-secondary"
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

      {/* API status information */}

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">

        <small className="text-muted">
          <i
            className="fa-solid fa-clock me-2"
            aria-hidden="true"
          />

          Automatic forecast check every 5 minutes
        </small>

        <small className="text-muted">
          Last successful API check:{" "}
          {formatDateTime(lastFetchedAt)}
        </small>

      </div>

      {/* Risk disclaimer */}

      <div className="paper-trading-banner mb-4">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        {AI_BRANDING.name} provides experimental
        market forecasts based on historical data.
        Forecasts are intended for educational
        and paper trading purposes only.

      </div>

      {/* Background refresh failure */}

      {refreshError && (
        <div className="alert alert-warning">
          Forecast refresh failed. Showing the last
          successfully retrieved predictions.
        </div>
      )}

      {/* Older market snapshot */}

      {isOldSnapshot && (
        <div className="alert alert-warning">
          The selected forecast uses market data from{" "}
          {stock.asOfDate}. Reference data is{" "}
          {stock.dataAgeDays} calendar days old.
        </div>
      )}

      {/* Unavailable stock predictions */}

      {Array.isArray(unavailableSymbols) &&
        unavailableSymbols.length > 0 && (

          <div className="alert alert-warning small">

            Forecasts temporarily unavailable for:{" "}

            {unavailableSymbols.join(", ")}

          </div>

        )}

      {/* Loading state */}

      {loading && !stock && (
        <section className="dashboard-card mb-4">

          <div className="text-center py-5">

            <div
              className="spinner-border spinner-border-sm me-2"
              aria-hidden="true"
            />

            Loading TradeX Intelligence forecasts...

          </div>

        </section>
      )}

      {/* Error state */}

      {!loading && error && !stock && (
        <div className="alert alert-danger mb-4">

          {error}

          <button
            type="button"
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={refresh}
          >
            Try again
          </button>

        </div>
      )}

      {/* Empty forecast state */}

      {!loading && !error && !stock && (
        <section className="dashboard-card mb-4">

          <div className="text-center py-5">

            <i
              className="fa-solid fa-chart-line fa-2x text-muted mb-3"
              aria-hidden="true"
            />

            <p className="text-muted mb-0">
              AI forecasts are currently unavailable.
            </p>

          </div>

        </section>
      )}

      {/* Stock information and AI forecast */}

      {stock && (
        <div className="row g-3 mb-4">

          {/* Stock selection */}

          <div className="col-lg-5">

            <section className="dashboard-card h-100">

              <h3 className="dashboard-card-heading">
                Market overview
              </h3>

              <p className="dashboard-card-subtitle">
                Select a supported stock to explore
                its AI-powered market forecast.
              </p>

              <div className="mb-4">

                <label
                  htmlFor="predictionStock"
                  className="form-label"
                >
                  Select stock
                </label>

                <select
                  id="predictionStock"
                  className="form-select auth-input"
                  value={selectedSymbol}
                  onChange={(event) =>
                    setSymbol(event.target.value)
                  }
                >

                  {availablePredictions.map((item) => (
                    <option
                      key={item.symbol}
                      value={item.symbol}
                    >
                      {item.symbol} — {item.company}
                    </option>
                  ))}

                </select>

              </div>

              {/* Selected stock information */}

              <div className="border rounded-3 p-3 mb-4">

                <div className="d-flex justify-content-between align-items-center gap-2">

                  <strong className="fs-5">
                    {stock.symbol}
                  </strong>

                  <span className="badge bg-light text-dark border">
                    {stock.exchange || "NSE"}
                  </span>

                </div>

                <p className="small text-muted mt-1 mb-3">
                  {stock.company}
                </p>

                <small className="text-muted">
                  Reference close
                </small>

                <h2 className="mt-1 mb-0">
                  {formatCurrency(stock.referencePrice)}
                </h2>

              </div>

              {/* Historical data details */}

              <div className="d-flex justify-content-between gap-3 border-bottom py-3">

                <small className="text-muted">
                  Market reference date
                </small>

                <small className="fw-semibold">
                  {stock.asOfDate || "—"}
                </small>

              </div>

              <div className="d-flex justify-content-between gap-3 border-bottom py-3">

                <small className="text-muted">
                  Market data age
                </small>

                <small className="fw-semibold">
                  {Number.isFinite(stock.dataAgeDays)
                    ? `${stock.dataAgeDays} calendar days`
                    : "—"}
                </small>

              </div>

              <div className="d-flex justify-content-between gap-3 border-bottom py-3">

                <small className="text-muted">
                  Forecast generated
                </small>

                <small className="text-end">
                  {formatDateTime(
                    stock.generatedAt || generatedAt
                  )}
                </small>

              </div>

              <div className="d-flex justify-content-between gap-3 py-3">

                <small className="text-muted">
                  Data status
                </small>

                <small className="fw-semibold">
                  Historical snapshot
                </small>

              </div>

              <div className="paper-trading-banner mt-3">

                <i
                  className="fa-solid fa-circle-info me-2"
                  aria-hidden="true"
                />

                AI forecasts use completed historical
                market sessions, not live executable
                market prices.

              </div>

            </section>

          </div>

          {/* TradeX Intelligence prediction card */}

          <div className="col-lg-7">

            <AIPredictionPreview
              symbol={selectedSymbol}
              prediction={stock}
              showDetails
            />

          </div>

        </div>
      )}

      {/* Historical holdout performance */}

      <div className="mb-4">

        <ModelPerformance
          models={models}
          loading={modelsLoading}
          error={modelsError || modelsRefreshError}
          onRetry={refresh}
        />

      </div>

      {/* Actual stored forecast performance */}

      <div className="mb-4">

        <ForecastPerformance />

      </div>

      {/* Persistent prediction history */}

      <div className="mb-4">

        <PredictionHistory />

      </div>

      {/* Page footer */}

      <div className="text-center py-4">

        <div className="d-flex align-items-center justify-content-center gap-2 mb-2">

          <i
            className="fa-solid fa-diamond"
            style={{
              color: "#C69C75",
              fontSize: "20px",
            }}
            aria-hidden="true"
          />

          <strong>
            Powered by {AI_BRANDING.name}
          </strong>

        </div>

        <p className="small text-muted mb-2">
          {AI_BRANDING.tagline}
        </p>

        <p className="small text-muted mb-0">
          {disclaimer ||
            "AI forecasts are experimental estimates and do not guarantee future market performance."}
        </p>

      </div>

    </DashboardLayout>
  );
}

export default Predictions;
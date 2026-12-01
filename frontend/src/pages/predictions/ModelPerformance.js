import React, { useState } from "react";
import AI_BRANDING from "../../config/aiBranding";

// Formatting helpers

const formatPercentage = (value) =>
  Number.isFinite(value)
    ? `${(value * 100).toFixed(2)}%`
    : "—";

const formatError = (value) =>
  Number.isFinite(value)
    ? `${value.toFixed(2)} pp`
    : "—";

const formatNumber = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN")
    : "—";

// Reusable metric card

function MetricCard({ label, value }) {
  return (
    <div className="col-xl-6 col-sm-6">
      <div className="border rounded-3 p-3 h-100">

        <small className="text-muted">
          {label}
        </small>

        <h4 className="mt-2 mb-0">
          {value}
        </h4>

      </div>
    </div>
  );
}

// Evaluation information

function EvaluationInfo({ model }) {
  if (!model) return null;

  return (
    <div className="border-top mt-3 pt-3">

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-2">

        <small className="text-muted">
          Training samples
        </small>

        <small>
          {formatNumber(model.trainingRows)}
        </small>

      </div>

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-2">

        <small className="text-muted">
          Evaluation samples
        </small>

        <small>
          {formatNumber(model.holdoutMetrics?.Samples)}
        </small>

      </div>

      <div className="d-flex justify-content-between flex-wrap gap-2">

        <small className="text-muted">
          Training period
        </small>

        <small>
          {model.trainingStart || "—"}
          {" to "}
          {model.trainingEnd || "—"}
        </small>

      </div>

    </div>
  );
}

// Main performance component

function ModelPerformance({
  models = [],
  loading = false,
  error = "",
  onRetry,
}) {
  const [horizon, setHorizon] = useState(1);

  const availableModels = Array.isArray(models)
    ? models
    : [];

  // Select relevant forecasting models

  const returnModel = availableModels.find(
    (model) =>
      model.task === "Regression" &&
      model.horizon === horizon
  );

  const directionModel = availableModels.find(
    (model) =>
      model.task === "Classification" &&
      model.horizon === horizon
  );

  const returnMetrics =
    returnModel?.holdoutMetrics || {};

  const directionMetrics =
    directionModel?.holdoutMetrics || {};

  const hasPerformance =
    Boolean(returnModel || directionModel);

  return (
    <section className="dashboard-card">

      {/* TradeX Intelligence branding */}

      <div className="d-flex align-items-center flex-wrap gap-3 mb-3">

        <div
          className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
          style={{
            width: "48px",
            height: "48px",
            backgroundColor: "#171a20",
          }}
        >

          <i
            className="fa-solid fa-diamond"
            style={{
              fontSize: "26px",
              color: "#F3C9A5",
            }}
            aria-hidden="true"
          />

        </div>

        <div className="flex-grow-1">

          <h3 className="dashboard-card-heading mb-1">
            {AI_BRANDING.name} Performance
          </h3>

          <small className="text-muted">
            Historical model evaluation
          </small>

        </div>

        {onRetry && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={onRetry}
            disabled={loading}
          >

            <i
              className="fa-solid fa-rotate me-2"
              aria-hidden="true"
            />

            Refresh

          </button>
        )}

      </div>

      <p className="dashboard-card-subtitle">
        Explore historical forecasting performance
        across supported Indian equities.
      </p>

      {/* Forecast horizon selection */}

      <div className="d-flex gap-2 mb-4">

        {[1, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={
              horizon === value
                ? "btn btn-dark btn-sm"
                : "btn btn-outline-secondary btn-sm"
            }
            aria-pressed={horizon === value}
            onClick={() => setHorizon(value)}
          >
            {value === 1 ? "1 Day" : "5 Days"}
          </button>
        ))}

      </div>

      {/* Loading state */}

      {loading && !hasPerformance && (
        <div className="text-center py-5">

          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading performance metrics...

        </div>
      )}

      {/* Error state */}

      {error && (
        <div
          className={
            hasPerformance
              ? "alert alert-warning"
              : "alert alert-danger"
          }
          role="alert"
        >
          {error}

          {hasPerformance && (
            <div className="small mt-1">
              Showing previously retrieved metrics.
            </div>
          )}

          {onRetry && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm ms-3"
              onClick={onRetry}
              disabled={loading}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {/* Empty state */}

      {!loading && !error && !hasPerformance && (
        <div className="text-center py-5">

          <i
            className="fa-solid fa-chart-line fa-2x text-muted mb-3"
            aria-hidden="true"
          />

          <p className="text-muted mb-0">
            Historical performance metrics are
            currently unavailable.
          </p>

        </div>
      )}

      {/* Performance sections */}

      {hasPerformance && (
        <div className="row g-3">

          {/* Return forecasting */}

          <div className="col-lg-6">

            <div className="border rounded-3 p-3 h-100">

              <h5 className="mb-1">

                <i
                  className="fa-solid fa-chart-line me-2"
                  aria-hidden="true"
                />

                Return forecasting

              </h5>

              <p className="small text-muted mb-3">
                Measures expected market return
                prediction performance.
              </p>

              {returnModel ? (
                <>
                  <div className="row g-3">

                    <MetricCard
                      label="Mean Absolute Error"
                      value={formatError(
                        returnMetrics.MAE
                      )}
                    />

                    <MetricCard
                      label="Root Mean Squared Error"
                      value={formatError(
                        returnMetrics.RMSE
                      )}
                    />

                    <MetricCard
                      label="Directional accuracy"
                      value={formatPercentage(
                        returnMetrics.DirectionalAccuracy
                      )}
                    />

                    <MetricCard
                      label="Evaluation samples"
                      value={formatNumber(
                        returnMetrics.Samples
                      )}
                    />

                  </div>

                  <EvaluationInfo model={returnModel} />
                </>
              ) : (
                <p className="text-muted small">
                  Return forecasting metrics unavailable.
                </p>
              )}

            </div>

          </div>

          {/* Direction forecasting */}

          <div className="col-lg-6">

            <div className="border rounded-3 p-3 h-100">

              <h5 className="mb-1">

                <i
                  className="fa-solid fa-arrow-trend-up me-2"
                  aria-hidden="true"
                />

                Direction forecasting

              </h5>

              <p className="small text-muted mb-3">
                Measures upward and non-upward
                market direction predictions.
              </p>

              {directionModel ? (
                <>
                  <div className="row g-3">

                    <MetricCard
                      label="Accuracy"
                      value={formatPercentage(
                        directionMetrics.Accuracy
                      )}
                    />

                    <MetricCard
                      label="Precision"
                      value={formatPercentage(
                        directionMetrics.Precision
                      )}
                    />

                    <MetricCard
                      label="Recall"
                      value={formatPercentage(
                        directionMetrics.Recall
                      )}
                    />

                    <MetricCard
                      label="F1-score"
                      value={formatPercentage(
                        directionMetrics.F1Score
                      )}
                    />

                  </div>

                  <EvaluationInfo model={directionModel} />
                </>
              ) : (
                <p className="text-muted small">
                  Direction forecasting metrics unavailable.
                </p>
              )}

            </div>

          </div>

        </div>
      )}

      {/* Methodology and disclaimer */}

      <div className="paper-trading-banner mt-4">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Performance metrics are based on historical
        holdout evaluation across supported stocks.
        They do not guarantee future prediction
        accuracy or trading profitability.

      </div>

      {/* Branding footer */}

      <div className="border-top mt-3 pt-3">

        <small className="fw-semibold d-block">
          Powered by {AI_BRANDING.name}
        </small>

        <small className="text-muted">
          {AI_BRANDING.tagline}
        </small>

      </div>

    </section>
  );
}

export default ModelPerformance;
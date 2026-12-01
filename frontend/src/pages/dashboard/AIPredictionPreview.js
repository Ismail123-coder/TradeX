import React, { useState } from "react";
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

const formatPercentage = (value) =>
  Number.isFinite(value)
    ? `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
    : "—";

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

const getReturnClass = (value) => {
  if (!Number.isFinite(value)) return "text-muted";
  if (value > 0) return "text-success";
  if (value < 0) return "text-danger";

  return "text-muted";
};

// Reusable prediction card

function PredictionCard({
  symbol,
  prediction,
  showDetails = false,
  loading = false,
  refreshing = false,
  error = "",
  refreshError = "",
  onRetry,
}) {
  const [horizon, setHorizon] = useState(1);

  const forecast = prediction?.forecasts?.find(
    (item) => item.horizon === horizon
  );

  const probability = forecast?.probabilityUpPct;

  const hasProbability =
    Number.isFinite(probability) &&
    probability >= 0 &&
    probability <= 100;

  const isUp = forecast?.direction === "UP";

  const isNonUp = forecast?.direction === "NON-UP";

  const isOldSnapshot =
    Number.isFinite(prediction?.dataAgeDays) &&
    prediction.dataAgeDays >= 4;

  return (
    <section className="dashboard-card ai-preview">

      {/* TradeX Intelligence branding */}

      <div className="d-flex align-items-center gap-3 mb-3">

        <div
          className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
          style={{
            width: "48px",
            height: "48px",
            backgroundColor: "#252b26",
            color: "#ffffff",
          }}
        >
          <i
            className="fa-solid fa-diamond"
            style={{
              fontSize: "20px",
              color: "#F3C9A5",
            }}
            aria-hidden="true"
          />
        </div>

        <div className="flex-grow-1">
          <h3 className="dashboard-card-heading mb-1">
            {AI_BRANDING.name}
          </h3>

          <small className="text-muted">
            {AI_BRANDING.description}
          </small>
        </div>

        <span className="badge bg-light text-dark border">
          {AI_BRANDING.shortName} {AI_BRANDING.version}
        </span>

      </div>

      {/* Selected stock */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">

        <div>
          <strong>
            {prediction?.symbol || symbol}
          </strong>

          <small className="text-muted ms-2">
            NSE
          </small>

          {prediction?.company && (
            <div className="small text-muted">
              {prediction.company}
            </div>
          )}
        </div>

        {onRetry && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={loading || refreshing}
            onClick={onRetry}
            aria-label="Refresh AI prediction"
          >
            <i
              className="fa-solid fa-rotate me-1"
              aria-hidden="true"
            />

            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        )}

      </div>

      {/* Forecast horizon selection */}

      <div className="ai-horizon d-flex gap-2 mb-3">

        {[1, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={
              horizon === value
                ? "btn btn-dark btn-sm flex-fill"
                : "btn btn-outline-secondary btn-sm flex-fill"
            }
            aria-pressed={horizon === value}
            onClick={() => setHorizon(value)}
          >
            {value === 1 ? "1 Day" : "5 Days"}
          </button>
        ))}

      </div>

      {/* Loading state */}

      {loading && !prediction && (
        <div className="text-center py-4">

          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Generating forecast...

        </div>
      )}

      {/* Initial error */}

      {!loading && error && !prediction && (
        <div className="alert alert-danger small">

          {error}

          {onRetry && (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm d-block mt-2"
              onClick={onRetry}
            >
              Try again
            </button>
          )}

        </div>
      )}

      {/* Background refresh failure */}

      {prediction && refreshError && (
        <div className="alert alert-warning small">
          Forecast refresh failed. Showing the last
          successfully retrieved prediction.
        </div>
      )}

      {/* Old market data warning */}

      {prediction && isOldSnapshot && (
        <div className="alert alert-warning small">
          This forecast uses an older market snapshot.
          Reference data is {prediction.dataAgeDays}{" "}
          calendar days old.
        </div>
      )}

      {/* Missing prediction */}

      {!loading && !error && !forecast && (
        <div className="text-center py-4">

          <i
            className="fa-solid fa-chart-line fa-2x text-muted mb-3"
            aria-hidden="true"
          />

          <p className="text-muted mb-0">
            AI forecast is currently unavailable
            for {symbol}.
          </p>

        </div>
      )}

      {/* Actual AI prediction */}

      {forecast && (
        <>

          {/* Estimated reference price */}

          <small className="text-muted">
            Estimated reference price
          </small>

          <h2 className="ai-price mt-1 mb-2">
            {formatCurrency(forecast.predictedPrice)}
          </h2>

          <p className="small text-muted mb-3">
            Reference close:{" "}
            {formatCurrency(prediction.referencePrice)}
          </p>

          {/* Forecast metrics */}

          <div className="row g-2 mb-3">

            <div className="col-6">
              <div className="border rounded-3 p-3 h-100">

                <small className="text-muted">
                  Predicted return
                </small>

                <h5
                  className={`mt-2 mb-0 ${getReturnClass(
                    forecast.predictedReturnPct
                  )}`}
                >
                  {formatPercentage(
                    forecast.predictedReturnPct
                  )}
                </h5>

              </div>
            </div>

            <div className="col-6">
              <div className="border rounded-3 p-3 h-100">

                <small className="text-muted">
                  Predicted direction
                </small>

                <h5
                  className={`mt-2 mb-0 ${isUp
                      ? "text-success"
                      : isNonUp
                        ? "text-danger"
                        : "text-muted"
                    }`}
                >
                  {isUp && (
                    <i
                      className="fa-solid fa-arrow-trend-up me-2"
                      aria-hidden="true"
                    />
                  )}

                  {isNonUp && (
                    <i
                      className="fa-solid fa-arrow-right me-2"
                      aria-hidden="true"
                    />
                  )}

                  {isUp
                    ? "UP"
                    : isNonUp
                      ? "NON-UP"
                      : "Unavailable"}

                </h5>

              </div>
            </div>

          </div>

          {/* Estimated probability */}

          <div className="mb-3">

            <div className="d-flex justify-content-between align-items-center gap-2 mb-2">

              <small className="text-muted">
                Probability of upward movement
              </small>

              <strong>
                {hasProbability
                  ? `${probability.toFixed(2)}%`
                  : "—"}
              </strong>

            </div>

            {hasProbability && (
              <>

                <div
                  className="progress"
                  style={{ height: "7px" }}
                  role="progressbar"
                  aria-label="Estimated upward movement probability"
                  aria-valuenow={probability}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="progress-bar"
                    style={{
                      width: `${probability}%`,
                      backgroundColor: "#43866a",
                    }}
                  />
                </div>

                <small className="text-muted d-block mt-2">
                  Model-estimated probability; may be
                  uncalibrated.
                </small>

              </>
            )}

            {!hasProbability && (
              <small className="text-muted">
                Probability estimate unavailable.
              </small>
            )}

          </div>

          {/* Forecast data information */}

          <div className="border-top pt-3">

            <div className="d-flex justify-content-between gap-2 mb-2">
              <small className="text-muted">
                Market reference date
              </small>

              <small>
                {prediction.asOfDate || "—"}
              </small>
            </div>

            <div className="d-flex justify-content-between gap-2">
              <small className="text-muted">
                Forecast generated
              </small>

              <small className="text-end">
                {formatDateTime(prediction.generatedAt)}
              </small>
            </div>

            {showDetails && (
              <>

                <div className="d-flex justify-content-between gap-2 mt-2">
                  <small className="text-muted">
                    Forecast horizon
                  </small>

                  <small>
                    {horizon} trading{" "}
                    {horizon === 1 ? "day" : "days"}
                  </small>
                </div>

                <div className="d-flex justify-content-between gap-2 mt-2">
                  <small className="text-muted">
                    Market data age
                  </small>

                  <small>
                    {Number.isFinite(prediction.dataAgeDays)
                      ? `${prediction.dataAgeDays} calendar days`
                      : "—"}
                  </small>
                </div>

                <div className="d-flex justify-content-between gap-2 mt-2">
                  <small className="text-muted">
                    Data status
                  </small>

                  <small>
                    Historical snapshot
                  </small>
                </div>

              </>
            )}

          </div>

        </>
      )}

      {/* AI branding footer */}

      <div className="border-top mt-3 pt-3">

        <small className="d-block fw-semibold">
          {AI_BRANDING.tagline}
        </small>

        <small className="text-muted d-block mt-1">
          Powered by {AI_BRANDING.name}
        </small>

        <p className="ai-disclaimer small text-muted mt-2 mb-0">
          Experimental forecasts based on historical
          market data. Estimated prices are not guaranteed
          executable prices. For educational and paper
          trading purposes only.
        </p>

      </div>

    </section>
  );
}

// Connected prediction card for Dashboard and Stock Details

function ConnectedPredictionPreview({
  symbol,
  showDetails,
}) {
  const {
    predictions,
    loading,
    refreshing,
    error,
    refreshError,
    refresh,
  } = usePredictions();

  const selectedPrediction = predictions?.find(
    (item) => item.symbol === symbol
  );

  return (
    <PredictionCard
      symbol={symbol}
      prediction={selectedPrediction}
      showDetails={showDetails}
      loading={loading}
      refreshing={refreshing}
      error={error}
      refreshError={refreshError}
      onRetry={refresh}
    />
  );
}

// Main reusable component

function AIPredictionPreview({
  symbol = "RELIANCE",
  prediction,
  showDetails = false,
}) {
  const normalizedSymbol = symbol.trim().toUpperCase();

  // Reuse prediction supplied by the parent page

  if (prediction !== undefined) {
    return (
      <PredictionCard
        symbol={normalizedSymbol}
        prediction={prediction}
        showDetails={showDetails}
      />
    );
  }

  // Otherwise retrieve predictions independently

  return (
    <ConnectedPredictionPreview
      symbol={normalizedSymbol}
      showDetails={showDetails}
    />
  );
}

export default AIPredictionPreview;
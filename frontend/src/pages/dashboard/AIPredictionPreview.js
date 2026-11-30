import React, { useState } from "react";

import usePredictions from "../../hooks/usePredictions";

const formatCurrency = (value) => {
  if (!Number.isFinite(value)) return "₹ —";

  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
};

const formatReturn = (value) => {
  if (!Number.isFinite(value)) return "Unavailable";

  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};

const formatProbability = (value) => {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    return "Unavailable";
  }

  return `${value.toFixed(2)}%`;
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

function PredictionCard({
  symbol,
  prediction = null,
  showDetails = false,
  loading = false,
  refreshing = false,
  error = "",
  refreshError = "",
  onRefresh,
}) {
  const [horizon, setHorizon] = useState(1);

  const forecast = prediction?.forecasts?.find(
    (item) => item.horizon === horizon
  );

  const direction = forecast?.direction;

  const directionClass =
    direction === "UP"
      ? "text-success"
      : direction === "NON-UP"
      ? "text-danger"
      : "text-muted";

  const returnClass =
    !Number.isFinite(forecast?.predictedReturnPct)
      ? "text-muted"
      : forecast.predictedReturnPct > 0
      ? "text-success"
      : forecast.predictedReturnPct < 0
      ? "text-danger"
      : "text-muted";

  const probability = forecast?.probabilityUpPct;

  const hasProbability =
    Number.isFinite(probability) &&
    probability >= 0 &&
    probability <= 100;

  const isOldSnapshot =
    Number.isFinite(prediction?.dataAgeDays) &&
    prediction.dataAgeDays >= 4;

  return (
    <section className="dashboard-card ai-preview">

      <div className="d-flex justify-content-between align-items-center">

        <h3 className="dashboard-card-heading">
          AI market outlook
        </h3>

        <i
          className="fa-solid fa-wand-magic-sparkles"
          aria-hidden="true"
        />

      </div>

      <span className="ai-disclaimer">
        ESTIMATE · NOT ADVICE
      </span>

      <p className="dashboard-card-subtitle mt-3">
        {symbol} · {horizon} trading{" "}
        {horizon === 1 ? "day" : "days"}
      </p>

      {/* Horizon selection */}

      <div className="ai-horizon">
        {[1, 5].map((day) => (
          <button
            key={day}
            type="button"
            className={horizon === day ? "active" : ""}
            onClick={() => setHorizon(day)}
            aria-pressed={horizon === day}
          >
            {day} {day === 1 ? "Day" : "Days"}
          </button>
        ))}
      </div>

      {/* Background refresh */}

      {refreshing && (
        <p className="dashboard-card-subtitle small">
          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          Checking for updated forecasts...
        </p>
      )}

      {/* Cached prediction warning */}

      {refreshError && (
        <div className="alert alert-warning small">
          Refresh failed. Showing the last successfully
          retrieved forecast.

          {onRefresh && (
            <button
              type="button"
              className="btn btn-sm btn-outline-dark d-block mt-2"
              onClick={onRefresh}
              disabled={refreshing}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {/* Older snapshot warning */}

      {isOldSnapshot && (
        <p className="small text-warning-emphasis">
          Market data is {prediction.dataAgeDays} calendar
          days old. Check the reference date.
        </p>
      )}

      {/* Initial loading */}

      {loading && (
        <div className="py-4 text-center" role="status">

          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading AI forecast...

        </div>
      )}

      {/* Initial error */}

      {!loading && error && (
        <div className="alert alert-warning mt-3 mb-3">

          {error}

          {onRefresh && (
            <button
              type="button"
              className="btn btn-sm btn-outline-dark d-block mt-2"
              onClick={onRefresh}
            >
              Try again
            </button>
          )}

        </div>
      )}

      {/* Unavailable prediction */}

      {!loading && !error && !forecast && (
        <div className="py-3">

          <p className="dashboard-card-subtitle">
            Prediction is currently unavailable for
            this stock.
          </p>

          <h3 className="ai-price">₹ —</h3>

        </div>
      )}

      {/* Actual forecast */}

      {!loading && !error && forecast && (
        <>

          <p className="dashboard-card-subtitle mb-1">
            Implied predicted price
          </p>

          <h3 className="ai-price">
            {formatCurrency(forecast.predictedPrice)}
          </h3>

          <p className="dashboard-card-subtitle">
            Likely direction:{" "}

            <strong className={directionClass}>
              {direction === "UP"
                ? "UP"
                : direction === "NON-UP"
                ? "NON-UP"
                : "Unavailable"}
            </strong>
          </p>

          <p className="dashboard-card-subtitle">
            Expected adjusted return:{" "}

            <strong className={returnClass}>
              {formatReturn(forecast.predictedReturnPct)}
            </strong>
          </p>

          {/* Detailed information */}

          {showDetails && (
            <>

              <p className="dashboard-card-subtitle">
                Reference closing price:{" "}

                <strong>
                  {formatCurrency(prediction.referencePrice)}
                </strong>
              </p>

              <p className="dashboard-card-subtitle mb-2">
                Estimated UP probability:{" "}

                <strong>
                  {formatProbability(probability)}
                </strong>
              </p>

              {hasProbability && (
                <>

                  <div
                    className="progress mb-2"
                    style={{ height: "6px" }}
                  >
                    <div
                      className="progress-bar bg-dark"
                      role="progressbar"
                      aria-label="Estimated UP probability"
                      aria-valuenow={probability}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      style={{
                        width: `${probability}%`,
                      }}
                    />
                  </div>

                  <p className="dashboard-card-subtitle">
                    Probability may be uncalibrated.
                    It is not a model accuracy score.
                  </p>

                </>
              )}

              <p className="dashboard-card-subtitle">
                Return model:{" "}

                <strong>
                  {forecast.returnModel || "Unavailable"}
                </strong>
              </p>

              <p className="dashboard-card-subtitle">
                Direction model:{" "}

                <strong>
                  {forecast.directionModel || "Unavailable"}
                </strong>
              </p>

            </>
          )}

          {/* Market data information */}

          <div className="border-top pt-3 mt-3">

            <p className="dashboard-card-subtitle mb-2">
              Market data date:{" "}

              <strong>
                {prediction.asOfDate || "Unavailable"}
              </strong>
            </p>

            <p className="dashboard-card-subtitle mb-2">
              Data status: Historical snapshot · Not live
            </p>

            {Number.isFinite(prediction.dataAgeDays) && (
              <p className="dashboard-card-subtitle mb-2">
                Data age: {prediction.dataAgeDays} calendar days
              </p>
            )}

            <p className="dashboard-card-subtitle mb-2">
              Forecast generated:{" "}
              {formatDateTime(prediction.generatedAt)}
            </p>

          </div>

          {showDetails && onRefresh && (
            <button
              type="button"
              className="btn btn-dark w-100 mb-3 mt-2"
              onClick={onRefresh}
              disabled={refreshing}
            >
              {refreshing
                ? "Refreshing..."
                : "Refresh prediction"}
            </button>
          )}

        </>
      )}

      <hr />

      <p className="dashboard-card-subtitle mb-2">
        Model: {forecast?.returnModel || "Unavailable"}
      </p>

      {showDetails && prediction?.modelVersion && (
        <p
          className="dashboard-card-subtitle mb-2"
          style={{ overflowWrap: "anywhere" }}
        >
          Version: {prediction.modelVersion}
        </p>
      )}

      <p className="dashboard-card-subtitle mb-0">
        AI forecasts are estimates, not guaranteed returns.
        Implied prices are not guaranteed executable prices.
      </p>

    </section>
  );
}

// Independent preview for Dashboard and Stock Details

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

  const prediction =
    predictions.find(
      (item) => item.symbol === symbol
    ) || null;

  return (
    <PredictionCard
      symbol={symbol}
      prediction={prediction}
      showDetails={showDetails}
      loading={loading}
      refreshing={refreshing}
      error={error}
      refreshError={refreshError}
      onRefresh={refresh}
    />
  );
}

// Main reusable component

function AIPredictionPreview({
  symbol = "RELIANCE",
  prediction,
  showDetails = false,
}) {
  if (prediction !== undefined) {
    return (
      <PredictionCard
        symbol={symbol}
        prediction={
          prediction?.symbol === symbol
            ? prediction
            : null
        }
        showDetails={showDetails}
      />
    );
  }

  return (
    <ConnectedPredictionPreview
      symbol={symbol}
      showDetails={showDetails}
    />
  );
}

export default AIPredictionPreview;
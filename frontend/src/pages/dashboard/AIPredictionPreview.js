import React, { useState } from "react";

function AIPredictionPreview({
  symbol = "RELIANCE",
  showDetails = false,
}) {
  const [horizon, setHorizon] = useState(1);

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
        {symbol} · {horizon} trading {horizon === 1 ? "day" : "days"}
      </p>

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

      <p className="dashboard-card-subtitle mb-1">
        Predicted price
      </p>

      <h3 className="ai-price">₹ —</h3>

      <p className="dashboard-card-subtitle">
        Likely direction: Unavailable
      </p>

      {showDetails && (
        <>
          <p className="dashboard-card-subtitle">
            Expected return: —
          </p>

          <button
            type="button"
            className="btn btn-dark w-100 mb-3"
            disabled
          >
            Generate prediction
          </button>
        </>
      )}

      <hr />

      <p className="dashboard-card-subtitle mb-2">
        Model: Not connected · Updated: —
      </p>

      <p className="dashboard-card-subtitle mb-0">
        AI forecasts are estimates, not guaranteed returns.
      </p>
    </section>
  );
}

export default AIPredictionPreview;
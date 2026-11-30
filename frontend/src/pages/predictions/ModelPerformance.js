import React, { useState } from "react";


// Format classification metrics

const formatPercentage = (value) => {
  if (!Number.isFinite(value)) {
    return "—";
  }

  return `${(value * 100).toFixed(2)}%`;
};


// Format regression errors in percentage points

const formatError = (value) => {
  if (!Number.isFinite(value)) {
    return "—";
  }

  return `${(value * 100).toFixed(2)} pp`;
};


// Format record counts

const formatNumber = (value) => {
  if (!Number.isFinite(value)) {
    return "—";
  }

  return value.toLocaleString("en-IN");
};


function ModelPerformance({
  models = [],
  loading = false,
  error = "",
  onRetry,
}) {

  const [horizon, setHorizon] = useState(1);


  // Find the selected regression model

  const regressionModel = models.find(
    (model) =>
      model.horizon === horizon &&
      model.task === "Regression"
  );


  // Find the selected classification model

  const classificationModel = models.find(
    (model) =>
      model.horizon === horizon &&
      model.task === "Classification"
  );


  // Actual independent holdout metrics

  const regressionMetrics =
    regressionModel?.holdoutMetrics || {};

  const classificationMetrics =
    classificationModel?.holdoutMetrics || {};


  // Performance cards

  const metrics = [
    {
      title: "DIRECTION ACCURACY",
      value: formatPercentage(
        classificationMetrics.Accuracy
      ),
      description: "Correct UP / NON-UP classifications",
    },

    {
      title: "MAE",
      value: formatError(
        regressionMetrics.MAE
      ),
      description: "Mean Absolute Error",
    },

    {
      title: "RMSE",
      value: formatError(
        regressionMetrics.RMSE
      ),
      description: "Root Mean Squared Error",
    },

    {
      title: "F1-SCORE",
      value: formatPercentage(
        classificationMetrics.F1Score
      ),
      description: "Balance of precision and recall",
    },

    {
      title: "PRECISION",
      value: formatPercentage(
        classificationMetrics.Precision
      ),
      description: "Correct predicted UP outcomes",
    },

    {
      title: "RECALL",
      value: formatPercentage(
        classificationMetrics.Recall
      ),
      description: "Actual UP outcomes identified",
    },

    {
      title: "RETURN DIRECTION ACCURACY",
      value: formatPercentage(
        regressionMetrics.DirectionalAccuracy
      ),
      description: "Correct direction from return forecasts",
    },

    {
      title: "HOLDOUT SAMPLES",
      value: formatNumber(
        regressionMetrics.Samples
      ),
      description: "Independent return evaluation observations",
    },
  ];


  return (
    <section className="mb-4">

      {/* Section heading */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">

        <h3 className="dashboard-card-heading">
          Model performance
        </h3>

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

      </div>


      <p className="dashboard-card-subtitle">
        Independent holdout evaluation of selected
        forecasting models.
      </p>


      {/* Loading state */}

      {loading && (

        <div
          className="dashboard-card text-center"
          role="status"
        >

          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading model performance...

        </div>

      )}


      {/* Error state */}

      {!loading && error && (

        <div className="alert alert-warning">

          <i
            className="fa-solid fa-circle-exclamation me-2"
            aria-hidden="true"
          />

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


      {/* Empty state */}

      {!loading &&
        !error &&
        !regressionModel &&
        !classificationModel && (

          <div className="dashboard-card">

            <p className="dashboard-card-subtitle mb-0">
              Model evaluation results are currently
              unavailable.
            </p>

          </div>

        )}


      {/* Actual performance metrics */}

      {!loading &&
        !error &&
        (regressionModel || classificationModel) && (

          <>

            <div className="row g-3">

              {metrics.map(
                ({ title, value, description }) => (

                  <div
                    className="col-xl-3 col-md-6"
                    key={title}
                  >

                    <div className="portfolio-card">

                      <p className="portfolio-label">
                        {title}
                      </p>

                      <h3>{value}</h3>

                      <p className="portfolio-description">
                        {description}
                      </p>

                    </div>

                  </div>

                )
              )}

            </div>


            {/* Model information */}

            <div className="row g-3 mt-1">

              {/* Regression model */}

              <div className="col-lg-6">

                <section className="dashboard-card h-100">

                  <h3 className="dashboard-card-heading">

                    <i
                      className="fa-solid fa-chart-line me-2"
                      aria-hidden="true"
                    />

                    Return prediction model

                  </h3>

                  <h4 className="mt-3">
                    {regressionModel?.modelName ||
                      "Unavailable"}
                  </h4>

                  <p className="dashboard-card-subtitle">

                    Forecast horizon: {horizon} trading{" "}

                    {horizon === 1 ? "day" : "days"}

                  </p>

                  <hr />

                  <p className="dashboard-card-subtitle mb-2">

                    Training observations:{" "}

                    <strong>
                      {formatNumber(
                        regressionModel?.trainingRows
                      )}
                    </strong>

                  </p>

                  <p className="dashboard-card-subtitle mb-2">

                    Training start:{" "}

                    {regressionModel?.trainingStart ||
                      "Unavailable"}

                  </p>

                  <p className="dashboard-card-subtitle mb-2">

                    Training end:{" "}

                    {regressionModel?.trainingEnd ||
                      "Unavailable"}

                  </p>

                  <p className="dashboard-card-subtitle mb-0">

                    Selection metric:{" "}

                    {regressionModel?.selectionMetric ||
                      "Unavailable"}

                  </p>

                </section>

              </div>


              {/* Classification model */}

              <div className="col-lg-6">

                <section className="dashboard-card h-100">

                  <h3 className="dashboard-card-heading">

                    <i
                      className="fa-solid fa-brain me-2"
                      aria-hidden="true"
                    />

                    Direction prediction model

                  </h3>

                  <h4 className="mt-3">
                    {classificationModel?.modelName ||
                      "Unavailable"}
                  </h4>

                  <p className="dashboard-card-subtitle">

                    Forecast horizon: {horizon} trading{" "}

                    {horizon === 1 ? "day" : "days"}

                  </p>

                  <hr />

                  <p className="dashboard-card-subtitle mb-2">

                    Training observations:{" "}

                    <strong>
                      {formatNumber(
                        classificationModel?.trainingRows
                      )}
                    </strong>

                  </p>

                  <p className="dashboard-card-subtitle mb-2">

                    Training start:{" "}

                    {classificationModel?.trainingStart ||
                      "Unavailable"}

                  </p>

                  <p className="dashboard-card-subtitle mb-2">

                    Training end:{" "}

                    {classificationModel?.trainingEnd ||
                      "Unavailable"}

                  </p>

                  <p className="dashboard-card-subtitle mb-0">

                    Selection metric:{" "}

                    {classificationModel?.selectionMetric ||
                      "Unavailable"}

                  </p>

                </section>

              </div>

            </div>


            {/* Evaluation disclaimer */}

            <div className="paper-trading-banner mt-3">

              <i
                className="fa-solid fa-circle-info me-2"
                aria-hidden="true"
              />

              Performance metrics are based on historical
              holdout evaluation across supported stocks.
              They do not guarantee future prediction
              accuracy or trading profitability.

            </div>

          </>

        )}

    </section>
  );
}

export default ModelPerformance;
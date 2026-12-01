import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

const REFRESH_INTERVAL = 5 * 60 * 1000;

const TIMING_LABELS = {
  PROSPECTIVE: "Prospective (timing)",
  RETROSPECTIVE: "Retrospective",
  UNKNOWN: "Unknown timing",
};

// Formatting helpers

const formatNumber = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN")
    : "—";

const formatPercentage = (value) =>
  Number.isFinite(value)
    ? `${value.toFixed(2)}%`
    : "—";

const formatError = (value) =>
  Number.isFinite(value)
    ? `${value.toFixed(2)} pp`
    : "—";

const getGroupKey = (group) =>
  JSON.stringify([
    group.modelVersion,
    group.horizon,
    group.forecastTiming,
  ]);

// Reusable metric card

function PerformanceMetric({ label, value }) {
  return (
    <div className="col-xl-3 col-md-6">
      <div className="border rounded p-3 h-100">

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

// Main forecast performance component

function ForecastPerformance() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);

  const [pending, setPending] = useState(true);

  const [error, setError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedKey, setSelectedKey] =
    useState("");

  // Retrieve actual forecast performance

  useEffect(() => {
    let active = true;

    let sessionExpired = false;

    let timer = null;

    const controller = new AbortController();

    const fetchPerformance = async () => {
      if (!active || sessionExpired) return;

      setPending(true);

      try {
        const { data: response } = await api.get(
          "/api/predictions/performance",
          {
            signal: controller.signal,
            timeout: 20000,
          }
        );

        if (!active) return;

        if (
          response?.success !== true ||
          !response.summary ||
          !Array.isArray(response.groups)
        ) {
          throw new Error(
            "Invalid forecast performance response."
          );
        }

        setData(response);

        setError("");

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          sessionExpired = true;

          navigate("/login", {
            replace: true,
          });

          return;
        }

        setError(
          error.response?.data?.message ||
          "Unable to retrieve forecast performance."
        );

      } finally {
        if (active) {
          setPending(false);

          if (!sessionExpired) {
            timer = setTimeout(
              fetchPerformance,
              REFRESH_INTERVAL
            );
          }
        }
      }
    };

    fetchPerformance();

    return () => {
      active = false;

      controller.abort();

      if (timer !== null) {
        clearTimeout(timer);
      }
    };

  }, [navigate, refreshKey]);

  const groups = data?.groups || [];

  const summary = data?.summary;

  // Keep selected group when possible

  const selectedGroup =
    groups.find(
      (group) => getGroupKey(group) === selectedKey
    ) ||
    groups[0] ||
    null;

  const metrics = selectedGroup?.metrics;

  const refreshPerformance = () => {
    setRefreshKey((previous) => previous + 1);
  };

  return (
    <section className="dashboard-card">

      {/* Section heading */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">

        <h3 className="dashboard-card-heading">
          Forecast performance
        </h3>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={refreshPerformance}
          disabled={pending}
        >
          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          {pending ? "Refreshing..." : "Refresh"}
        </button>

      </div>

      <p className="dashboard-card-subtitle">
        Performance calculated from stored and
        evaluated forecast outcomes.
      </p>

      {/* Loading */}

      {pending && !data && (
        <div className="text-center py-5">
          <div
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading forecast performance...
        </div>
      )}

      {/* Error handling */}

      {error && (
        <div
          className={
            data
              ? "alert alert-warning"
              : "alert alert-danger"
          }
          role="alert"
        >

          {error}

          {data && (
            <div className="small mt-1">
              Showing the last successfully retrieved
              performance results.
            </div>
          )}

        </div>
      )}

      {/* Database summary */}

      {summary && (
        <>
          <div className="row g-3 mb-4">

            <PerformanceMetric
              label="Total saved forecasts"
              value={formatNumber(summary.total)}
            />

            <PerformanceMetric
              label="Evaluated forecasts"
              value={formatNumber(summary.evaluated)}
            />

            <PerformanceMetric
              label="Pending forecasts"
              value={formatNumber(summary.pending)}
            />

            <PerformanceMetric
              label="Unverifiable forecasts"
              value={formatNumber(summary.unverifiable)}
            />

          </div>

          {summary.excludedEvaluated > 0 && (
            <div className="alert alert-warning small">
              {summary.excludedEvaluated} evaluated
              records were excluded because their
              evaluation data was inconsistent or invalid.
            </div>
          )}

        </>
      )}

      {/* No evaluated forecast results */}

      {data && groups.length === 0 && (
        <div className="text-center py-4">

          <i
            className="fa-solid fa-chart-line fa-2x mb-3 text-muted"
            aria-hidden="true"
          />

          <h5>
            Performance data not available yet
          </h5>

          <p className="text-muted mb-0">
            Accuracy and prediction error will be
            calculated when valid forecast outcomes
            become available.
          </p>

        </div>
      )}

      {/* Performance group selection */}

      {selectedGroup && metrics && (
        <>

          <div className="mb-4">

            <label
              htmlFor="performanceGroup"
              className="form-label"
            >
              Performance group
            </label>

            <select
              id="performanceGroup"
              className="form-select auth-input"
              value={getGroupKey(selectedGroup)}
              onChange={(event) =>
                setSelectedKey(event.target.value)
              }
            >

              {groups.map((group) => (
                <option
                  key={getGroupKey(group)}
                  value={getGroupKey(group)}
                >
                  {group.horizon}D
                  {" | "}
                  {TIMING_LABELS[group.forecastTiming]}
                  {" | "}
                  {group.modelVersion}
                </option>
              ))}

            </select>

          </div>

          {/* Timing information */}

          <div className="paper-trading-banner mb-4">

            {selectedGroup.forecastTiming ===
            "PROSPECTIVE"
              ? "Forecasts generated and saved before " +
                "the first target session opened. " +
                "Model training provenance is not verified here."
              : selectedGroup.forecastTiming ===
                "RETROSPECTIVE"
              ? "Forecasts generated or saved after " +
                "the first target session opened."
              : "Forecast timing could not be established."}

          </div>

          {/* Selected performance metrics */}

          <div className="row g-3 mb-4">

            <PerformanceMetric
              label="Valid evaluated forecasts"
              value={formatNumber(metrics.evaluated)}
            />

            <PerformanceMetric
              label="Directional accuracy"
              value={formatPercentage(
                metrics.directionalAccuracyPct
              )}
            />

            <PerformanceMetric
              label="Correct directions"
              value={formatNumber(metrics.correct)}
            />

            <PerformanceMetric
              label="Incorrect directions"
              value={formatNumber(metrics.incorrect)}
            />

            <PerformanceMetric
              label="Mean Absolute Error"
              value={formatError(metrics.maePctPoints)}
            />

            <PerformanceMetric
              label="Root Mean Squared Error"
              value={formatError(metrics.rmsePctPoints)}
            />

          </div>

          {/* Correct vs incorrect predictions */}

          {metrics.evaluated > 0 && (
            <div className="mb-4">

              <div className="d-flex justify-content-between mb-2">

                <small className="text-success">
                  Correct: {metrics.correct}
                </small>

                <small className="text-danger">
                  Incorrect: {metrics.incorrect}
                </small>

              </div>

              <div
                className="progress"
                style={{ height: "12px" }}
                aria-label="Direction prediction results"
              >

                <div
                  className="progress-bar bg-success"
                  style={{
                    width:
                      `${metrics.directionalAccuracyPct}%`,
                  }}
                />

                <div
                  className="progress-bar bg-danger"
                  style={{
                    width:
                      `${100 - metrics.directionalAccuracyPct}%`,
                  }}
                />

              </div>

            </div>
          )}

          {/* Stock-wise performance */}

          <h5 className="mb-3">
            Stock-wise performance
          </h5>

          <div className="table-responsive mb-4">

            <table className="table align-middle market-table">

              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">Evaluated</th>
                  <th scope="col">Correct</th>
                  <th scope="col">Incorrect</th>
                  <th scope="col">Accuracy</th>
                  <th scope="col">MAE</th>
                  <th scope="col">RMSE</th>
                </tr>
              </thead>

              <tbody>

                {selectedGroup.stocks.map((stock) => (
                  <tr key={stock.symbol}>

                    <td>
                      <strong>{stock.symbol}</strong>
                    </td>

                    <td>
                      {formatNumber(stock.evaluated)}
                    </td>

                    <td className="text-success">
                      {formatNumber(stock.correct)}
                    </td>

                    <td className="text-danger">
                      {formatNumber(stock.incorrect)}
                    </td>

                    <td>
                      {formatPercentage(
                        stock.directionalAccuracyPct
                      )}
                    </td>

                    <td>
                      {formatError(stock.maePctPoints)}
                    </td>

                    <td>
                      {formatError(stock.rmsePctPoints)}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>

          {/* Horizon-wise comparison */}

          <h5 className="mb-3">
            Forecast group comparison
          </h5>

          <div className="table-responsive">

            <table className="table align-middle market-table">

              <thead>
                <tr>
                  <th scope="col">Horizon</th>
                  <th scope="col">Timing</th>
                  <th scope="col">Model version</th>
                  <th scope="col">Evaluated</th>
                  <th scope="col">Accuracy</th>
                  <th scope="col">MAE</th>
                  <th scope="col">RMSE</th>
                </tr>
              </thead>

              <tbody>

                {groups.map((group) => (
                  <tr key={getGroupKey(group)}>

                    <td>
                      {group.horizon}D
                    </td>

                    <td>
                      {TIMING_LABELS[group.forecastTiming]}
                    </td>

                    <td>
                      <small>
                        {group.modelVersion}
                      </small>
                    </td>

                    <td>
                      {formatNumber(
                        group.metrics.evaluated
                      )}
                    </td>

                    <td>
                      {formatPercentage(
                        group.metrics.directionalAccuracyPct
                      )}
                    </td>

                    <td>
                      {formatError(
                        group.metrics.maePctPoints
                      )}
                    </td>

                    <td>
                      {formatError(
                        group.metrics.rmsePctPoints
                      )}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>

        </>
      )}

      {/* Methodology and disclaimer */}

      <div className="mt-4">

        <p className="dashboard-card-subtitle mb-2">
          Directional accuracy measures correctly
          predicted directions, not exact price accuracy.
          MAE and RMSE measure return errors in
          percentage points.
        </p>

        <p className="dashboard-card-subtitle mb-2">
          Forecast horizons, model versions and timing
          categories are evaluated separately.
          Small samples may not represent reliable
          forecasting performance.
        </p>

        <p className="dashboard-card-subtitle mb-0">
          These metrics do not establish trading
          profitability. Forecasts are experimental
          and intended for educational and paper
          trading purposes only.
        </p>

      </div>

    </section>
  );
}

export default ForecastPerformance;
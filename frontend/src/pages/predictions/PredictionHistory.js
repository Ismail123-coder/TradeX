import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

const REFRESH_INTERVAL = 5 * 60 * 1000;
const PAGE_LIMIT = 20;

const STOCKS = [
  "RELIANCE",
  "TCS",
  "INFY",
  "HDFCBANK",
  "ITC",
];

const INITIAL_FILTERS = {
  symbol: "",
  horizon: "",
  status: "",
  fromDate: "",
  toDate: "",
};

const columns = [
  "Symbol",
  "Forecast generated",
  "Market data date",
  "Target date",
  "Horizon",
  "Estimated price",
  "Actual close",
  "Predicted return",
  "Actual return",
  "Direction",
  "Prediction error",
  "Model",
  "Outcome",
];

const STATUS_LABELS = {
  NOT_EVALUATED: "Not evaluated",
  EVALUATED: "Evaluated",
  UNVERIFIABLE: "Unverifiable",
};

const TIMING_LABELS = {
  PROSPECTIVE: "Prospective (timing)",
  RETROSPECTIVE: "Retrospective",
  UNKNOWN: "Unknown timing",
};

// Formatting helpers

const formatCurrency = (value) => {
  if (!Number.isFinite(value)) return "—";

  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
};

const formatPercentage = (value) => {
  if (!Number.isFinite(value)) return "—";

  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};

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

const getReturnClass = (value) => {
  if (!Number.isFinite(value)) {
    return "text-muted";
  }

  if (value > 0) {
    return "text-success fw-semibold";
  }

  if (value < 0) {
    return "text-danger fw-semibold";
  }

  return "text-dark";
};

const getDirectionClass = (direction) => {
  if (direction === "UP") {
    return "text-success fw-semibold";
  }

  if (direction === "NON-UP") {
    return "text-danger fw-semibold";
  }

  return "text-muted";
};

const getStatusClass = (status) => {
  switch (status) {
    case "EVALUATED":
      return "badge bg-success";

    case "UNVERIFIABLE":
      return "badge bg-warning text-dark";

    default:
      return "badge bg-light text-dark border";
  }
};

const getTimingClass = (timing) => {
  switch (timing) {
    case "PROSPECTIVE":
      return "badge bg-light text-success border";

    case "RETROSPECTIVE":
      return "badge bg-warning text-dark";

    default:
      return "badge bg-secondary";
  }
};

// Reusable prediction history row

function PredictionHistoryRow({ record }) {
  const isEvaluated =
    record.evaluationStatus === "EVALUATED" &&
    Boolean(record.evaluation);

  const evaluation = isEvaluated
    ? record.evaluation
    : null;

  return (
    <tr>

      {/* Stock information */}

      <td>
        <strong>{record.symbol}</strong>

        <div className="small text-muted">
          {record.company}
        </div>
      </td>

      {/* Forecast timestamps */}

      <td>
        {formatDateTime(record.generatedAt)}

        <div className="small text-muted">
          Saved: {formatDateTime(record.createdAt)}
        </div>
      </td>

      {/* Reference date */}

      <td>
        {record.asOfDate || "—"}
      </td>

      {/* Target trading date */}

      <td>
        {evaluation?.targetDate || "—"}
      </td>

      {/* Forecast horizon */}

      <td>
        {record.horizon}{" "}
        {record.horizon === 1 ? "Day" : "Days"}
      </td>

      {/* Predicted implied price */}

      <td>
        <strong>
          {formatCurrency(record.predictedPrice)}
        </strong>
      </td>

      {/* Actual provider closing price */}

      <td>
        {formatCurrency(evaluation?.actualClose)}
      </td>

      {/* Predicted return */}

      <td>
        <span
          className={getReturnClass(
            record.predictedReturnPct
          )}
        >
          {formatPercentage(
            record.predictedReturnPct
          )}
        </span>
      </td>

      {/* Actual adjusted return */}

      <td>
        <span
          className={getReturnClass(
            evaluation?.actualReturnPct
          )}
        >
          {formatPercentage(
            evaluation?.actualReturnPct
          )}
        </span>
      </td>

      {/* Predicted and actual direction */}

      <td>

        <div className="small text-muted">
          Predicted
        </div>

        <div
          className={getDirectionClass(
            record.direction
          )}
        >
          {record.direction || "—"}
        </div>

        {isEvaluated && (
          <div className="mt-2">

            <div className="small text-muted">
              Actual
            </div>

            <span
              className={getDirectionClass(
                evaluation.actualDirection
              )}
            >
              {evaluation.actualDirection || "—"}
            </span>

          </div>
        )}

      </td>

      {/* Absolute return prediction error */}

      <td>
        {Number.isFinite(
          evaluation?.absoluteErrorPctPoints
        )
          ? `${evaluation.absoluteErrorPctPoints.toFixed(2)} pp`
          : "—"}
      </td>

      {/* Technical model information */}

      <td>

        <div>
          {record.returnModel || "—"}
        </div>

        <small className="text-muted">
          Direction:{" "}
          {record.directionModel || "—"}
        </small>

        {record.modelVersion && (
          <div
            className="small text-muted"
            style={{
              overflowWrap: "anywhere",
            }}
          >
            Version: {record.modelVersion}
          </div>
        )}

      </td>

      {/* Evaluation outcome */}

      <td>

        <span
          className={getStatusClass(
            record.evaluationStatus
          )}
        >
          {STATUS_LABELS[
            record.evaluationStatus
          ] || "Unavailable"}
        </span>

        {isEvaluated && (
          <>

            {/* Direction correctness */}

            <div className="mt-2">

              {evaluation.directionCorrect === true && (
                <span className="text-success fw-semibold">

                  <i
                    className="fa-solid fa-circle-check me-1"
                    aria-hidden="true"
                  />

                  Correct

                </span>
              )}

              {evaluation.directionCorrect === false && (
                <span className="text-danger fw-semibold">

                  <i
                    className="fa-solid fa-circle-xmark me-1"
                    aria-hidden="true"
                  />

                  Incorrect

                </span>
              )}

              {typeof evaluation.directionCorrect !==
                "boolean" && (
                <span className="text-muted">
                  Direction unavailable
                </span>
              )}

            </div>

            {/* Forecast timing */}

            <div className="mt-2">

              <span
                className={getTimingClass(
                  evaluation.forecastTiming
                )}
              >
                {TIMING_LABELS[
                  evaluation.forecastTiming
                ] || "Unknown timing"}
              </span>

            </div>

            {/* Evaluation timestamp */}

            <div className="small text-muted mt-2">

              Evaluated:{" "}
              {formatDateTime(
                evaluation.evaluatedAt
              )}

            </div>

            {/* Actual data source */}

            {evaluation.source && (
              <div className="small text-muted mt-1">
                Source: {evaluation.source}
              </div>
            )}

          </>
        )}

        {/* Pending evaluation */}

        {record.evaluationStatus ===
          "NOT_EVALUATED" && (

          <div className="small text-muted mt-2">
            Awaiting outcome evaluation
          </div>

        )}

        {/* Unverifiable outcome */}

        {record.evaluationStatus ===
          "UNVERIFIABLE" && (

          <div className="small text-muted mt-2">

            {record.evaluation?.reason ||
              "Outcome could not be verified."}

          </div>

        )}

        {/* Inconsistent API data */}

        {record.evaluationStatus === "EVALUATED" &&
          !evaluation && (

          <div className="small text-warning mt-2">
            Evaluation details unavailable
          </div>

        )}

      </td>

    </tr>
  );
}

// Main history component

function PredictionHistory() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
  });

  const [query, setQuery] = useState({
    filters: { ...INITIAL_FILTERS },
    page: 1,
  });

  const [filterError, setFilterError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [history, setHistory] = useState({
    key: "",
    data: null,
    pending: true,
    error: "",
    fetchedAt: null,
  });

  const queryKey = JSON.stringify(query);

  const current =
    history.key === queryKey
      ? history
      : null;

  const data = current?.data || null;

  const records = data?.records || [];

  const pagination = data?.pagination || null;

  const loading =
    !data && (current?.pending ?? true);

  const refreshing =
    Boolean(data) && current.pending;

  const error =
    !data ? current?.error || "" : "";

  const refreshError =
    data ? current?.error || "" : "";

  // Retrieve prediction history

  useEffect(() => {
    let active = true;

    let sessionExpired = false;

    let timer = null;

    const controller = new AbortController();

    const fetchHistory = async () => {
      if (!active || sessionExpired) return;

      setHistory((previous) => {
        if (previous.key === queryKey) {
          return {
            ...previous,
            pending: true,
          };
        }

        return {
          key: queryKey,
          data: null,
          pending: true,
          error: "",
          fetchedAt: null,
        };
      });

      try {
        const params = {
          page: query.page,
          limit: PAGE_LIMIT,
        };

        Object.entries(query.filters).forEach(
          ([key, value]) => {
            if (value !== "") {
              params[key] = value;
            }
          }
        );

        const { data: response } = await api.get(
          "/api/predictions/history",
          {
            params,
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (!active) return;

        if (
          response?.success !== true ||
          !Array.isArray(response.records) ||
          !response.pagination ||
          response.pagination.page !== query.page ||
          !Number.isSafeInteger(
            response.pagination.totalRecords
          ) ||
          !Number.isSafeInteger(
            response.pagination.totalPages
          )
        ) {
          throw new Error(
            "Invalid prediction history response."
          );
        }

        setHistory({
          key: queryKey,
          data: response,
          pending: false,
          error: "",
          fetchedAt: new Date().toISOString(),
        });

      } catch (error) {
        if (!active) return;

        // Handle expired sessions

        if (error.response?.status === 401) {
          sessionExpired = true;

          navigate("/login", {
            replace: true,
            state: {
              message:
                "Your session has expired. Please log in.",
            },
          });

          return;
        }

        // Preserve previous successful response

        setHistory((previous) => ({
          ...previous,
          pending: false,
          error:
            error.response?.data?.message ||
            "Unable to retrieve prediction history.",
        }));

      } finally {
        if (active && !sessionExpired) {
          timer = setTimeout(
            fetchHistory,
            REFRESH_INTERVAL
          );
        }
      }
    };

    fetchHistory();

    return () => {
      active = false;

      controller.abort();

      if (timer !== null) {
        clearTimeout(timer);
      }
    };

  }, [navigate, query, queryKey, refreshKey]);

  // Filter handlers

  const handleFilterChange = (event) => {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFilterError("");
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();

    if (
      filters.fromDate &&
      filters.toDate &&
      filters.fromDate > filters.toDate
    ) {
      setFilterError(
        "From date cannot be later than To date."
      );

      return;
    }

    setFilterError("");

    setQuery({
      filters: { ...filters },
      page: 1,
    });
  };

  const handleResetFilters = () => {
    setFilters({ ...INITIAL_FILTERS });

    setFilterError("");

    setQuery({
      filters: { ...INITIAL_FILTERS },
      page: 1,
    });
  };

  // Manual refresh

  const refreshHistory = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // Pagination

  const changePage = (page) => {
    if (page < 1 || page > 1000) return;

    setQuery((previous) => ({
      ...previous,
      page,
    }));
  };

  return (
    <section className="dashboard-card">

      {/* Section heading */}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">

        <h3 className="dashboard-card-heading">
          Prediction history
        </h3>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={refreshHistory}
          disabled={loading || refreshing}
        >

          <i
            className="fa-solid fa-rotate me-2"
            aria-hidden="true"
          />

          {refreshing
            ? "Refreshing..."
            : "Refresh history"}

        </button>

      </div>

      <p className="dashboard-card-subtitle">

        View previously generated forecasts and
        evaluated market outcomes.

      </p>

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">

        <small className="text-muted">
          Automatic refresh every 5 minutes
        </small>

        <small className="text-muted">
          Last successful API check:{" "}
          {formatDateTime(current?.fetchedAt)}
        </small>

      </div>

      {/* Information banner */}

      <div className="paper-trading-banner mb-3">

        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Forecast outcomes are evaluated automatically
        after the required trading sessions have
        completed and historical data becomes available.

      </div>

      {/* Filters */}

      <form
        onSubmit={handleApplyFilters}
        className="mb-4"
      >

        <div className="row g-3">

          {/* Stock */}

          <div className="col-xl-2 col-md-4 col-sm-6">

            <label
              htmlFor="historySymbol"
              className="form-label"
            >
              Stock
            </label>

            <select
              id="historySymbol"
              name="symbol"
              className="form-select auth-input"
              value={filters.symbol}
              onChange={handleFilterChange}
            >

              <option value="">All stocks</option>

              {STOCKS.map((symbol) => (
                <option key={symbol} value={symbol}>
                  {symbol}
                </option>
              ))}

            </select>

          </div>

          {/* Horizon */}

          <div className="col-xl-2 col-md-4 col-sm-6">

            <label
              htmlFor="historyHorizon"
              className="form-label"
            >
              Horizon
            </label>

            <select
              id="historyHorizon"
              name="horizon"
              className="form-select auth-input"
              value={filters.horizon}
              onChange={handleFilterChange}
            >

              <option value="">All horizons</option>

              <option value="1">1 Day</option>

              <option value="5">5 Days</option>

            </select>

          </div>

          {/* Evaluation status */}

          <div className="col-xl-2 col-md-4 col-sm-6">

            <label
              htmlFor="historyStatus"
              className="form-label"
            >
              Status
            </label>

            <select
              id="historyStatus"
              name="status"
              className="form-select auth-input"
              value={filters.status}
              onChange={handleFilterChange}
            >

              <option value="">All statuses</option>

              <option value="NOT_EVALUATED">
                Not evaluated
              </option>

              <option value="EVALUATED">
                Evaluated
              </option>

              <option value="UNVERIFIABLE">
                Unverifiable
              </option>

            </select>

          </div>

          {/* From date */}

          <div className="col-xl-3 col-md-6">

            <label
              htmlFor="historyFromDate"
              className="form-label"
            >
              From date
            </label>

            <input
              id="historyFromDate"
              type="date"
              name="fromDate"
              className="form-control auth-input"
              value={filters.fromDate}
              max={filters.toDate || undefined}
              onChange={handleFilterChange}
            />

          </div>

          {/* To date */}

          <div className="col-xl-3 col-md-6">

            <label
              htmlFor="historyToDate"
              className="form-label"
            >
              To date
            </label>

            <input
              id="historyToDate"
              type="date"
              name="toDate"
              className="form-control auth-input"
              value={filters.toDate}
              min={filters.fromDate || undefined}
              onChange={handleFilterChange}
            />

          </div>

        </div>

        <small className="text-muted d-block mt-2">
          Date filters refer to the market reference date.
        </small>

        {filterError && (
          <p className="text-danger mt-2">
            {filterError}
          </p>
        )}

        {/* Filter actions */}

        <div className="d-flex flex-wrap gap-2 mt-3">

          <button
            type="submit"
            className="btn btn-dark btn-sm"
            disabled={loading || refreshing}
          >

            <i
              className="fa-solid fa-filter me-2"
              aria-hidden="true"
            />

            Apply filters

          </button>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={handleResetFilters}
            disabled={loading || refreshing}
          >
            Reset
          </button>

        </div>

      </form>

      {/* Initial error */}

      {!loading && error && (

        <div className="alert alert-danger">

          {error}

          <button
            type="button"
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={refreshHistory}
          >
            Try again
          </button>

        </div>

      )}

      {/* Refresh failure */}

      {refreshError && (

        <div className="alert alert-warning">

          History refresh failed. Showing the last
          successfully retrieved records.

          <div className="small mt-1">
            {refreshError}
          </div>

        </div>

      )}

      {/* Prediction history table */}

      <div className="table-responsive">

        <table
          className="table align-middle market-table"
          style={{ minWidth: "1450px" }}
        >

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

                  Loading prediction history...

                </td>

              </tr>
            )}

            {/* Error state */}

            {!loading && error && (
              <tr>

                <td
                  colSpan={columns.length}
                  className="text-center py-4 text-muted"
                >
                  Prediction history is currently unavailable.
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
                      No prediction records found.
                    </p>

                    <small className="text-muted">

                      Try changing the selected filters.
                      New forecasts and outcomes will
                      appear after synchronization
                      and evaluation.

                    </small>

                  </td>

                </tr>

              )}

            {/* Database records */}

            {!loading &&
              !error &&
              records.map((record) => (

                <PredictionHistoryRow
                  key={record._id}
                  record={record}
                />

              ))}

          </tbody>

        </table>

      </div>

      {/* Pagination */}

      {pagination && !loading && !error && (

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-3">

          <div>

            <p className="dashboard-card-subtitle mb-1">

              Showing {records.length} of{" "}

              {pagination.totalRecords.toLocaleString(
                "en-IN"
              )}{" "}

              matching records

            </p>

            <small className="text-muted">

              Page {pagination.page} of{" "}

              {Math.max(1, pagination.totalPages)}

            </small>

          </div>

          <div className="d-flex gap-2">

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={
                !pagination.hasPreviousPage ||
                refreshing
              }
              onClick={() =>
                changePage(pagination.page - 1)
              }
            >

              <i
                className="fa-solid fa-chevron-left me-2"
                aria-hidden="true"
              />

              Previous

            </button>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={
                !pagination.hasNextPage ||
                refreshing
              }
              onClick={() =>
                changePage(pagination.page + 1)
              }
            >

              Next

              <i
                className="fa-solid fa-chevron-right ms-2"
                aria-hidden="true"
              />

            </button>

          </div>

        </div>

      )}

      {/* Evaluation methodology */}

      <div className="mt-4">

        <p className="dashboard-card-subtitle mb-2">

          Actual returns use adjusted closing prices.
          Estimated prices are implied reference prices
          and may not be directly comparable with
          provider closing prices.

        </p>

        <p className="dashboard-card-subtitle mb-2">

          Prediction error is measured in percentage
          points (pp). Correct and Incorrect refer to
          direction prediction, not exact price accuracy.

        </p>

        <p className="dashboard-card-subtitle mb-2">

          Prospective timing indicates that a forecast
          was generated and stored before the first
          target trading session opened. Retrospective
          forecasts are reported separately.

        </p>

        <p className="dashboard-card-subtitle mb-0">

          Forecasts are experimental and intended for
          educational and paper trading purposes only.

        </p>

      </div>

    </section>
  );
}

export default PredictionHistory;
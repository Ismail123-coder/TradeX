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

const STATUS_LABELS = {
  NOT_EVALUATED: "Not evaluated",
  EVALUATED: "Evaluated",
  UNVERIFIABLE: "Unverifiable",
};

function PredictionHistory() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
  });

  const [query, setQuery] = useState({
    filters: { ...INITIAL_FILTERS },
    page: 1,
  });

  const [filterError, setFilterError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const [history, setHistory] = useState({
    key: "",
    data: null,
    pending: true,
    error: "",
    fetchedAt: null,
  });

  const queryKey = JSON.stringify(query);

  const current =
    history.key === queryKey ? history : null;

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

  // Retrieve persistent prediction history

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

  // Update filter values

  const handleFilterChange = (event) => {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFilterError("");
  };

  // Apply filters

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

  // Reset filters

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

  // Change pagination page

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
        View previously generated and permanently
        stored ML forecasts.
      </p>

      <div className="d-flex justify-content-between flex-wrap gap-2 mb-3">

        <small className="text-muted">
          Automatic refresh every 5 minutes
        </small>

        <small className="text-muted">
          Last API check:{" "}
          {formatDateTime(current?.fetchedAt)}
        </small>

      </div>

      <div className="paper-trading-banner mb-3">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />

        Actual market outcome evaluation is not
        enabled yet.
      </div>

      {/* Filters */}

      <form
        onSubmit={handleApplyFilters}
        className="mb-4"
      >

        <div className="row g-3">

          {/* Stock filter */}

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

          {/* Horizon filter */}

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

          {/* Status filter */}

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

      {/* Error states */}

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

      {refreshError && (
        <div className="alert alert-warning">

          History refresh failed. Showing the last
          successfully retrieved records.

          <div className="small mt-1">
            {refreshError}
          </div>

        </div>
      )}

      {/* History table */}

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

            {/* Loading */}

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

            {/* Error */}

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

            {/* Empty records */}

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
                      New forecasts will appear after
                      database synchronization.
                    </small>

                  </td>
                </tr>
              )}

            {/* Database records */}

            {!loading && !error &&
              records.map((record) => (

                <tr key={record._id}>

                  <td>
                    <strong>{record.symbol}</strong>

                    <div className="small text-muted">
                      {record.company}
                    </div>
                  </td>

                  <td>
                    {formatDateTime(record.generatedAt)}

                    <div className="small text-muted">
                      Saved:{" "}
                      {formatDateTime(record.createdAt)}
                    </div>
                  </td>

                  <td>
                    {record.asOfDate || "—"}
                  </td>

                  <td>
                    {record.horizon}{" "}
                    {record.horizon === 1
                      ? "Day"
                      : "Days"}
                  </td>

                  <td>
                    <strong>
                      {formatCurrency(
                        record.predictedPrice
                      )}
                    </strong>
                  </td>

                  {/* Outcome evaluation pending */}

                  <td className="text-muted">
                    —
                  </td>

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
                      {record.direction || "Unavailable"}
                    </span>

                    {Number.isFinite(
                      record.predictedReturnPct
                    ) && (
                      <div className="small text-muted">

                        {record.predictedReturnPct > 0
                          ? "+"
                          : ""}

                        {record.predictedReturnPct.toFixed(2)}%

                      </div>
                    )}

                  </td>

                  {/* Model information */}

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

                  {/* Evaluation status */}

                  <td>
                    <span
                      className={
                        record.evaluationStatus ===
                        "EVALUATED"
                          ? "badge bg-success"
                          : record.evaluationStatus ===
                            "UNVERIFIABLE"
                          ? "badge bg-warning text-dark"
                          : "badge bg-light text-dark border"
                      }
                    >
                      {STATUS_LABELS[
                        record.evaluationStatus
                      ] || "Unavailable"}
                    </span>
                  </td>

                </tr>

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

      <p className="dashboard-card-subtitle mt-3 mb-0">
        Historical forecasts are experimental estimates.
        Actual closing prices and prediction accuracy
        will be available after verified outcome evaluation.
      </p>

    </section>
  );
}

export default PredictionHistory;
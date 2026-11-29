import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
} from "lightweight-charts";

import api from "../../services/api";

import {
  formatMarketTime,
} from "../../hooks/useMarketData";

const ranges = [
  "1D",
  "1W",
  "1M",
  "3M",
  "1Y",
];

const formatPrice = (value) =>
  Number.isFinite(value)
    ? value.toFixed(2)
    : "—";

const formatIntradayTime = (time) =>
  typeof time === "number"
    ? new Date(time * 1000).toLocaleTimeString(
        "en-IN",
        {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Kolkata",
        }
      )
    : String(time);

// Chart rendering component

function ChartCanvas({ data, range }) {
  const chartRef = useRef(null);

  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    if (!chartRef.current || data.length === 0) {
      return;
    }

    const isIntraday = range === "1D";

    const chart = createChart(chartRef.current, {
      autoSize: true,

      layout: {
        background: { color: "#fffdf9" },
        textColor: "#8a8478",
        attributionLogo: true,
      },

      grid: {
        vertLines: { color: "#f1e8df" },
        horzLines: { color: "#e7ded2" },
      },

      rightPriceScale: {
        borderColor: "#e7ded2",
        scaleMargins: {
          top: 0.1,
          bottom: 0.3,
        },
      },

      timeScale: {
        borderColor: "#e7ded2",

        timeVisible: isIntraday,

        secondsVisible: false,

        ...(isIntraday && {
          tickMarkFormatter: formatIntradayTime,
        }),
      },

      ...(isIntraday && {
        localization: {
          timeFormatter: formatIntradayTime,
        },
      }),
    });

    // Candlestick series

    const candles = chart.addSeries(
      CandlestickSeries,
      {
        upColor: "#32734c",
        downColor: "#b3443f",

        wickUpColor: "#32734c",
        wickDownColor: "#b3443f",

        borderVisible: false,
      }
    );

    // Trading volume series

    const volume = chart.addSeries(
      HistogramSeries,
      {
        priceFormat: {
          type: "volume",
        },

        priceScaleId: "",

        priceLineVisible: false,

        lastValueVisible: false,
      }
    );

    volume.priceScale().applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });

    // Set actual historical candlesticks

    candles.setData(
      data.map((item) => ({
        time: item.time,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
      }))
    );

    // Set actual historical trading volume

    volume.setData(
      data
        .filter(
          (item) => Number.isFinite(item.volume)
        )
        .map((item) => ({
          time: item.time,

          value: item.volume,

          color:
            item.close >= item.open
              ? "#32734c66"
              : "#b3443f66",
        }))
    );

    // Display OHLC and volume when hovering

    const handleCrosshairMove = (param) => {
      const candle = param.seriesData.get(
        candles
      );

      const volumeData = param.seriesData.get(
        volume
      );

      setHovered(
        candle
          ? {
              ...candle,
              volume: volumeData?.value,
            }
          : null
      );
    };

    chart.subscribeCrosshairMove(
      handleCrosshairMove
    );

    chart.timeScale().fitContent();

    // Cleanup chart when component unmounts

    return () => {
      chart.unsubscribeCrosshairMove(
        handleCrosshairMove
      );

      chart.remove();
    };

  }, [data, range]);

  return (
    <>
      <div className="chart-ohlc">
        {hovered ? (
          <>
            O: {formatPrice(hovered.open)}
            {" | "}
            H: {formatPrice(hovered.high)}
            {" | "}
            L: {formatPrice(hovered.low)}
            {" | "}
            C: {formatPrice(hovered.close)}
            {" | "}
            V:{" "}
            {Number.isFinite(hovered.volume)
              ? hovered.volume.toLocaleString("en-IN")
              : "—"}
          </>
        ) : (
          "Hover over a candle to view OHLCV data."
        )}
      </div>

      <div
        ref={chartRef}
        className="stock-chart"
      />
    </>
  );
}

// Main StockChart component

function StockChart({ stock }) {
  const navigate = useNavigate();

  const [range, setRange] = useState("1M");

  const [history, setHistory] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);

  const symbol = stock.symbol;

  // Fetch historical market data

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const fetchHistory = async () => {
      setLoading(true);
      setError("");
      setHistory(null);

      try {
        const { data } = await api.get(
          `/api/market/history/${encodeURIComponent(symbol)}`,
          {
            params: {
              range,
            },

            signal: controller.signal,

            timeout: 20000,
          }
        );

        if (!active) return;

        if (
          !data.success ||
          !Array.isArray(data.candles)
        ) {
          throw new Error(
            "Invalid historical market data"
          );
        }

        setHistory(data);

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          navigate("/login", {
            replace: true,
            state: {
              message:
                "Your session has expired. Please log in.",
            },
          });

          return;
        }

        setError(
          error.response?.data?.message ||
            "Unable to retrieve historical data."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      active = false;
      controller.abort();
    };

  }, [symbol, range, retry, navigate]);

  const currentHistory =
    history?.symbol === symbol &&
    history?.range === range
      ? history
      : null;

  const isLoading =
    loading ||
    (!error && !currentHistory);

  return (
    <section className="dashboard-card">

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">

        <h3 className="dashboard-card-heading">
          Price performance
        </h3>

        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() =>
            setRetry((prev) => prev + 1)
          }
          disabled={isLoading}
          aria-label="Refresh chart"
        >
          <i
            className="fa-solid fa-rotate"
            aria-hidden="true"
          />
        </button>

      </div>

      <p className="dashboard-card-subtitle">
        {stock.symbol} · Yahoo Finance · May be delayed
      </p>

      {/* Range Selection */}

      <div className="market-filters mb-3">

        {ranges.map((item) => (
          <button
            key={item}
            type="button"
            className={
              range === item ? "active" : ""
            }
            onClick={() => {
              if (range !== item) {
                setLoading(true);
                setError("");
                setRange(item);
              }
            }}
            aria-pressed={range === item}
          >
            {item}
          </button>
        ))}

      </div>

      <p className="dashboard-card-subtitle">
        {range === "1D"
          ? "5-minute candles · IST · Latest available session"
          : "Daily candles"}
      </p>

      {/* Loading State */}

      {isLoading ? (

        <div className="text-center py-5">

          <div
            className="spinner-border text-success"
            role="status"
          >
            <span className="visually-hidden">
              Loading...
            </span>
          </div>

          <p className="dashboard-card-subtitle mt-3">
            Loading historical market data...
          </p>

        </div>

      ) : error ? (

        <div className="alert alert-warning">

          <p>{error}</p>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() =>
              setRetry((prev) => prev + 1)
            }
          >
            Try again
          </button>

        </div>

      ) : currentHistory.candles.length === 0 ? (

        <p className="dashboard-card-subtitle py-4">
          No historical data is available
          for this range.
        </p>

      ) : (

        <ChartCanvas
          key={`${symbol}:${range}:${retry}`}
          data={currentHistory.candles}
          range={range}
        />

      )}

      {/* Chart Data Information */}

      {currentHistory && (
        <div className="mt-3">

          <p className="dashboard-card-subtitle mb-1">
            Latest candle:{" "}
            {range === "1D"
              ? formatMarketTime(
                  currentHistory.latestBarAt
                )
              : currentHistory.latestTradingDate || "—"}
          </p>

          <p className="dashboard-card-subtitle mb-1">
            Last fetched:{" "}
            {formatMarketTime(
              currentHistory.fetchedAt
            )}
          </p>

          <p className="dashboard-card-subtitle mb-1">
            {currentHistory.candles.length} historical
            candles · Latest candle may be incomplete
          </p>

        </div>
      )}

      {/* TradingView Attribution */}

      <small>
        TradingView Lightweight Charts™ ·{" "}
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          TradingView, Inc.
        </a>
      </small>

    </section>
  );
}

export default StockChart;
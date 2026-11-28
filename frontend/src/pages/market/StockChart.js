import React, { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
} from "lightweight-charts";

const ranges = {
  "1W": 5,
  "1M": 20,
  "3M": 60,
};

// Generate illustrative data for frontend testing
function generateData(price) {
  const data = [];
  const date = new Date("2025-01-01T00:00:00Z");
  const round = (value) => Number(value.toFixed(2));

  while (data.length < 60) {
    const day = date.getUTCDay();

    if (day !== 0 && day !== 6) {
      const i = data.length;
      const close = round(
        price * (1 + Math.sin((i - 59) * 0.7) * 0.02
          + (i - 59) * 0.001)
      );

      const open = data[i - 1]?.close || round(close * 0.99);

      data.push({
        time: date.toISOString().split("T")[0],
        open,
        high: round(Math.max(open, close) * 1.005),
        low: round(Math.min(open, close) * 0.995),
        close,
        volume: 100000 + (i * 17321) % 900000,
      });
    }

    date.setUTCDate(date.getUTCDate() + 1);
  }

  return data;
}

function StockChart({ stock }) {
  const chartRef = useRef(null);
  const [range, setRange] = useState("1M");
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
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
        scaleMargins: { top: 0.1, bottom: 0.3 },
      },

      timeScale: {
        borderColor: "#e7ded2",
      },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#32734c",
      downColor: "#b3443f",
      wickUpColor: "#32734c",
      wickDownColor: "#b3443f",
      borderVisible: false,
    });

    const volume = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "",
      priceLineVisible: false,
      lastValueVisible: false,
    });

    volume.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    const data = generateData(stock.price).slice(-ranges[range]);

    candles.setData(data);

    volume.setData(
      data.map((item) => ({
        time: item.time,
        value: item.volume,
        color: item.close >= item.open
          ? "#32734c66"
          : "#b3443f66",
      }))
    );

    chart.subscribeCrosshairMove((param) => {
      setHovered(param.seriesData.get(candles) || null);
    });

    chart.timeScale().fitContent();

    return () => chart.remove();
  }, [stock.price, range]);

  return (
    <section className="dashboard-card">
      <h3 className="dashboard-card-heading">
        Price performance
      </h3>

      <p className="dashboard-card-subtitle">
        {stock.symbol} · Synthetic data · Not live
      </p>

      <div className="market-filters mb-3">
        {Object.keys(ranges).map((item) => (
          <button
            key={item}
            type="button"
            className={range === item ? "active" : ""}
            onClick={() => {
              setRange(item);
              setHovered(null);
            }}
            aria-pressed={range === item}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="chart-ohlc">
        {hovered
          ? `O: ${hovered.open} | H: ${hovered.high} |
             L: ${hovered.low} | C: ${hovered.close}`
          : "Hover over a candle to view OHLC prices."}
      </div>

      <div ref={chartRef} className="stock-chart" />

      <p className="dashboard-card-subtitle mt-3 mb-1">
        Illustrative prices and volume · Last updated: —
      </p>

      <small>
        TradingView Lightweight Charts™ · Copyright © 2025{" "}
        <a href="https://www.tradingview.com/">
          TradingView, Inc.
        </a>
      </small>
    </section>
  );
}

export default StockChart;
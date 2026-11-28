import React, { useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import AIPredictionPreview from "../dashboard/AIPredictionPreview";
import ModelPerformance from "./ModelPerformance";
import PredictionHistory from "./PredictionHistory";
import stocks from "../market/stockData";

function Predictions() {
  const [symbol, setSymbol] = useState("RELIANCE");

  const stock = stocks.find(
    (item) => item.symbol === symbol
  );

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        AI Predictions
      </h2>

      <p className="dashboard-subtitle">
        Explore AI-assisted stock market forecasts.
      </p>

      <div className="paper-trading-banner">
        <i
          className="fa-solid fa-circle-info me-2"
          aria-hidden="true"
        />
        AI forecasts are estimates, not guaranteed returns
        or personalized investment advice.
      </div>

      <div className="row g-3 mb-4">

        {/* Stock Selection */}
        <div className="col-lg-5">
          <section className="dashboard-card">
            <h3 className="dashboard-card-heading">
              Select stock
            </h3>

            <div className="auth-form-group">
              <label htmlFor="predictionStock">
                Stock symbol
              </label>

              <select
                id="predictionStock"
                className="form-select auth-input"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
              >
                {stocks.map((item) => (
                  <option
                    key={item.symbol}
                    value={item.symbol}
                  >
                    {item.symbol} - {item.company}
                  </option>
                ))}
              </select>
            </div>

            <h3 className="stock-details-price">
              {stock.price.toLocaleString("en-IN", {
                style: "currency",
                currency: "INR",
              })}
            </h3>

            <p className="dashboard-card-subtitle mt-2">
              Reference price · Sample data · Not live
            </p>

            <p className="dashboard-subtitle">
              {stock.company} · {stock.exchange}
            </p>

            <p className="dashboard-card-subtitle mb-0">
              Historical market data will be used to
              generate stock price forecasts.
            </p>
          </section>
        </div>

        {/* AI Forecast */}
        <div className="col-lg-7">
          <AIPredictionPreview
            symbol={symbol}
            showDetails
          />
        </div>
      </div>

      <ModelPerformance />

      <PredictionHistory />
    </DashboardLayout>
  );
}

export default Predictions;
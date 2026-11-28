import React from "react";

const marketData = [
  { name: "NIFTY 50", price: 24854.05, change: 0.62 },
  { name: "SENSEX", price: 81381.36, change: 0.58 },
  { name: "NIFTY BANK", price: 56142.80, change: -0.14 },
];

function MarketOverview() {
  return (
    <section className="dashboard-card">

      <h3 className="dashboard-card-heading">
        Market overview
      </h3>

      <p className="dashboard-card-subtitle">
        SAMPLE DATA · NSE / BSE · Not live
      </p>

      {marketData.map(({ name, price, change }) => (
        <div className="market-index-row" key={name}>

          <span className="index-name">{name}</span>

          <span className="index-price">
            {price.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>

          <span className={change >= 0 ? "positive" : "negative"}>
            {change > 0 ? "+" : ""}
            {change.toFixed(2)}%
          </span>

        </div>
      ))}

    </section>
  );
}

export default MarketOverview;
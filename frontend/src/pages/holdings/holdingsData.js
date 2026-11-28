import stocks from "../market/stockData";

const sampleHoldings = [
  { symbol: "RELIANCE", quantity: 10, avgPrice: 1420 },
  { symbol: "TCS", quantity: 8, avgPrice: 3310 },
  { symbol: "INFY", quantity: 20, avgPrice: 1480 },
  { symbol: "HDFCBANK", quantity: 15, avgPrice: 980 },
];

const holdings = sampleHoldings.map((holding) => {
  const stock = stocks.find(
    (item) => item.symbol === holding.symbol
  );

  const currentPrice = stock.price;
  const investedValue = holding.quantity * holding.avgPrice;
  const currentValue = holding.quantity * currentPrice;
  const pnl = currentValue - investedValue;
  const pnlPercent = (pnl / investedValue) * 100;

  return {
    ...holding,
    currentPrice,
    investedValue,
    currentValue,
    pnl,
    pnlPercent,
  };
});

export default holdings;
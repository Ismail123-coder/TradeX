const YahooFinance = require("yahoo-finance2").default;

const yahooFinance = new YahooFinance();

const instruments = [
  {
    symbol: "RELIANCE",
    providerSymbol: "RELIANCE.NS",
    name: "Reliance Industries",
    exchange: "NSE",
    type: "stock",
  },
  {
    symbol: "TCS",
    providerSymbol: "TCS.NS",
    name: "Tata Consultancy Services",
    exchange: "NSE",
    type: "stock",
  },
  {
    symbol: "INFY",
    providerSymbol: "INFY.NS",
    name: "Infosys",
    exchange: "NSE",
    type: "stock",
  },
  {
    symbol: "HDFCBANK",
    providerSymbol: "HDFCBANK.NS",
    name: "HDFC Bank",
    exchange: "NSE",
    type: "stock",
  },
  {
    symbol: "ITC",
    providerSymbol: "ITC.NS",
    name: "ITC Limited",
    exchange: "NSE",
    type: "stock",
  },
  {
    symbol: "NIFTY50",
    providerSymbol: "^NSEI",
    name: "NIFTY 50",
    exchange: "NSE",
    type: "index",
  },
  {
    symbol: "SENSEX",
    providerSymbol: "^BSESN",
    name: "SENSEX",
    exchange: "BSE",
    type: "index",
  },
  {
    symbol: "BANKNIFTY",
    providerSymbol: "^NSEBANK",
    name: "NIFTY BANK",
    exchange: "NSE",
    type: "index",
  },
];

const CACHE_DURATION = 60 * 1000;

let cachedData = null;
let lastFetched = 0;
let pendingRequest = null;

const validNumber = (value) =>
  Number.isFinite(value) ? value : null;

const formatQuote = (instrument, quote) => {
  const price = validNumber(quote?.regularMarketPrice);

  return {
    ...instrument,

    price,

    change: validNumber(
      quote?.regularMarketChange
    ),

    changePercent: validNumber(
      quote?.regularMarketChangePercent
    ),

    open: validNumber(
      quote?.regularMarketOpen
    ),

    high: validNumber(
      quote?.regularMarketDayHigh
    ),

    low: validNumber(
      quote?.regularMarketDayLow
    ),

    previousClose: validNumber(
      quote?.regularMarketPreviousClose
    ),

    volume: validNumber(
      quote?.regularMarketVolume
    ),

    currency: quote?.currency || null,

    marketState: quote?.marketState || "UNKNOWN",

    lastUpdated: quote?.regularMarketTime || null,

    dataStatus:
      price === null
        ? "unavailable"
        : "may_be_delayed",
  };
};

const fetchMarketData = async () => {
  const providerSymbols = instruments.map(
    (instrument) => instrument.providerSymbol
  );

  const quotes = await yahooFinance.quote(
    providerSymbols
  );

  const data = instruments.map((instrument) => {
    const quote = quotes.find(
      (item) =>
        item.symbol === instrument.providerSymbol
    );

    return formatQuote(instrument, quote);
  });

  if (data.every((item) => item.price === null)) {
    throw new Error("Market data unavailable");
  }

  const result = {
    source: "Yahoo Finance",
    fetchedAt: new Date().toISOString(),

    stocks: data.filter(
      (item) => item.type === "stock"
    ),

    indices: data.filter(
      (item) => item.type === "index"
    ),
  };

  cachedData = result;
  lastFetched = Date.now();

  return result;
};

const getMarketData = async () => {
  if (
    cachedData &&
    Date.now() - lastFetched < CACHE_DURATION
  ) {
    return cachedData;
  }

  if (pendingRequest) {
    return pendingRequest;
  }

  pendingRequest = fetchMarketData();

  try {
    return await pendingRequest;
  } finally {
    pendingRequest = null;
  }
};

module.exports = {
  getMarketData,
};
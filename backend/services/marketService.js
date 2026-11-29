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

// Cache configuration

const CACHE_DURATION = 60 * 1000;
const HISTORY_CACHE_DURATION = 5 * 60 * 1000;

let cachedData = null;
let lastFetched = 0;
let pendingRequest = null;

const historyCache = new Map();
const pendingHistoryRequests = new Map();

// Supported historical ranges

const historyRanges = {
  "1D": { days: 7, interval: "5m" },
  "1W": { days: 7, interval: "1d" },
  "1M": { days: 30, interval: "1d" },
  "3M": { days: 90, interval: "1d" },
  "1Y": { days: 365, interval: "1d" },
};

const validNumber = (value) =>
  Number.isFinite(value) ? value : null;

// Convert a timestamp to its Indian trading date

const getTradingDate = (date) =>
  new Date(
    date.getTime() + 330 * 60 * 1000
  ).toISOString().slice(0, 10);

// Find supported stock

const findStock = (symbol) =>
  instruments.find(
    (item) =>
      item.symbol === symbol &&
      item.type === "stock"
  );

// Format market quote

const formatQuote = (instrument, quote) => {
  const price = validNumber(
    quote?.regularMarketPrice
  );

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

// Fetch current market quotes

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

// Return cached market data when available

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

// Fetch historical OHLCV data

const fetchHistoricalData = async (
  instrument,
  range
) => {
  const { days, interval } = historyRanges[range];

  const period2 = new Date();

  const period1 = new Date(
    period2.getTime() -
      days * 24 * 60 * 60 * 1000
  );

  const result = await yahooFinance.chart(
    instrument.providerSymbol,
    {
      period1,
      period2,
      interval,
      return: "array",
    }
  );

  if (!Array.isArray(result.quotes)) {
    throw new Error("Invalid historical data response");
  }

  const isIntraday = range === "1D";

  let records = result.quotes
    .filter((item) => {
      if (!item.date) return false;

      const date = new Date(item.date);

      return (
        Number.isFinite(date.getTime()) &&
        [
          item.open,
          item.high,
          item.low,
          item.close,
        ].every(Number.isFinite) &&
        item.high >= Math.max(item.open, item.close) &&
        item.low <= Math.min(item.open, item.close)
      );
    })
    .map((item) => {
      const date = new Date(item.date);

      return {
        time: isIntraday
          ? Math.floor(date.getTime() / 1000)
          : getTradingDate(date),

        tradingDate: getTradingDate(date),

        timestamp: date.toISOString(),

        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,

        volume: validNumber(item.volume),
      };
    })
    .sort(
      (a, b) =>
        new Date(a.timestamp) -
        new Date(b.timestamp)
    );

  // For 1D, display the latest available trading session.
  // This also works when the market is closed on weekends.

  if (isIntraday && records.length > 0) {
    const latestTradingDate =
      records[records.length - 1].tradingDate;

    records = records.filter(
      (item) =>
        item.tradingDate === latestTradingDate
    );
  }

  // Remove duplicate candle timestamps

  const uniqueRecords = [
    ...new Map(
      records.map((item) => [item.time, item])
    ).values(),
  ];

  return {
    symbol: instrument.symbol,

    providerSymbol: instrument.providerSymbol,

    exchange: instrument.exchange,

    currency: result.meta?.currency || null,

    source: "Yahoo Finance",

    range,

    interval,

    fetchedAt: new Date().toISOString(),

    latestBarAt:
      uniqueRecords[uniqueRecords.length - 1]
        ?.timestamp || null,

    latestTradingDate:
      uniqueRecords[uniqueRecords.length - 1]
        ?.tradingDate || null,

    candles: uniqueRecords.map((item) => ({
      time: item.time,
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close,
      volume: item.volume,
    })),
  };
};

// Historical data with caching

const getHistoricalData = async (symbol, range) => {
  const instrument = findStock(symbol);

  if (!instrument) {
    const error = new Error("Stock not supported");
    error.statusCode = 404;
    throw error;
  }

  if (!Object.hasOwn(historyRanges, range)) {
    const error = new Error("Invalid chart range");
    error.statusCode = 400;
    throw error;
  }

  const cacheKey = `${symbol}:${range}`;

  const cached = historyCache.get(cacheKey);

  const cacheDuration =
    range === "1D"
      ? CACHE_DURATION
      : HISTORY_CACHE_DURATION;

  if (
    cached &&
    Date.now() - cached.timestamp < cacheDuration
  ) {
    return cached.data;
  }

  if (pendingHistoryRequests.has(cacheKey)) {
    return pendingHistoryRequests.get(cacheKey);
  }

  const request = fetchHistoricalData(
    instrument,
    range
  );

  pendingHistoryRequests.set(cacheKey, request);

  try {
    const data = await request;

    historyCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
    });

    return data;
  } finally {
    pendingHistoryRequests.delete(cacheKey);
  }
};

module.exports = {
  getMarketData,
  getHistoricalData,
};
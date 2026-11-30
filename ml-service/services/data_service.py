import time
import os

from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4

import pandas as pd
import yfinance as yf


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

INFERENCE_DIR = BASE_DIR / "data" / "inference"

RAW_DATA_DIR = INFERENCE_DIR / "raw"

OUTPUT_FILE = RAW_DATA_DIR / "all_stocks.csv"


# Supported TradeX stocks

STOCKS = {
    "RELIANCE": "RELIANCE.NS",
    "TCS": "TCS.NS",
    "INFY": "INFY.NS",
    "HDFCBANK": "HDFCBANK.NS",
    "ITC": "ITC.NS"
}


# Data collection configuration

HISTORY_YEARS = 10

INTERVAL = "1d"

REQUEST_TIMEOUT = 30

REQUEST_DELAY = 2

MARKET_TIMEZONE = "Asia/Kolkata"


# Required dataset columns

REQUIRED_COLUMNS = [
    "Date",
    "Open",
    "High",
    "Low",
    "Close",
    "Adj Close",
    "Volume",
    "Dividends",
    "Stock Splits"
]


class MarketDataError(Exception):
    pass


# Calculate historical date range

def get_date_range():

    end_date = pd.Timestamp.now(
        tz=MARKET_TIMEZONE
    ).normalize()

    start_date = end_date - pd.DateOffset(
        years=HISTORY_YEARS
    )

    return (
        start_date.strftime("%Y-%m-%d"),
        end_date.strftime("%Y-%m-%d")
    )


# Download data for an individual stock

def download_stock_data(
    symbol,
    ticker,
    start_date,
    end_date
):

    print(f"\nDownloading {symbol} ({ticker})...")

    stock = yf.Ticker(ticker)

    data = stock.history(
        start=start_date,
        end=end_date,
        interval=INTERVAL,
        auto_adjust=False,
        actions=True,
        keepna=True,
        timeout=REQUEST_TIMEOUT
    )

    # Validate provider response

    if data.empty:

        raise MarketDataError(
            f"No historical data received for {symbol}"
        )

    if not isinstance(data.index, pd.DatetimeIndex):

        raise MarketDataError(
            f"Invalid date index for {symbol}"
        )

    # Preserve Indian trading dates

    if data.index.tz is not None:

        data.index = data.index.tz_convert(
            MARKET_TIMEZONE
        )

    data.index.name = "Date"

    data = data.reset_index()

    data["Date"] = pd.to_datetime(
        data["Date"]
    ).dt.strftime("%Y-%m-%d")

    # Validate dataset columns

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in data.columns
    ]

    if missing_columns:

        raise MarketDataError(
            f"Missing columns for {symbol}: "
            f"{missing_columns}"
        )

    data = data[REQUIRED_COLUMNS].copy()

    # Add stock identification

    data.insert(0, "Symbol", symbol)

    data.insert(1, "Exchange", "NSE")

    # Exclude current and future trading dates

    data = data[
        (data["Date"] >= start_date)
        & (data["Date"] < end_date)
    ].copy()

    # Arrange chronologically

    data = data.sort_values(
        "Date"
    ).reset_index(drop=True)

    if data.empty:

        raise MarketDataError(
            f"No valid dated records for {symbol}"
        )

    if data["Close"].notna().sum() == 0:

        raise MarketDataError(
            f"No closing prices received for {symbol}"
        )

    print(f"Records received: {len(data)}")

    print(
        f"Date range: {data['Date'].min()} "
        f"to {data['Date'].max()}"
    )

    return data


# Collect market data for all supported stocks

def collect_market_data():

    start_date, end_date = get_date_range()

    print("=" * 60)

    print("TradeX Dynamic Market Data Collection")

    print("=" * 60)

    print(f"Start date: {start_date}")

    print(f"End date (exclusive): {end_date}")

    print(f"Supported stocks: {len(STOCKS)}")

    datasets = []

    failed_stocks = []

    latest_dates = {}

    for index, (symbol, ticker) in enumerate(
        STOCKS.items()
    ):

        try:

            data = download_stock_data(
                symbol,
                ticker,
                start_date,
                end_date
            )

            datasets.append(data)

            latest_dates[symbol] = data["Date"].max()

        except Exception as error:

            print(f"Download failed for {symbol}")

            print(f"Error: {error}")

            failed_stocks.append(symbol)

        # Space out provider requests

        if index < len(STOCKS) - 1:

            time.sleep(REQUEST_DELAY)

    # Reject incomplete collections

    if failed_stocks:

        raise MarketDataError(
            "Market data collection incomplete. "
            "Failed stocks: "
            + ", ".join(failed_stocks)
        )

    # Require a consistent latest observed trading date

    if len(set(latest_dates.values())) != 1:

        raise MarketDataError(
            "Latest trading dates are inconsistent "
            f"across supported stocks: {latest_dates}"
        )

    # Combine datasets

    combined_data = pd.concat(
        datasets,
        ignore_index=True
    )

    combined_data = combined_data.sort_values(
        ["Symbol", "Date"]
    ).reset_index(drop=True)

    metadata = {
        "source": "Yahoo Finance",

        "downloaded_at_utc": datetime.now(
            timezone.utc
        ).isoformat(),

        "requested_start_date": start_date,

        "requested_end_date_exclusive": end_date,

        "latest_market_date": max(
            latest_dates.values()
        ),

        "interval": INTERVAL,

        "total_records": len(combined_data),

        "stocks": latest_dates
    }

    return combined_data, metadata


# Save inference dataset safely

def save_market_data(data):

    RAW_DATA_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    temporary_file = RAW_DATA_DIR / (
        f"all_stocks_{uuid4().hex}.tmp"
    )

    try:

        data.to_csv(
            temporary_file,
            index=False,
            encoding="utf-8"
        )

        # Replace only after the new file is written

        os.replace(
            temporary_file,
            OUTPUT_FILE
        )

    finally:

        if temporary_file.exists():

            temporary_file.unlink()

    return OUTPUT_FILE


# Main refresh function
# This will later be called by our scheduler

def refresh_market_data():

    data, metadata = collect_market_data()

    output_file = save_market_data(data)

    print("\n" + "=" * 60)

    print("Market data collection completed")

    print("=" * 60)

    print(
        f"Stocks collected: {len(metadata['stocks'])}"
    )

    print(
        f"Total records: {metadata['total_records']}"
    )

    print(
        f"Latest market date: "
        f"{metadata['latest_market_date']}"
    )

    print(f"Dataset saved: {output_file}")

    print("Original training datasets unchanged.")

    return data, metadata


# Manual execution

if __name__ == "__main__":

    try:

        refresh_market_data()

    except Exception as error:

        print(f"\nMarket data refresh failed: {error}")

        raise SystemExit(1)
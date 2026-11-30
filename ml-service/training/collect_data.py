import json
import time
from pathlib import Path
from datetime import datetime, timezone

import pandas as pd
import yfinance as yf


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

RAW_DATA_DIR = BASE_DIR / "data" / "raw"

RAW_DATA_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# Supported TradeX stocks

STOCKS = {
    "RELIANCE": "RELIANCE.NS",
    "TCS": "TCS.NS",
    "INFY": "INFY.NS",
    "HDFCBANK": "HDFCBANK.NS",
    "ITC": "ITC.NS"
}


# Historical data configuration

END_DATE = pd.Timestamp.now(
    tz="Asia/Kolkata"
).normalize()

START_DATE = END_DATE - pd.DateOffset(years=10)

START_DATE = START_DATE.strftime("%Y-%m-%d")
END_DATE = END_DATE.strftime("%Y-%m-%d")

INTERVAL = "1d"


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


def download_stock_data(symbol, ticker):

    print(f"\nDownloading {symbol} ({ticker})...")

    stock = yf.Ticker(ticker)

    data = stock.history(
        start=START_DATE,
        end=END_DATE,
        interval=INTERVAL,
        auto_adjust=False,
        actions=True,
        keepna=True,
        timeout=30
    )

    # Check whether data is available

    if data.empty:
        raise ValueError(
            f"No historical data received for {symbol}"
        )

    # Preserve Indian trading dates

    if data.index.tz is not None:
        data.index = data.index.tz_convert(
            "Asia/Kolkata"
        )

    data.index.name = "Date"

    data = data.reset_index()

    data["Date"] = pd.to_datetime(
        data["Date"]
    ).dt.strftime("%Y-%m-%d")

    # Check required columns

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in data.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing columns for {symbol}: "
            f"{missing_columns}"
        )

    # Keep the required dataset columns

    data = data[REQUIRED_COLUMNS].copy()

    # Add stock identification

    data.insert(0, "Symbol", symbol)
    data.insert(1, "Exchange", "NSE")

    # Arrange chronologically

    data = data.sort_values("Date").reset_index(
        drop=True
    )

    # Exclude the current trading date

    data = data[
        (data["Date"] >= START_DATE) &
        (data["Date"] < END_DATE)
    ].reset_index(drop=True)

    if data.empty:
        raise ValueError(
            f"No valid dated records for {symbol}"
        )

    if data["Close"].notna().sum() == 0:
        raise ValueError(
            f"No closing prices received for {symbol}"
        )

    # Report data quality without changing raw data

    duplicate_count = int(
        data["Date"].duplicated().sum()
    )

    missing_values = {
        column: int(count)
        for column, count in data.isna().sum().items()
    }

    print(f"Records received: {len(data)}")

    print(
        f"Date range: {data['Date'].min()} "
        f"to {data['Date'].max()}"
    )

    print(f"Duplicate dates: {duplicate_count}")

    print(
        f"Missing values: "
        f"{sum(missing_values.values())}"
    )

    metadata = {
        "symbol": symbol,
        "ticker": ticker,
        "rows": len(data),
        "first_date": data["Date"].min(),
        "last_date": data["Date"].max(),
        "duplicate_dates": duplicate_count,
        "missing_values": missing_values
    }

    return data, metadata


def collect_all_data():

    print("=" * 55)
    print("TradeX Historical Stock Data Collection")
    print("=" * 55)

    print(f"Start date: {START_DATE}")
    print(f"End date (exclusive): {END_DATE}")
    print(f"Interval: {INTERVAL}")
    print(f"Total stocks: {len(STOCKS)}")

    datasets = []
    metadata = []
    failed_stocks = []

    # Download every supported stock

    for symbol, ticker in STOCKS.items():

        try:
            data, stock_metadata = download_stock_data(
                symbol,
                ticker
            )

            datasets.append(data)
            metadata.append(stock_metadata)

        except Exception as error:

            print(f"Failed to download {symbol}")
            print(f"Error: {error}")

            failed_stocks.append(symbol)

        # Space out requests to the data provider

        time.sleep(2)

    # Avoid saving a silently incomplete dataset

    if failed_stocks:

        print("\nData collection incomplete.")

        print(
            "Failed stocks:",
            ", ".join(failed_stocks)
        )

        print(
            "No new dataset files were saved. "
            "Resolve the errors and run again."
        )

        raise SystemExit(1)

    # Save individual stock datasets

    for data, stock_metadata in zip(
        datasets,
        metadata
    ):

        symbol = stock_metadata["symbol"]

        file_path = RAW_DATA_DIR / f"{symbol}.csv"

        data.to_csv(
            file_path,
            index=False,
            encoding="utf-8"
        )

        print(f"Saved: {file_path.name}")

    # Combine all stock datasets

    combined_data = pd.concat(
        datasets,
        ignore_index=True
    )

    combined_data = combined_data.sort_values(
        ["Symbol", "Date"]
    ).reset_index(drop=True)

    combined_path = RAW_DATA_DIR / "all_stocks.csv"

    combined_data.to_csv(
        combined_path,
        index=False,
        encoding="utf-8"
    )

    # Save collection information for reproducibility

    manifest = {
        "source": "Yahoo Finance",
        "downloaded_at_utc": datetime.now(
            timezone.utc
        ).isoformat(),
        "requested_start_date": START_DATE,
        "requested_end_date_exclusive": END_DATE,
        "interval": INTERVAL,
        "auto_adjust": False,
        "yfinance_version": yf.__version__,
        "pandas_version": pd.__version__,
        "total_records": len(combined_data),
        "stocks": metadata
    }

    manifest_path = RAW_DATA_DIR / "manifest.json"

    with manifest_path.open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            manifest,
            file,
            indent=4
        )

    # Display final summary

    print("\n" + "=" * 55)
    print("Data collection completed successfully")
    print("=" * 55)

    print(f"Stocks collected: {len(datasets)}")
    print(f"Total records: {len(combined_data)}")
    print(f"Dataset directory: {RAW_DATA_DIR}")
    print(f"Combined dataset: {combined_path.name}")
    print("Metadata saved: manifest.json")


if __name__ == "__main__":
    collect_all_data()
    
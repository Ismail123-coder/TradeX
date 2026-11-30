import json
from pathlib import Path
from datetime import datetime, timezone

import numpy as np
import pandas as pd


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

RAW_DATA_DIR = BASE_DIR / "data" / "raw"

PROCESSED_DATA_DIR = BASE_DIR / "data" / "processed"

PROCESSED_DATA_DIR.mkdir(
    parents=True,
    exist_ok=True
)

INPUT_FILE = RAW_DATA_DIR / "all_stocks.csv"


# Supported stocks

SUPPORTED_STOCKS = [
    "RELIANCE",
    "TCS",
    "INFY",
    "HDFCBANK",
    "ITC"
]


# Required columns

REQUIRED_COLUMNS = [
    "Symbol",
    "Exchange",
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

PRICE_COLUMNS = [
    "Open",
    "High",
    "Low",
    "Close",
    "Adj Close"
]

NUMERIC_COLUMNS = PRICE_COLUMNS + [
    "Volume",
    "Dividends",
    "Stock Splits"
]


def load_data():

    print("\nLoading raw dataset...")

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            "Raw dataset not found. "
            "Run training/collect_data.py first."
        )

    df = pd.read_csv(INPUT_FILE)

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in df.columns
    ]

    if missing_columns:

        raise ValueError(
            f"Missing required columns: {missing_columns}"
        )

    if df.empty:

        raise ValueError("Raw dataset is empty")

    print(f"Original records: {len(df)}")

    return df[REQUIRED_COLUMNS].copy()


def standardize_data(df):

    print("\nStandardizing dataset...")

    # Standardize stock identifiers

    df["Symbol"] = (
        df["Symbol"]
        .astype("string")
        .str.strip()
        .str.upper()
    )

    df["Exchange"] = (
        df["Exchange"]
        .astype("string")
        .str.strip()
        .str.upper()
    )

    # Validate stock identifiers

    if not df["Symbol"].isin(SUPPORTED_STOCKS).all():

        raise ValueError(
            "Dataset contains unsupported stock symbols"
        )

    if not df["Exchange"].eq("NSE").fillna(False).all():

        raise ValueError(
            "Dataset contains invalid exchanges"
        )

    # Convert dates

    df["Date"] = pd.to_datetime(
        df["Date"],
        format="%Y-%m-%d",
        errors="coerce"
    )

    if df["Date"].isna().any():

        raise ValueError(
            "Dataset contains invalid trading dates"
        )

    # Ensure all records precede today's date

    today = (
        pd.Timestamp.now(tz="Asia/Kolkata")
        .normalize()
        .tz_localize(None)
    )

    if (df["Date"] >= today).any():

        raise ValueError(
            "Dataset contains current or future dates"
        )

    # Remove completely identical records

    original_count = len(df)

    df = df.drop_duplicates().copy()

    duplicates_removed = original_count - len(df)

    # Detect conflicting records for the same stock/date

    duplicate_dates = df.duplicated(
        subset=["Symbol", "Exchange", "Date"],
        keep=False
    )

    if duplicate_dates.any():

        print(df.loc[duplicate_dates])

        raise ValueError(
            "Conflicting records found for identical "
            "stock symbols and trading dates"
        )

    # Convert numeric columns

    for column in NUMERIC_COLUMNS:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    # Arrange chronologically

    df = df.sort_values(
        ["Symbol", "Date"]
    ).reset_index(drop=True)

    print(
        f"Identical duplicates removed: "
        f"{duplicates_removed}"
    )

    return df, duplicates_removed


def validate_data(df):

    print("\nValidating historical records...")

    # Detect missing and non-finite prices

    valid_prices = (
        np.isfinite(df[PRICE_COLUMNS]).all(axis=1)
        & df[PRICE_COLUMNS].gt(0).all(axis=1)
    )

    # Validate OHLC relationships

    valid_ohlc = (
        (df["High"] >= df["Open"])
        & (df["High"] >= df["Close"])
        & (df["High"] >= df["Low"])
        & (df["Low"] <= df["Open"])
        & (df["Low"] <= df["Close"])
    )

    # Validate trading volume

    volume = df["Volume"]

    valid_volume = (
        np.isfinite(volume)
        & volume.ge(0)
        & volume.lt(2**63)
        & volume.mod(1).eq(0)
    )

    # Validate corporate action fields

    valid_actions = (
        np.isfinite(df["Dividends"])
        & df["Dividends"].ge(0)
        & np.isfinite(df["Stock Splits"])
        & df["Stock Splits"].ge(0)
    )

    # Calculate adjusted price factor

    adjustment_factor = (
        df["Adj Close"] / df["Close"]
    )

    valid_adjustment = (
        np.isfinite(adjustment_factor)
        & adjustment_factor.gt(0)
    )

    adjusted_prices = df[
        ["Open", "High", "Low"]
    ].mul(adjustment_factor, axis=0)

    valid_adjusted_prices = (
        np.isfinite(adjusted_prices).all(axis=1)
        & adjusted_prices.gt(0).all(axis=1)
    )

    # Record validation failures

    validation_errors = pd.DataFrame({
        "Invalid or missing price": ~valid_prices,
        "Invalid OHLC relationship": ~valid_ohlc,
        "Invalid or missing volume": ~valid_volume,
        "Invalid corporate action": ~valid_actions,
        "Invalid price adjustment": (
            ~valid_adjustment
            | ~valid_adjusted_prices
        )
    })

    invalid_rows = validation_errors.any(axis=1)

    # Assign segment numbers before removing invalid rows
    # This prevents future rolling calculations from
    # silently crossing known invalid observations.

    df["Segment"] = (
        invalid_rows
        .astype(int)
        .groupby(df["Symbol"])
        .cumsum()
        + 1
    )

    # Preserve invalid records for inspection

    rejected = df.loc[invalid_rows].copy()

    rejected["Rejection Reason"] = [
    "; ".join(
        column
        for column, failed in zip(
            validation_errors.columns, row
        )
        if failed
    )
    for row in validation_errors.loc[
        invalid_rows
    ].itertuples(index=False, name=None)
    ]

    # Retain only valid records

    cleaned = df.loc[~invalid_rows].copy()

    print(f"Invalid records: {len(rejected)}")
    print(f"Valid records: {len(cleaned)}")

    return cleaned, rejected


def adjust_prices(df):

    print("\nCalculating adjusted prices...")

    df["Adjustment Factor"] = (
        df["Adj Close"] / df["Close"]
    )

    df["Adj Open"] = (
        df["Open"] * df["Adjustment Factor"]
    )

    df["Adj High"] = (
        df["High"] * df["Adjustment Factor"]
    )

    df["Adj Low"] = (
        df["Low"] * df["Adjustment Factor"]
    )

    # Convert volume to integer

    df["Volume"] = df["Volume"].astype("int64")

    # Final column order

    columns = [
        "Symbol",
        "Exchange",
        "Date",
        "Segment",
        "Open",
        "High",
        "Low",
        "Close",
        "Adj Open",
        "Adj High",
        "Adj Low",
        "Adj Close",
        "Volume",
        "Dividends",
        "Stock Splits",
        "Adjustment Factor"
    ]

    return df[columns].copy()


def generate_report(
    raw,
    cleaned,
    rejected,
    duplicates_removed
):

    print("\nGenerating data quality report...")

    report = {
        "generated_at_utc": datetime.now(
            timezone.utc
        ).isoformat(),

        "source": "Yahoo Finance",

        "original_records": int(len(raw)),

        "duplicates_removed": int(
            duplicates_removed
        ),

        "invalid_records": int(len(rejected)),

        "cleaned_records": int(len(cleaned)),

        "retention_percentage": round(
            len(cleaned) / len(raw) * 100,
            2
        ),

        "original_missing_values": {
            column: int(value)
            for column, value
            in raw.isna().sum().items()
        },

        "stocks": {}
    }

    for symbol in SUPPORTED_STOCKS:

        stock_data = cleaned[
            cleaned["Symbol"] == symbol
        ]

        if stock_data.empty:

            raise ValueError(
                f"No valid records remaining for {symbol}"
            )

        stock_rejected = rejected[
            rejected["Symbol"] == symbol
        ]

        report["stocks"][symbol] = {
            "records": int(len(stock_data)),

            "rejected_records": int(
                len(stock_rejected)
            ),

            "start_date": (
                stock_data["Date"]
                .min()
                .strftime("%Y-%m-%d")
            ),

            "end_date": (
                stock_data["Date"]
                .max()
                .strftime("%Y-%m-%d")
            ),

            "missing_values": int(
                stock_data.isna().sum().sum()
            ),

            "zero_volume_records": int(
                stock_data["Volume"].eq(0).sum()
            ),

            "segments": int(
                stock_data["Segment"].nunique()
            )
        }

    return report


def save_data(cleaned, rejected, report):

    print("\nSaving processed datasets...")

    # Save individual stock files

    for symbol in SUPPORTED_STOCKS:

        stock_data = cleaned[
            cleaned["Symbol"] == symbol
        ]

        file_path = (
            PROCESSED_DATA_DIR /
            f"{symbol}_cleaned.csv"
        )

        stock_data.to_csv(
            file_path,
            index=False,
            date_format="%Y-%m-%d"
        )

        print(f"Saved: {file_path.name}")

    # Save combined cleaned dataset

    combined_path = (
        PROCESSED_DATA_DIR /
        "all_stocks_cleaned.csv"
    )

    cleaned.to_csv(
        combined_path,
        index=False,
        date_format="%Y-%m-%d"
    )

    # Save rejected records for auditing

    rejected.to_csv(
        PROCESSED_DATA_DIR / "rejected_rows.csv",
        index=False,
        date_format="%Y-%m-%d"
    )

    # Save preprocessing report

    report_path = (
        PROCESSED_DATA_DIR /
        "preprocessing_report.json"
    )

    with report_path.open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            report,
            file,
            indent=4
        )

    print(f"Saved: {combined_path.name}")
    print("Saved: rejected_rows.csv")
    print(f"Saved: {report_path.name}")


def preprocess_data():

    print("=" * 55)
    print("TradeX Data Cleaning and Preprocessing")
    print("=" * 55)

    raw = load_data()

    standardized, duplicates_removed = (
        standardize_data(raw.copy())
    )

    cleaned, rejected = validate_data(
        standardized
    )

    cleaned = adjust_prices(cleaned)

    report = generate_report(
        raw,
        cleaned,
        rejected,
        duplicates_removed
    )

    save_data(
        cleaned,
        rejected,
        report
    )

    print("\n" + "=" * 55)
    print("Data preprocessing completed successfully")
    print("=" * 55)

    print(
        f"Original records: "
        f"{report['original_records']}"
    )

    print(
        f"Duplicates removed: "
        f"{report['duplicates_removed']}"
    )

    print(
        f"Invalid records: "
        f"{report['invalid_records']}"
    )

    print(
        f"Cleaned records: "
        f"{report['cleaned_records']}"
    )

    print(
        f"Data retained: "
        f"{report['retention_percentage']}%"
    )

    print("\nRecords per stock:")

    for symbol, details in report["stocks"].items():

        print(
            f"{symbol}: {details['records']} records"
        )

    print(f"\nOutput directory: {PROCESSED_DATA_DIR}")


if __name__ == "__main__":

    preprocess_data()
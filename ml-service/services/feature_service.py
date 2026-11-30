import json
import os

from pathlib import Path
from uuid import uuid4

import numpy as np
import pandas as pd


# Reuse existing training functions

from training.preprocess import (
    REQUIRED_COLUMNS,
    standardize_data,
    validate_data,
    adjust_prices
)

from training.feature_engineering import (
    FEATURES,
    META,
    build_features
)

from services.data_service import STOCKS


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

INFERENCE_DIR = BASE_DIR / "data" / "inference"

RAW_FILE = (
    INFERENCE_DIR / "raw" / "all_stocks.csv"
)

PROCESSED_DIR = (
    INFERENCE_DIR / "processed"
)

OUTPUT_FILE = (
    PROCESSED_DIR / "latest_features.csv"
)

MODEL_METADATA_FILE = (
    BASE_DIR / "models" / "model_metadata.json"
)


class FeatureServiceError(Exception):
    pass


# Load dynamically collected market data

def load_market_data():

    if not RAW_FILE.exists():

        raise FileNotFoundError(
            "Inference dataset not found. "
            "Run python -m services.data_service first."
        )

    data = pd.read_csv(RAW_FILE)

    if data.empty:

        raise FeatureServiceError(
            "Inference dataset is empty."
        )

    return data


# Verify compatibility with trained models

def validate_feature_configuration():

    if not MODEL_METADATA_FILE.exists():

        raise FeatureServiceError(
            "Trained model metadata not found."
        )

    metadata = json.loads(
        MODEL_METADATA_FILE.read_text(
            encoding="utf-8"
        )
    )

    trained_features = metadata.get(
        "feature_columns"
    )

    if trained_features != FEATURES:

        raise FeatureServiceError(
            "Inference features do not match "
            "the trained model feature configuration."
        )

    print(
        f"Feature configuration verified: "
        f"{len(FEATURES)} features"
    )


# Clean and preprocess inference data

def preprocess_market_data(raw):

    print("\nPreprocessing inference dataset...")

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in raw.columns
    ]

    if missing_columns:

        raise FeatureServiceError(
            f"Missing required columns: {missing_columns}"
        )

    if raw.empty:

        raise FeatureServiceError(
            "No market data available."
        )

    # Reuse original preprocessing logic

    standardized, duplicates_removed = (
        standardize_data(
            raw[REQUIRED_COLUMNS].copy()
        )
    )

    # Check supported stocks

    expected_symbols = set(STOCKS)

    received_symbols = set(
        standardized["Symbol"]
    )

    if expected_symbols != received_symbols:

        raise FeatureServiceError(
            "Inference dataset does not contain "
            "all supported stocks."
        )

    # Record the latest downloaded observation

    latest_dates = (
        standardized
        .groupby("Symbol")["Date"]
        .max()
    )

    if latest_dates.nunique() != 1:

        raise FeatureServiceError(
            "Latest trading dates differ across stocks."
        )

    cleaned, rejected = validate_data(
        standardized
    )

    if cleaned.empty:

        raise FeatureServiceError(
            "No valid market records remaining."
        )

    cleaned = adjust_prices(cleaned)

    # Ensure the latest downloaded row is valid

    cleaned_latest_dates = (
        cleaned
        .groupby("Symbol")["Date"]
        .max()
    )

    for symbol in STOCKS:

        if (
            symbol not in cleaned_latest_dates.index
            or cleaned_latest_dates.loc[symbol]
            != latest_dates.loc[symbol]
        ):

            raise FeatureServiceError(
                f"Latest market observation is "
                f"invalid or unavailable for {symbol}."
            )

    print(f"Original records: {len(raw)}")

    print(
        f"Duplicates removed: {duplicates_removed}"
    )

    print(f"Rejected records: {len(rejected)}")

    print(f"Cleaned records: {len(cleaned)}")

    return cleaned


# Identify continuous trading segments
# Same logic as the training feature pipeline

def prepare_feature_segments(data):

    data = data.sort_values(
        ["Symbol", "Exchange", "Date"]
    ).reset_index(drop=True)

    dates = sorted(
        data["Date"].unique()
    )

    session_index = {
        date: index
        for index, date in enumerate(dates)
    }

    data["SessionIndex"] = (
        data["Date"].map(session_index)
    )

    groups = data.groupby(
        ["Symbol", "Exchange"],
        sort=False
    )

    boundary = (
        groups["SessionIndex"].diff().ne(1)
        | groups["Segment"].diff().ne(0)
    )

    data["FeatureSegment"] = boundary.groupby(
        [data["Symbol"], data["Exchange"]]
    ).cumsum()

    return data


# Generate latest features for every supported stock

def generate_latest_features(cleaned):

    print("\nGenerating ML input features...")

    data = prepare_feature_segments(cleaned)

    feature_groups = []

    for _, group in data.groupby(
        ["Symbol", "Exchange", "FeatureSegment"],
        sort=False
    ):

        # Reuse exact training feature formulas

        feature_groups.append(
            build_features(group)
        )

    if not feature_groups:

        raise FeatureServiceError(
            "No feature groups available."
        )

    result = pd.concat(
        feature_groups,
        ignore_index=True
    )

    # Replace infinite feature values

    result[FEATURES] = (
        result[FEATURES].replace(
            [np.inf, -np.inf],
            np.nan
        )
    )

    # Select actual latest observation per stock
    # Do not silently select an older valid row

    latest = (
        result
        .sort_values(
            ["Symbol", "Exchange", "Date"]
        )
        .groupby(
            ["Symbol", "Exchange"],
            sort=False
        )
        .tail(1)
        .copy()
    )

    # Require complete input features

    invalid_features = (
        latest[FEATURES].isna().any(axis=1)
    )

    if invalid_features.any():

        invalid_symbols = latest.loc[
            invalid_features,
            "Symbol"
        ].tolist()

        raise FeatureServiceError(
            "Incomplete latest input features for: "
            + ", ".join(invalid_symbols)
        )

    # Ensure all supported stocks have features

    if set(latest["Symbol"]) != set(STOCKS):

        raise FeatureServiceError(
            "Latest features are missing "
            "for one or more supported stocks."
        )

    if latest["Symbol"].duplicated().any():

        raise FeatureServiceError(
            "Duplicate latest feature rows found."
        )

    if latest["Date"].nunique() != 1:

        raise FeatureServiceError(
            "Latest feature dates are inconsistent."
        )

    # Keep identifiers and input features only
    # Exclude future target columns

    output_columns = (
        META
        + ["FeatureSegment"]
        + FEATURES
    )

    latest = latest[
        output_columns
    ].sort_values(
        "Symbol"
    ).reset_index(drop=True)

    print(
        f"Latest feature rows: {len(latest)}"
    )

    print(
        f"ML input features: {len(FEATURES)}"
    )

    return latest


# Complete in-memory feature pipeline

def build_latest_features(raw):

    validate_feature_configuration()

    cleaned = preprocess_market_data(raw)

    latest = generate_latest_features(cleaned)

    return latest


# Save latest inference features safely

def save_latest_features(latest):

    PROCESSED_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    temporary_file = PROCESSED_DIR / (
        f"latest_features_{uuid4().hex}.tmp"
    )

    try:

        # Prevent replacing features with older data

        if OUTPUT_FILE.exists():

            previous = pd.read_csv(
                OUTPUT_FILE,
                usecols=["Date"],
                parse_dates=["Date"]
            )

            if (
                not previous.empty
                and latest["Date"].max()
                < previous["Date"].max()
            ):

                raise FeatureServiceError(
                    "New feature data is older "
                    "than the existing snapshot."
                )

        latest.to_csv(
            temporary_file,
            index=False,
            date_format="%Y-%m-%d"
        )

        # Replace only after successful write

        os.replace(
            temporary_file,
            OUTPUT_FILE
        )

    finally:

        if temporary_file.exists():

            temporary_file.unlink()

    return OUTPUT_FILE


# Main feature refresh function

def refresh_features(raw=None):

    print("=" * 60)

    print("TradeX Dynamic Feature Generation")

    print("=" * 60)

    if raw is None:

        raw = load_market_data()

    latest = build_latest_features(raw)

    output_file = save_latest_features(latest)

    print("\n" + "=" * 60)

    print("Feature generation completed")

    print("=" * 60)

    print(
        latest[
            ["Symbol", "Date", "Close"]
        ].to_string(index=False)
    )

    print(f"\nStocks processed: {len(latest)}")

    print(f"Total features: {len(FEATURES)}")

    print(
        "Latest market date:",
        latest["Date"].max().strftime("%Y-%m-%d")
    )

    print(f"Output file: {output_file}")

    print(
        "Original training datasets "
        "and trained models unchanged."
    )

    return latest


# Manual execution

if __name__ == "__main__":

    try:

        refresh_features()

    except Exception as error:

        print(f"\nFeature generation failed: {error}")

        raise SystemExit(1)
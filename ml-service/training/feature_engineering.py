import json
from pathlib import Path

import numpy as np
import pandas as pd


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

INPUT_FILE = DATA_DIR / "all_stocks_cleaned.csv"

SPLIT_FILE = (
    BASE_DIR / "reports" / "eda" / "data_split.json"
)


# Prediction configuration

HORIZONS = [1, 5]

META = [
    "Symbol",
    "Exchange",
    "Date",
    "Segment",
    "Close"
]


# Machine learning input features

FEATURES = (
    [f"return_{n}d" for n in [1, 2, 5, 10, 20]]

    + [f"sma_{n}_gap" for n in [5, 10, 20, 50, 200]]

    + [
        "ema_12_gap",
        "ema_26_gap",
        "rsi_14",
        "macd_ratio",
        "macd_signal_ratio",
        "macd_hist_ratio",
        "bb_position",
        "bb_width",
        "atr_14_ratio",
        "volatility_5",
        "volatility_20",
        "volume_ratio_20",
        "intraday_range",
        "opening_gap"
    ]
)


def load_data():

    print("\nLoading cleaned dataset...")

    df = pd.read_csv(
        INPUT_FILE,
        parse_dates=["Date"]
    )

    # Preserve the holdout boundary generated during EDA

    split_info = json.loads(
        SPLIT_FILE.read_text(encoding="utf-8")
    )

    cutoff = pd.Timestamp(
        split_info["holdout_start"]
    )

    required = META + [
        "Adj Open",
        "Adj High",
        "Adj Low",
        "Adj Close",
        "Volume"
    ]

    if df.empty or not set(required).issubset(df.columns):

        raise ValueError(
            "Missing required cleaned data"
        )

    if df[required].isna().any().any():

        raise ValueError(
            "Missing values in cleaned dataset"
        )

    if df.duplicated(
        ["Symbol", "Exchange", "Date"]
    ).any():

        raise ValueError(
            "Duplicate stock-date records"
        )

    numeric = [
        "Close",
        "Adj Open",
        "Adj High",
        "Adj Low",
        "Adj Close",
        "Volume"
    ]

    if (
        not np.isfinite(df[numeric]).all().all()
        or (df[numeric[:-1]] <= 0).any().any()
        or (df["Volume"] < 0).any()
    ):

        raise ValueError(
            "Invalid price or volume"
        )

    if not df["Date"].min() < cutoff <= df["Date"].max():

        raise ValueError(
            "Invalid saved holdout cutoff"
        )

    if len(df) != (
        split_info["development_records"]
        + split_info["holdout_records"]
    ):

        raise ValueError(
            "Dataset size differs from EDA snapshot"
        )

    df = df.sort_values(
        ["Symbol", "Exchange", "Date"]
    ).reset_index(drop=True)

    # Detect missing observed trading dates
    # across the supported stocks.

    dates = sorted(df["Date"].unique())

    df["SessionIndex"] = df["Date"].map({
        date: i
        for i, date in enumerate(dates)
    })

    groups = df.groupby(
        ["Symbol", "Exchange"],
        sort=False
    )

    boundary = (
        groups["SessionIndex"].diff().ne(1)
        | groups["Segment"].diff().ne(0)
    )

    df["FeatureSegment"] = boundary.groupby(
        [df["Symbol"], df["Exchange"]]
    ).cumsum()

    print(f"Loaded records: {len(df)}")
    print(f"Holdout starts: {cutoff.date()}")

    return df, cutoff


def build_features(group):

    g = group.copy()

    close = g["Adj Close"]
    high = g["Adj High"]
    low = g["Adj Low"]
    volume = g["Volume"]

    previous = close.shift(1)

    # 1. Historical returns

    for n in [1, 2, 5, 10, 20]:

        g[f"return_{n}d"] = (
            close / close.shift(n) - 1
        )

    # 2. Simple Moving Averages

    for n in [5, 10, 20, 50, 200]:

        sma = close.rolling(n).mean()

        g[f"sma_{n}_gap"] = (
            close / sma - 1
        )

    # 3. Exponential Moving Averages

    ema12 = close.ewm(
        span=12,
        adjust=False,
        min_periods=12
    ).mean()

    ema26 = close.ewm(
        span=26,
        adjust=False,
        min_periods=26
    ).mean()

    g["ema_12_gap"] = close / ema12 - 1

    g["ema_26_gap"] = close / ema26 - 1

    # 4. Relative Strength Index
    # Simple rolling-average RSI

    delta = close.diff()

    gain = delta.clip(
        lower=0
    ).rolling(14).mean()

    loss = (
        -delta.clip(upper=0)
    ).rolling(14).mean()

    g["rsi_14"] = (
        100 * gain / (gain + loss)
    )

    # Neutral RSI for a flat price window

    g.loc[
        gain.eq(0) & loss.eq(0),
        "rsi_14"
    ] = 50

    # 5. MACD

    macd = ema12 - ema26

    signal = macd.ewm(
        span=9,
        adjust=False,
        min_periods=9
    ).mean()

    g["macd_ratio"] = macd / close

    g["macd_signal_ratio"] = signal / close

    g["macd_hist_ratio"] = (
        macd - signal
    ) / close

    # 6. Bollinger Bands

    middle = close.rolling(20).mean()

    std = close.rolling(20).std(ddof=0)

    g["bb_position"] = (
        close - middle
    ) / (2 * std)

    g.loc[
        std.eq(0),
        "bb_position"
    ] = 0

    g["bb_width"] = (
        4 * std / middle
    )

    # 7. Average True Range
    # Simple moving-average ATR

    true_range = pd.concat(
        [
            high - low,
            (high - previous).abs(),
            (low - previous).abs()
        ],
        axis=1
    ).max(axis=1)

    g["atr_14_ratio"] = (
        true_range.rolling(14).mean()
        / close
    )

    # 8. Rolling volatility

    for n in [5, 20]:

        g[f"volatility_{n}"] = (
            g["return_1d"]
            .rolling(n)
            .std()
        )

    # 9. Trading volume ratio

    avg_volume = volume.rolling(20).mean()

    g["volume_ratio_20"] = (
        volume /
        avg_volume.replace(0, np.nan)
    )

    # 10. Intraday price range

    g["intraday_range"] = (
        high - low
    ) / close

    # 11. Opening price gap

    g["opening_gap"] = (
        g["Adj Open"] / previous - 1
    )

    # 12. Prediction targets
    # Future information is used ONLY for labels.

    for h in HORIZONS:

        g[f"target_return_{h}d"] = (
            close.shift(-h) / close - 1
        )

        g[f"target_date_{h}d"] = (
            g["Date"].shift(-h)
        )

    return g


def run():

    print("=" * 55)
    print("TradeX Feature Engineering")
    print("=" * 55)

    df, cutoff = load_data()

    print("\nGenerating technical indicators...")

    # Calculate features independently for
    # each stock and continuous valid segment.

    result = pd.concat(
        [
            build_features(group)

            for _, group in df.groupby(
                [
                    "Symbol",
                    "Exchange",
                    "FeatureSegment"
                ],
                sort=False
            )
        ],
        ignore_index=True
    )

    # Remove infinite feature values

    result[FEATURES] = result[FEATURES].replace(
        [np.inf, -np.inf],
        np.nan
    )

    # Retain rows with complete input features

    valid = result[FEATURES].notna().all(axis=1)

    ready = result.loc[valid].copy()

    if ready.empty:

        raise ValueError(
            "No feature-ready records; "
            "need longer valid segments"
        )

    output_columns = (
        META
        + ["FeatureSegment"]
        + FEATURES
    )

    # Preserve latest observations for future predictions.
    # Do not silently substitute an older observation.

    latest = result.groupby(
        ["Symbol", "Exchange"],
        sort=False
    ).tail(1)

    latest = latest.loc[
        valid.loc[latest.index]
    ]

    # Generate separate datasets for each horizon

    for h in HORIZONS:

        target = f"target_return_{h}d"

        date = f"target_date_{h}d"

        labeled = ready.loc[
            np.isfinite(ready[target])
            & ready[date].notna(),

            output_columns + [target, date]

        ].copy()

        labeled = labeled.rename(columns={
            target: "TargetReturn",
            date: "TargetDate"
        })

        # 1 = Positive future return
        # 0 = Zero or negative future return

        labeled["TargetDirection"] = (
            labeled["TargetReturn"] > 0
        ).astype(int)

        # Prevent labels from crossing
        # the development/holdout boundary.

        labeled["Split"] = np.where(

            labeled["Date"] >= cutoff,

            "holdout",

            np.where(
                labeled["TargetDate"] < cutoff,
                "development",
                "purged"
            )
        )

        labeled = labeled.sort_values(
            ["Date", "Symbol"]
        )

        output_file = (
            DATA_DIR / f"dataset_{h}d.csv"
        )

        labeled.to_csv(
            output_file,
            index=False,
            date_format="%Y-%m-%d"
        )

        print(f"\nSaved: {output_file.name}")

        print(
            f"{h}-day dataset: {len(labeled)} rows"
        )

        print(
            labeled.groupby(
                ["Symbol", "Split"]
            ).size().to_string()
        )

    # Save feature-only dataset

    ready[output_columns].sort_values(
        ["Date", "Symbol"]
    ).to_csv(

        DATA_DIR / "all_stock_features.csv",

        index=False,
        date_format="%Y-%m-%d"
    )

    # Save latest feature rows for future inference

    latest[output_columns].to_csv(

        DATA_DIR / "latest_features.csv",

        index=False,
        date_format="%Y-%m-%d"
    )

    missing = sorted(
        set(df["Symbol"]) - set(latest["Symbol"])
    )

    # Save feature configuration

    manifest = {
        "feature_columns": FEATURES,

        "holdout_start": cutoff.strftime(
            "%Y-%m-%d"
        ),

        "horizons": HORIZONS,

        "target": "future adjusted close return",

        "direction": (
            "1 = positive return; "
            "0 = non-positive"
        ),

        "feature_rows": len(ready),

        "latest_features_missing": missing
    }

    (
        DATA_DIR / "feature_metadata.json"
    ).write_text(

        json.dumps(manifest, indent=2),

        encoding="utf-8"
    )

    print("\n" + "=" * 55)

    print(f"Original records: {len(df)}")

    print(f"Feature-ready rows: {len(ready)}")

    print(f"Total ML input features: {len(FEATURES)}")

    print("Prediction horizons: 1 and 5 days")

    if missing:

        print(
            "WARNING: latest feature row unavailable for:",
            ", ".join(missing)
        )

    print("Feature engineering completed successfully")

    print("=" * 55)


if __name__ == "__main__":

    run()
import json
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    BASE_DIR / "data" / "processed" /
    "all_stocks_cleaned.csv"
)

REPORT_DIR = BASE_DIR / "reports" / "eda"

REPORT_DIR.mkdir(parents=True, exist_ok=True)


# Analysis configuration

TRADING_DAYS = 252

VOLATILITY_WINDOW = 20

DEVELOPMENT_RATIO = 0.80

plt.style.use("ggplot")

COLORS = {
    "RELIANCE": "#2563eb",
    "TCS": "#16a34a",
    "INFY": "#dc2626",
    "HDFCBANK": "#9333ea",
    "ITC": "#ea580c"
}


def load_data():

    print("\nLoading cleaned dataset...")

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            "Cleaned dataset not found. "
            "Run training/preprocess.py first."
        )

    df = pd.read_csv(
        INPUT_FILE,
        parse_dates=["Date"]
    )

    required_columns = [
        "Symbol",
        "Date",
        "Segment",
        "Adj Close",
        "Close",
        "Volume"
    ]

    missing_columns = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )

    if df.empty:
        raise ValueError("Cleaned dataset is empty")

    df = df.sort_values(
        ["Symbol", "Date"]
    ).reset_index(drop=True)

    print(f"Total records: {len(df)}")
    print(f"Total stocks: {df['Symbol'].nunique()}")

    return df


def select_development_data(df):

    print("\nSeparating development and holdout periods...")

    dates = (
        df["Date"]
        .drop_duplicates()
        .sort_values()
        .reset_index(drop=True)
    )

    split_index = int(
        len(dates) * DEVELOPMENT_RATIO
    )

    if split_index < 21 or split_index >= len(dates):
        raise ValueError(
            "Insufficient historical dates"
        )

    holdout_start = dates.iloc[split_index]

    development = df[
        df["Date"] < holdout_start
    ].copy()

    holdout = df[
        df["Date"] >= holdout_start
    ]

    split_info = {
        "development_ratio": DEVELOPMENT_RATIO,

        "development_start": (
            development["Date"].min()
            .strftime("%Y-%m-%d")
        ),

        "development_end": (
            development["Date"].max()
            .strftime("%Y-%m-%d")
        ),

        "holdout_start": (
            holdout_start.strftime("%Y-%m-%d")
        ),

        "development_records": int(
            len(development)
        ),

        "holdout_records": int(
            len(holdout)
        )
    }

    print(
        f"Development records: "
        f"{len(development)}"
    )

    print(
        f"Reserved holdout records: "
        f"{len(holdout)}"
    )

    print(f"Holdout starts: {holdout_start.date()}")

    return development, split_info


def calculate_metrics(df):

    print("\nCalculating stock metrics...")

    groups = df.groupby(
        ["Symbol", "Segment"]
    )

    # Daily percentage returns

    df["Daily Return"] = (
        groups["Adj Close"]
        .pct_change(fill_method=None)
    )

    # Annualized rolling volatility

    df["Rolling Volatility"] = (
        df.groupby(["Symbol", "Segment"])["Daily Return"]
        .transform(
            lambda returns: returns.rolling(
                VOLATILITY_WINDOW,
                min_periods=VOLATILITY_WINDOW
            ).std() * np.sqrt(TRADING_DAYS)
        )
    )

    # Running historical peak within each valid segment

    df["Running Peak"] = (
        groups["Adj Close"].cummax()
    )

    # Drawdown from running peak

    df["Drawdown"] = (
        df["Adj Close"] /
        df["Running Peak"] - 1
    )

    return df


def save_chart(fig, filename):

    path = REPORT_DIR / filename

    fig.tight_layout()

    fig.savefig(
        path,
        dpi=180,
        bbox_inches="tight"
    )

    plt.close(fig)

    print(f"Saved: {filename}")


def plot_price_trends(df):

    print("\nCreating historical price charts...")

    symbols = df["Symbol"].unique()

    fig, axes = plt.subplots(
        len(symbols),
        1,
        figsize=(13, 3 * len(symbols)),
        squeeze=False
    )

    for index, symbol in enumerate(symbols):

        stock = df[df["Symbol"] == symbol]

        ax = axes[index, 0]

        for _, segment in stock.groupby("Segment"):

            ax.plot(
                segment["Date"],
                segment["Adj Close"],
                color=COLORS.get(symbol, "blue"),
                linewidth=1.2
            )

        ax.set_title(f"{symbol} - Adjusted Close")
        ax.set_ylabel("Price (INR)")
        ax.set_xlabel("Date")

    fig.suptitle(
        "TradeX Historical Stock Price Trends",
        fontsize=16
    )

    save_chart(
        fig,
        "historical_price_trends.png"
    )


def plot_normalized_prices(df):

    print("\nCreating normalized price chart...")

    fig, ax = plt.subplots(figsize=(13, 6))

    for symbol, stock in df.groupby("Symbol"):

        first_price = stock["Adj Close"].iloc[0]

        normalized_price = (
            stock["Adj Close"] /
            first_price * 100
        )

        ax.plot(
            stock["Date"],
            normalized_price,
            label=symbol,
            color=COLORS.get(symbol)
        )

    ax.set_title(
        "Normalized Stock Performance"
    )

    ax.set_xlabel("Date")

    ax.set_ylabel("Normalized value (start = 100)")

    ax.legend()

    save_chart(
        fig,
        "normalized_stock_performance.png"
    )


def plot_returns(df):

    print("\nCreating daily return charts...")

    symbols = df["Symbol"].unique()

    fig, axes = plt.subplots(
        len(symbols),
        1,
        figsize=(13, 3 * len(symbols)),
        squeeze=False
    )

    for index, symbol in enumerate(symbols):

        stock = df[df["Symbol"] == symbol]

        ax = axes[index, 0]

        ax.plot(
            stock["Date"],
            stock["Daily Return"] * 100,
            color=COLORS.get(symbol),
            linewidth=0.7
        )

        ax.axhline(
            0,
            color="black",
            linewidth=0.8
        )

        ax.set_title(f"{symbol} - Daily Returns")
        ax.set_ylabel("Return (%)")

    save_chart(
        fig,
        "daily_returns.png"
    )


def plot_return_distribution(df):

    print("\nCreating return distributions...")

    symbols = df["Symbol"].unique()

    fig, axes = plt.subplots(
        len(symbols),
        1,
        figsize=(11, 3 * len(symbols)),
        squeeze=False
    )

    for index, symbol in enumerate(symbols):

        stock = df[df["Symbol"] == symbol]

        returns = (
            stock["Daily Return"]
            .dropna() * 100
        )

        ax = axes[index, 0]

        ax.hist(
            returns,
            bins=60,
            color=COLORS.get(symbol),
            alpha=0.8,
            edgecolor="white"
        )

        ax.set_title(
            f"{symbol} - Return Distribution"
        )

        ax.set_xlabel("Daily return (%)")
        ax.set_ylabel("Frequency")

    save_chart(
        fig,
        "return_distribution.png"
    )


def plot_volume(df):

    print("\nCreating volume charts...")

    symbols = df["Symbol"].unique()

    fig, axes = plt.subplots(
        len(symbols),
        1,
        figsize=(13, 3 * len(symbols)),
        squeeze=False
    )

    for index, symbol in enumerate(symbols):

        stock = df[df["Symbol"] == symbol]

        ax = axes[index, 0]

        ax.plot(
            stock["Date"],
            stock["Volume"] / 1000000,
            color=COLORS.get(symbol),
            linewidth=0.8
        )

        ax.set_title(f"{symbol} - Trading Volume")

        ax.set_ylabel("Volume (millions)")

    save_chart(
        fig,
        "trading_volume.png"
    )


def plot_volatility(df):

    print("\nCreating volatility chart...")

    fig, ax = plt.subplots(figsize=(13, 6))

    for symbol, stock in df.groupby("Symbol"):

        ax.plot(
            stock["Date"],
            stock["Rolling Volatility"] * 100,
            label=symbol,
            color=COLORS.get(symbol),
            linewidth=1
        )

    ax.set_title(
        "20-Day Rolling Annualized Volatility"
    )

    ax.set_xlabel("Date")
    ax.set_ylabel("Volatility (%)")

    ax.legend()

    save_chart(
        fig,
        "rolling_volatility.png"
    )


def plot_correlation(df):

    print("\nCreating stock correlation matrix...")

    returns = df.pivot(
        index="Date",
        columns="Symbol",
        values="Daily Return"
    )

    correlation = returns.corr(
        min_periods=30
    )

    correlation.to_csv(
        REPORT_DIR / "correlation_matrix.csv"
    )

    fig, ax = plt.subplots(
        figsize=(8, 7)
    )

    image = ax.imshow(
        correlation.to_numpy(),
        cmap="RdYlGn",
        vmin=-1,
        vmax=1
    )

    symbols = correlation.columns

    ax.set_xticks(range(len(symbols)))
    ax.set_yticks(range(len(symbols)))

    ax.set_xticklabels(
        symbols,
        rotation=45,
        ha="right"
    )

    ax.set_yticklabels(symbols)

    for row in range(len(symbols)):

        for col in range(len(symbols)):

            value = correlation.iloc[row, col]

            ax.text(
                col,
                row,
                f"{value:.2f}"
                if pd.notna(value) else "N/A",
                ha="center",
                va="center"
            )

    fig.colorbar(image, ax=ax)

    ax.set_title(
        "Daily Stock Return Correlation"
    )

    save_chart(
        fig,
        "correlation_heatmap.png"
    )


def plot_drawdown(df):

    print("\nCreating drawdown chart...")

    fig, ax = plt.subplots(figsize=(13, 6))

    for symbol, stock in df.groupby("Symbol"):

        ax.plot(
            stock["Date"],
            stock["Drawdown"] * 100,
            label=symbol,
            color=COLORS.get(symbol)
        )

    ax.set_title(
        "Historical Drawdown by Stock"
    )

    ax.set_xlabel("Date")
    ax.set_ylabel("Drawdown (%)")

    ax.legend()

    save_chart(
        fig,
        "stock_drawdown.png"
    )


def generate_statistics(df):

    print("\nGenerating statistical report...")

    statistics = []

    for symbol, stock in df.groupby("Symbol"):

        returns = stock["Daily Return"].dropna()

        statistics.append({
            "Symbol": symbol,

            "Records": len(stock),

            "Start Date": (
                stock["Date"].min().date()
            ),

            "End Date": (
                stock["Date"].max().date()
            ),

            "Mean Daily Return (%)": (
                returns.mean() * 100
            ),

            "Daily Volatility (%)": (
                returns.std() * 100
            ),

            "Annualized Volatility (%)": (
                returns.std() *
                np.sqrt(TRADING_DAYS) * 100
            ),

            "Maximum Daily Return (%)": (
                returns.max() * 100
            ),

            "Minimum Daily Return (%)": (
                returns.min() * 100
            ),

            "Positive Return Days": int(
                (returns > 0).sum()
            ),

            "Negative Return Days": int(
                (returns < 0).sum()
            ),

            "Average Daily Volume": (
                stock["Volume"].mean()
            ),

            "Maximum Segment Drawdown (%)": (
                stock["Drawdown"].min() * 100
            )
        })

    report = pd.DataFrame(statistics)

    report.to_csv(
        REPORT_DIR / "stock_statistics.csv",
        index=False,
        float_format="%.6f"
    )

    print("\nStock statistics:")

    print(
        report.round(4).to_string(
            index=False
        )
    )

    print("\nSaved: stock_statistics.csv")


def run_eda():

    print("=" * 55)
    print("TradeX Exploratory Data Analysis")
    print("=" * 55)

    df = load_data()

    development, split_info = (
        select_development_data(df)
    )

    development = calculate_metrics(
        development
    )

    plot_price_trends(development)

    plot_normalized_prices(development)

    plot_returns(development)

    plot_return_distribution(development)

    plot_volume(development)

    plot_volatility(development)

    plot_correlation(development)

    plot_drawdown(development)

    generate_statistics(development)

    # Save chronological split information
    # Reuse this boundary during model evaluation

    with (
        REPORT_DIR / "data_split.json"
    ).open("w", encoding="utf-8") as file:

        json.dump(
            split_info,
            file,
            indent=4
        )

    print("\nSaved: data_split.json")

    print("\n" + "=" * 55)

    print("Exploratory Data Analysis completed")

    print("=" * 55)

    print(f"Reports saved in: {REPORT_DIR}")


if __name__ == "__main__":

    run_eda()
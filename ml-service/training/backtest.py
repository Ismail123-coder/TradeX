import json
from pathlib import Path

import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

PREDICTIONS_FILE = (
    BASE_DIR
    / "reports"
    / "gradient_boosting"
    / "all_model_predictions.csv"
)

REPORT_DIR = (
    BASE_DIR / "reports" / "backtesting"
)

REPORT_DIR.mkdir(parents=True, exist_ok=True)


# Backtesting configuration

INITIAL_CAPITAL = 1000000

TRADING_DAYS = 252

HORIZONS = [1, 5]

SYMBOLS = [
    "RELIANCE",
    "TCS",
    "INFY",
    "HDFCBANK",
    "ITC"
]

CAPITAL_PER_STOCK = (
    INITIAL_CAPITAL / len(SYMBOLS)
)

COST_SCENARIOS = {

    "Zero Cost": {
        "fee": 0.0,
        "slippage": 0.0
    },

    "Base Cost": {
        "fee": 0.001,
        "slippage": 0.0005
    },

    "High Cost": {
        "fee": 0.002,
        "slippage": 0.001
    }
}


def load_data():

    print("\nLoading historical prices and predictions...")

    if not PREDICTIONS_FILE.exists():

        raise FileNotFoundError(
            "Model predictions not found. "
            "Run gradient_boosting.py first."
        )

    metadata = json.loads(
        (
            DATA_DIR / "feature_metadata.json"
        ).read_text(encoding="utf-8")
    )

    cutoff = pd.Timestamp(
        metadata["holdout_start"]
    )

    prices = pd.read_csv(

        DATA_DIR / "all_stocks_cleaned.csv",

        parse_dates=["Date"]
    )

    predictions = pd.read_csv(

        PREDICTIONS_FILE,

        parse_dates=["Date", "TargetDate"]
    )

    required = [

        "Horizon",
        "Fold",
        "Task",
        "Model",
        "Symbol",
        "Exchange",
        "Date",
        "TargetDate",
        "Actual",
        "Predicted"
    ]

    if not set(required).issubset(
        predictions.columns
    ):

        raise ValueError(
            "Missing prediction columns"
        )

    if predictions.empty:

        raise ValueError(
            "Prediction dataset is empty"
        )

    if predictions[required].isna().any().any():

        raise ValueError(
            "Missing required prediction values"
        )

    if not np.isfinite(
        predictions[["Actual", "Predicted"]]
    ).all().all():

        raise ValueError(
            "Invalid prediction values"
        )

    # Protect the reserved holdout period

    if (
        (predictions["Date"] >= cutoff).any()

        or (
            predictions["TargetDate"] >= cutoff
        ).any()

        or (
            predictions["TargetDate"]
            <= predictions["Date"]
        ).any()
    ):

        raise ValueError(
            "Invalid prediction dates or holdout leakage"
        )

    if (
        not predictions["Exchange"].eq("NSE").all()

        or not predictions["Symbol"].isin(SYMBOLS).all()

        or not predictions["Horizon"].isin(HORIZONS).all()

        or not predictions["Task"].isin(
            ["Regression", "Classification"]
        ).all()
    ):

        raise ValueError(
            "Unsupported prediction configuration"
        )

    classification = predictions[
        predictions["Task"] == "Classification"
    ]

    if not classification["Predicted"].isin(
        [0, 1]
    ).all():

        raise ValueError(
            "Invalid classification predictions"
        )

    # Use development-period prices only

    prices = prices.loc[
        (prices["Date"] < cutoff)
        & prices["Symbol"].isin(SYMBOLS)
        & prices["Exchange"].eq("NSE")
    ].copy()

    if prices.duplicated(
        ["Symbol", "Date"]
    ).any():

        raise ValueError(
            "Duplicate historical prices"
        )

    if (
        not np.isfinite(
            prices[["Adj Open", "Adj Close"]]
        ).all().all()

        or (
            prices[["Adj Open", "Adj Close"]] <= 0
        ).any().any()
    ):

        raise ValueError(
            "Invalid historical prices"
        )

    prices = prices.sort_values(
        ["Symbol", "Date"]
    )

    print(f"Prediction records: {len(predictions)}")

    print(f"Holdout starts: {cutoff.date()}")

    return prices, predictions, cutoff


def prepare_horizon(prices, predictions, horizon):

    data = predictions[
        predictions["Horizon"] == horizon
    ].copy()

    if data.empty:

        raise ValueError(
            f"No predictions for {horizon}-day horizon"
        )

    keys = [
        "Symbol",
        "Exchange",
        "Date",
        "TargetDate",
        "Fold"
    ]

    # Ensure every model has identical
    # prediction opportunities.

    reference = None

    model_groups = list(
        data.groupby(["Task", "Model"])
    )

    for (task, model), group in model_groups:

        current = (
            group[keys]
            .sort_values(keys)
            .reset_index(drop=True)
        )

        if current.duplicated(
            ["Symbol", "Date"]
        ).any():

            raise ValueError(
                f"Duplicate predictions: {model}"
            )

        if reference is None:

            reference = current

        else:

            try:

                pd.testing.assert_frame_equal(
                    reference,
                    current,
                    check_dtype=False
                )

            except AssertionError as error:

                raise ValueError(
                    f"Prediction sample mismatch: {model}"
                ) from error

    if set(reference["Symbol"]) != set(SYMBOLS):

        raise ValueError(
            "Predictions missing for supported stocks"
        )

    # Build observed trading-session calendar

    sessions = pd.DatetimeIndex(
        prices["Date"].unique()
    ).sort_values()

    session_positions = {
        date: index
        for index, date in enumerate(sessions)
    }

    schedules = {}

    for symbol in SYMBOLS:

        stock = reference[
            reference["Symbol"] == symbol
        ].sort_values("Date")

        windows = []

        previous_exit = None

        for row in stock.itertuples(index=False):

            signal_date = row.Date

            exit_date = row.TargetDate

            signal_position = (
                session_positions.get(signal_date)
            )

            exit_position = (
                session_positions.get(exit_date)
            )

            if (
                signal_position is None

                or exit_position is None

                or (
                    exit_position - signal_position
                    != horizon
                )
            ):

                raise ValueError(
                    f"Invalid trading horizon: "
                    f"{symbol}, {signal_date}"
                )

            entry_date = sessions[
                signal_position + 1
            ]

            # Fixed non-overlapping opportunities,
            # independent of model predictions.

            if (
                previous_exit is not None

                and signal_date < previous_exit
            ):

                continue

            windows.append({

                "signal": signal_date,

                "entry": entry_date,

                "exit": exit_date
            })

            previous_exit = exit_date

        if not windows:

            raise ValueError(
                f"No trading windows for {symbol}"
            )

        schedules[symbol] = windows

    start = min(
        windows[0]["entry"]
        for windows in schedules.values()
    )

    end = max(
        windows[-1]["exit"]
        for windows in schedules.values()
    )

    calendar = sessions[
        (sessions >= start)
        & (sessions <= end)
    ]

    # Prepare complete daily price series

    stock_prices = {}

    for symbol in SYMBOLS:

        stock = prices[
            prices["Symbol"] == symbol
        ].set_index("Date")

        stock = stock.reindex(calendar)

        if stock[
            ["Adj Open", "Adj Close"]
        ].isna().any().any():

            raise ValueError(
                f"Missing backtest sessions for {symbol}. "
                "Inspect historical data before proceeding."
            )

        stock_prices[symbol] = stock

    print(
        f"Backtest period: "
        f"{start.date()} to {end.date()}"
    )

    return (
        model_groups,
        schedules,
        stock_prices,
        calendar
    )


def generate_signals(group, task):

    signals = {}

    for row in group.itertuples(index=False):

        if task == "Regression":

            # Positive predicted return = BUY

            signal = row.Predicted > 0

        else:

            # Predicted UP class = BUY

            signal = row.Predicted == 1

        signals[
            (row.Symbol, row.Date)
        ] = bool(signal)

    return signals


def simulate_stock(
    symbol,
    prices,
    windows,
    signals,
    fee,
    slippage
):

    cash = CAPITAL_PER_STOCK

    shares = 0.0

    exit_date = None

    entry_cash = None

    entry_date = None

    entry_price = None

    active_signal_date = None

    equity = []

    trades = []

    entries = {
        window["entry"]: window
        for window in windows
    }

    for date, row in prices.iterrows():

        open_price = float(row["Adj Open"])

        close_price = float(row["Adj Close"])

        # Execute BUY at session open

        if date in entries:

            window = entries[date]

            should_buy = signals.get(
                (symbol, window["signal"]),
                False
            )

            if should_buy:

                if shares > 0:

                    raise RuntimeError(
                        "Overlapping trade detected"
                    )

                entry_cash = cash

                entry_date = date

                active_signal_date = window["signal"]

                exit_date = window["exit"]

                # BUY slippage increases entry price

                entry_price = (
                    open_price * (1 + slippage)
                )

                # Include entry transaction fees

                shares = cash / (
                    entry_price * (1 + fee)
                )

                cash = 0.0

        # Execute SELL at target session close

        if shares > 0 and date == exit_date:

            # SELL slippage reduces exit price

            sell_price = (
                close_price * (1 - slippage)
            )

            proceeds = shares * sell_price

            # Deduct selling fees

            cash = proceeds * (1 - fee)

            trade_pnl = cash - entry_cash

            trades.append({

                "Symbol": symbol,

                "SignalDate": active_signal_date,

                "EntryDate": entry_date,

                "ExitDate": date,

                "EntryPriceAdjusted": entry_price,

                "ExitPriceAdjusted": sell_price,

                "Units": shares,

                "CapitalBefore": entry_cash,

                "CapitalAfter": cash,

                "TradePnL": trade_pnl,

                "TradeReturn": (
                    cash / entry_cash - 1
                )
            })

            shares = 0.0

            exit_date = None

        # Mark open positions at daily close

        daily_equity = (
            cash + shares * close_price
        )

        equity.append(daily_equity)

    if shares > 0:

        raise RuntimeError(
            "Unclosed position at backtest end"
        )

    return (

        pd.Series(
            equity,
            index=prices.index
        ),

        trades
    )


def simulate_portfolio(
    stock_prices,
    schedules,
    signals,
    costs
):

    equity_series = []

    all_trades = []

    for symbol in SYMBOLS:

        equity, trades = simulate_stock(

            symbol=symbol,

            prices=stock_prices[symbol],

            windows=schedules[symbol],

            signals=signals,

            fee=costs["fee"],

            slippage=costs["slippage"]
        )

        equity_series.append(equity)

        all_trades.extend(trades)

    # Combine the five independent stock allocations

    portfolio = pd.concat(
        equity_series,
        axis=1
    ).sum(axis=1)

    return portfolio, all_trades


def calculate_metrics(equity, trades):

    values = equity.to_numpy(
        dtype=float
    )

    # Include starting capital so that initial
    # transaction costs are reflected.

    full_equity = np.concatenate(
        [[INITIAL_CAPITAL], values]
    )

    daily_returns = (
        full_equity[1:] /
        full_equity[:-1] - 1
    )

    total_return = (
        values[-1] / INITIAL_CAPITAL - 1
    )

    running_peak = np.maximum.accumulate(
        full_equity
    )

    drawdown = (
        full_equity / running_peak - 1
    )

    daily_volatility = (
        daily_returns.std(ddof=1)
        if len(daily_returns) > 1
        else 0
    )

    # Zero risk-free rate assumption

    sharpe = (

        daily_returns.mean()
        / daily_volatility
        * np.sqrt(TRADING_DAYS)

        if daily_volatility > 1e-12

        else None
    )

    win_rate = (

        sum(
            trade["TradePnL"] > 0
            for trade in trades
        ) / len(trades) * 100

        if trades

        else None
    )

    return {

        "InitialCapital": INITIAL_CAPITAL,

        "FinalCapital": float(values[-1]),

        "NetPnL": float(
            values[-1] - INITIAL_CAPITAL
        ),

        "TotalReturnPct": float(
            total_return * 100
        ),

        "AnnualizedVolatilityPct": float(
            daily_volatility
            * np.sqrt(TRADING_DAYS)
            * 100
        ),

        "SharpeRatio": sharpe,

        "MaxDrawdownPct": float(
            -drawdown.min() * 100
        ),

        "CompletedTrades": len(trades),

        "WinRatePct": win_rate,

        "TradingSessions": len(values)
    }


def create_benchmarks(calendar):

    # Buy and hold from the first open
    # until the last close.

    buy_hold_windows = {

        symbol: [{

            "signal": calendar[0],

            "entry": calendar[0],

            "exit": calendar[-1]

        }]

        for symbol in SYMBOLS
    }

    buy_hold_signals = {

        (symbol, calendar[0]): True

        for symbol in SYMBOLS
    }

    return buy_hold_windows, buy_hold_signals


def save_equity_charts(curves):

    print("\nGenerating equity curve charts...")

    base = curves[
        curves["Scenario"] == "Base Cost"
    ]

    for horizon in HORIZONS:

        for task in [
            "Regression",
            "Classification"
        ]:

            selected = base.loc[

                (base["Horizon"] == horizon)

                & base["Task"].isin(
                    [task, "Benchmark"]
                )
            ]

            fig, ax = plt.subplots(
                figsize=(14, 7)
            )

            for model, group in selected.groupby(
                "Model"
            ):

                group = group.sort_values("Date")

                ax.plot(

                    group["Date"],

                    group["Equity"],

                    label=model,

                    linewidth=1.2
                )

            ax.set_title(
                f"TradeX {horizon}-Day "
                f"{task} Backtest"
            )

            ax.set_xlabel("Trading date")

            ax.set_ylabel("Virtual equity (INR)")

            ax.grid(alpha=0.3)

            ax.legend(
                fontsize=8,
                loc="best"
            )

            fig.tight_layout()

            filename = (
                f"equity_{horizon}d_"
                f"{task.lower()}.png"
            )

            fig.savefig(
                REPORT_DIR / filename,
                dpi=180
            )

            plt.close(fig)

            print(f"Saved: {filename}")


def run():

    print("=" * 55)

    print("TradeX Transaction Cost-Aware Backtesting")

    print("=" * 55)

    prices, predictions, cutoff = load_data()

    results = []

    equity_frames = []

    trade_records = []

    for horizon in HORIZONS:

        print(f"\nBacktesting {horizon}-day models...")

        (
            model_groups,
            schedules,
            stock_prices,
            calendar
        ) = prepare_horizon(
            prices,
            predictions,
            horizon
        )

        strategies = []

        # Model-based strategies

        for (task, model), group in model_groups:

            strategies.append((

                task,

                model,

                schedules,

                generate_signals(group, task)
            ))

        # Buy-and-hold benchmark

        hold_windows, hold_signals = (
            create_benchmarks(calendar)
        )

        strategies.append((

            "Benchmark",

            "Buy and Hold",

            hold_windows,

            hold_signals
        ))

        # No-trade benchmark

        strategies.append((

            "Benchmark",

            "No Trade",

            schedules,

            {}
        ))

        # Evaluate every cost scenario

        for scenario, costs in COST_SCENARIOS.items():

            print(f"\nScenario: {scenario}")

            for (
                task,
                model,
                windows,
                signals
            ) in strategies:

                equity, trades = simulate_portfolio(

                    stock_prices,

                    windows,

                    signals,

                    costs
                )

                identity = {

                    "Horizon": horizon,

                    "Task": task,

                    "Model": model,

                    "Scenario": scenario
                }

                metrics = calculate_metrics(
                    equity,
                    trades
                )

                results.append({

                    **identity,

                    **metrics
                })

                equity_frame = pd.DataFrame({

                    "Date": equity.index,

                    "Equity": equity.to_numpy(),

                    **identity
                })

                equity_frames.append(
                    equity_frame
                )

                for trade in trades:

                    trade_records.append({

                        **identity,

                        **trade
                    })

                print(

                    f"{model}: "

                    f"{metrics['TotalReturnPct']:.2f}%"
                )

    results = pd.DataFrame(results)

    curves = pd.concat(
        equity_frames,
        ignore_index=True
    )

    # Compare zero-cost and cost-adjusted returns

    gross_returns = results.loc[

        results["Scenario"] == "Zero Cost",

        [
            "Horizon",
            "Task",
            "Model",
            "TotalReturnPct"
        ]

    ].rename(columns={

        "TotalReturnPct": "GrossReturnPct"
    })

    results = results.merge(

        gross_returns,

        on=["Horizon", "Task", "Model"],

        validate="many_to_one"
    )

    results["CostDragPctPoints"] = (

        results["GrossReturnPct"]

        - results["TotalReturnPct"]
    )

    results = results.sort_values(

        [
            "Horizon",
            "Scenario",
            "TotalReturnPct"
        ],

        ascending=[True, True, False]
    )

    # Save summary

    results.to_csv(

        REPORT_DIR / "backtest_results.csv",

        index=False
    )

    # Save daily portfolio equity

    curves.to_csv(

        REPORT_DIR / "equity_curves.csv",

        index=False,

        date_format="%Y-%m-%d"
    )

    # Save simulated trading history

    pd.DataFrame(trade_records).to_csv(

        REPORT_DIR / "simulated_trades.csv",

        index=False,

        date_format="%Y-%m-%d"
    )

    # Save base-cost results separately

    base_results = results[
        results["Scenario"] == "Base Cost"
    ]

    base_results.to_csv(

        REPORT_DIR / "base_cost_results.csv",

        index=False
    )

    configuration = {

        "initial_capital": INITIAL_CAPITAL,

        "capital_per_stock": CAPITAL_PER_STOCK,

        "symbols": SYMBOLS,

        "horizons": HORIZONS,

        "cost_scenarios": COST_SCENARIOS,

        "strategy": "Long-only",

        "signal_time": "Session close",

        "entry": "Next session adjusted open",

        "exit": "Target session adjusted close",

        "position_sizing": (
            "Independent equal initial capital "
            "allocations with fractional units"
        ),

        "overlapping_positions": False,

        "risk_free_rate": 0,

        "holdout_start": cutoff.strftime(
            "%Y-%m-%d"
        ),

        "holdout_evaluated": False
    }

    (
        REPORT_DIR / "backtest_config.json"
    ).write_text(

        json.dumps(configuration, indent=4),

        encoding="utf-8"
    )

    save_equity_charts(curves)

    print("\nBASE COST BACKTEST RESULTS")

    print(

        base_results[

            [
                "Horizon",
                "Task",
                "Model",
                "FinalCapital",
                "GrossReturnPct",
                "TotalReturnPct",
                "SharpeRatio",
                "MaxDrawdownPct",
                "CompletedTrades"
            ]

        ].round(4).to_string(index=False)
    )

    print("\n" + "=" * 55)

    print("Backtesting completed successfully")

    print("Final holdout remains untouched")

    print(f"Reports saved in: {REPORT_DIR}")

    print("=" * 55)


if __name__ == "__main__":

    run()
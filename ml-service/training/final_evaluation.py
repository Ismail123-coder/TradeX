import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from baseline import (
    load_metadata,
    load_dataset,
    train_baselines,
    create_prediction_records,
    summarize_predictions
)

import random_forest as rf
import gradient_boosting as gb
import backtest as bt


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

COMPARISON_DIR = (
    BASE_DIR / "reports" / "gradient_boosting"
)

REPORT_DIR = (
    BASE_DIR / "reports" / "final_evaluation"
)

REPORT_DIR.mkdir(parents=True, exist_ok=True)

SELECTION_FILE = REPORT_DIR / "selected_models.json"

HORIZONS = [1, 5]

TASKS = ["Regression", "Classification"]


# Files used to reproduce the experiment

INPUT_FILES = [
    DATA_DIR / "dataset_1d.csv",
    DATA_DIR / "dataset_5d.csv",
    DATA_DIR / "feature_metadata.json",
    DATA_DIR / "all_stocks_cleaned.csv",

    COMPARISON_DIR / "regression_comparison.csv",
    COMPARISON_DIR / "classification_comparison.csv",

    BASE_DIR / "training" / "baseline.py",
    BASE_DIR / "training" / "random_forest.py",
    BASE_DIR / "training" / "gradient_boosting.py",
    BASE_DIR / "training" / "backtest.py",

    Path(__file__).resolve()
]


def fingerprint_inputs():

    fingerprints = {}

    for path in INPUT_FILES:

        if not path.exists():
            raise FileNotFoundError(
                f"Required file not found: {path.name}"
            )

        fingerprints[str(path.relative_to(BASE_DIR))] = (
            hashlib.sha256(
                path.read_bytes()
            ).hexdigest()
        )

    return fingerprints


def write_json(path, data):

    path.write_text(
        json.dumps(data, indent=4),
        encoding="utf-8"
    )


# ---------------------------------------
# STEP 1: FREEZE MODEL SELECTION
# ---------------------------------------

def select_models():

    if SELECTION_FILE.exists():

        raise FileExistsError(
            "Model selection is already frozen. "
            "Use --evaluate instead."
        )

    features, cutoff = load_metadata()

    regression = pd.read_csv(
        COMPARISON_DIR / "regression_comparison.csv"
    )

    classification = pd.read_csv(
        COMPARISON_DIR / "classification_comparison.csv"
    )

    selected = []

    for horizon in HORIZONS:

        reg = regression[
            regression["Horizon"] == horizon
        ].copy()

        clf = classification[
            classification["Horizon"] == horizon
        ].copy()

        if len(reg) != 10 or len(clf) != 9:

            raise ValueError(
                f"Incomplete comparison for {horizon} days"
            )

        if (
            reg["Model"].duplicated().any()
            or clf["Model"].duplicated().any()
            or not np.isfinite(
                reg[["RMSE", "MAE"]]
            ).all().all()
            or not np.isfinite(
                clf[["F1Score", "Accuracy"]]
            ).all().all()
        ):

            raise ValueError(
                "Invalid development comparison results"
            )

        # Select regression model

        best_reg = reg.sort_values(
            ["RMSE", "MAE", "Model"]
        ).iloc[0]

        selected.append({

            "horizon": horizon,
            "task": "Regression",
            "model": str(best_reg["Model"]),
            "selection_metric": "RMSE",
            "validation_score": float(best_reg["RMSE"])
        })

        # Select classification model

        best_clf = clf.sort_values(
            ["F1Score", "Accuracy", "Model"],
            ascending=[False, False, True]
        ).iloc[0]

        selected.append({

            "horizon": horizon,
            "task": "Classification",
            "model": str(best_clf["Model"]),
            "selection_metric": "F1Score",
            "validation_score": float(best_clf["F1Score"])
        })

    selection = {

        "selected_at_utc": datetime.now(
            timezone.utc
        ).isoformat(),

        "holdout_start": cutoff.strftime("%Y-%m-%d"),

        "features": features,

        "models": selected,

        "training_protocol": (
            "Fit on development data only; "
            "fixed models throughout holdout"
        ),

        "input_fingerprints": fingerprint_inputs()
    }

    write_json(SELECTION_FILE, selection)

    print("\nSELECTED MODELS")

    print(
        pd.DataFrame(selected).to_string(index=False)
    )

    print("\nModel selection frozen successfully")

    print(f"Saved: {SELECTION_FILE}")


# ---------------------------------------
# STEP 2: LOAD RESERVED HOLDOUT
# ---------------------------------------

def load_holdout(horizon, features, cutoff):

    df = pd.read_csv(

        DATA_DIR / f"dataset_{horizon}d.csv",

        parse_dates=["Date", "TargetDate"]
    )

    holdout = df[
        df["Split"] == "holdout"
    ].copy()

    if holdout.empty:

        raise ValueError(
            f"Empty holdout for {horizon} days"
        )

    if (
        holdout["Date"].isna().any()
        or holdout["TargetDate"].isna().any()
        or (holdout["Date"] < cutoff).any()
        or (
            holdout["TargetDate"] <= holdout["Date"]
        ).any()
    ):

        raise ValueError("Invalid holdout dates")

    if holdout.duplicated(
        ["Symbol", "Exchange", "Date"]
    ).any():

        raise ValueError(
            "Duplicate holdout observations"
        )

    numeric = features + [
        "TargetReturn",
        "TargetDirection"
    ]

    if not np.isfinite(
        holdout[numeric]
    ).all().all():

        raise ValueError(
            "Invalid holdout feature or target values"
        )

    if not holdout["TargetDirection"].eq(
        holdout["TargetReturn"].gt(0).astype(int)
    ).all():

        raise ValueError("Invalid direction labels")

    return holdout.sort_values(
        ["Date", "Symbol"]
    ).reset_index(drop=True)


# ---------------------------------------
# STEP 3: TRAIN SELECTED MODELS
# ---------------------------------------

def predict_selected(
    model_name,
    task,
    train,
    holdout,
    features,
    baseline_predictions
):

    # Return existing baseline predictions
    # if a simple model won selection.

    if model_name in baseline_predictions:

        return baseline_predictions[model_name]

    # Recreate selected Random Forest configuration

    if model_name.startswith("Random Forest "):

        config_name = model_name.replace(
            "Random Forest ", "", 1
        )

        regressor, classifier = rf.create_models(
            rf.CONFIGURATIONS[config_name]
        )

    # Recreate selected Gradient Boosting configuration

    elif model_name.startswith("Gradient Boosting "):

        config_name = model_name.replace(
            "Gradient Boosting ", "", 1
        )

        regressor, classifier = gb.create_models(
            gb.CONFIGURATIONS[config_name]
        )

    else:

        raise ValueError(
            f"Unsupported selected model: {model_name}"
        )

    if task == "Regression":

        model = regressor

        target = "TargetReturn"

    else:

        model = classifier

        target = "TargetDirection"

    model.fit(
        train[features],
        train[target]
    )

    return model.predict(
        holdout[features]
    )


def evaluate_forecasts(selection):

    features = selection["features"]

    cutoff = pd.Timestamp(
        selection["holdout_start"]
    )

    frames = []

    training_details = []

    for horizon in HORIZONS:

        print(f"\nEvaluating {horizon}-day holdout...")

        # Training includes development observations only

        train = load_dataset(
            horizon,
            features,
            cutoff
        )

        holdout = load_holdout(
            horizon,
            features,
            cutoff
        )

        if train["TargetDirection"].nunique() < 2:

            raise ValueError(
                "Training requires both direction classes"
            )

        print(f"Training records: {len(train)}")

        print(f"Holdout records: {len(holdout)}")

        training_details.append({

            "Horizon": horizon,

            "TrainingRows": len(train),

            "HoldoutRows": len(holdout),

            "LatestTrainingTarget": (
                train["TargetDate"].max()
            ),

            "HoldoutStart": holdout["Date"].min(),

            "HoldoutEnd": holdout["Date"].max()
        })

        # Evaluate fixed baseline benchmarks

        regression, classification = train_baselines(
            train,
            holdout,
            features,
            horizon
        )

        predictions_by_task = {

            "Regression": regression,

            "Classification": classification
        }

        for task in TASKS:

            selected = [

                item for item in selection["models"]

                if item["horizon"] == horizon
                and item["task"] == task
            ]

            if len(selected) != 1:

                raise ValueError(
                    "Invalid frozen model selection"
                )

            model_name = selected[0]["model"]

            predictions = predictions_by_task[task]

            predictions[model_name] = predict_selected(

                model_name,

                task,

                train,

                holdout,

                features,

                predictions
            )

            # Save predictions without reselecting models

            for name, values in predictions.items():

                if not np.isfinite(values).all():

                    raise ValueError(
                        f"Invalid predictions: {name}"
                    )

                records = create_prediction_records(

                    holdout,

                    values,

                    name,

                    task,

                    horizon,

                    fold=0
                )

                records["SelectedModel"] = (
                    name == model_name
                )

                frames.append(records)

    return (

        pd.concat(frames, ignore_index=True),

        pd.DataFrame(training_details)
    )


# ---------------------------------------
# STEP 4: HOLDOUT BACKTESTING
# ---------------------------------------

def evaluate_backtests(predictions, cutoff):

    prices = pd.read_csv(

        DATA_DIR / "all_stocks_cleaned.csv",

        parse_dates=["Date"]
    )

    prices = prices.loc[

        (prices["Date"] >= cutoff)

        & prices["Symbol"].isin(bt.SYMBOLS)

        & prices["Exchange"].eq("NSE")

    ].copy()

    if prices.duplicated(["Symbol", "Date"]).any():

        raise ValueError("Duplicate holdout prices")

    price_columns = ["Adj Open", "Adj Close"]

    if (
        not np.isfinite(
            prices[price_columns]
        ).all().all()

        or prices[price_columns].le(0).any().any()
    ):

        raise ValueError("Invalid holdout prices")

    results = []

    equity_frames = []

    trade_records = []

    for horizon in HORIZONS:

        print(f"\nBacktesting {horizon}-day holdout...")

        (
            model_groups,
            schedules,
            stock_prices,
            calendar
        ) = bt.prepare_horizon(
            prices,
            predictions,
            horizon
        )

        strategies = []

        for (task, model), group in model_groups:

            strategies.append((

                task,

                model,

                schedules,

                bt.generate_signals(group, task)
            ))

        # Predetermined buy-and-hold benchmark

        hold_windows, hold_signals = (
            bt.create_benchmarks(calendar)
        )

        strategies.append((

            "Benchmark",

            "Buy and Hold",

            hold_windows,

            hold_signals
        ))

        strategies.append((

            "Benchmark",

            "No Trade",

            schedules,

            {}
        ))

        for scenario, costs in bt.COST_SCENARIOS.items():

            for task, model, windows, signals in strategies:

                equity, trades = bt.simulate_portfolio(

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

                metrics = bt.calculate_metrics(
                    equity,
                    trades
                )

                results.append({
                    **identity,
                    **metrics
                })

                equity_frames.append(

                    pd.DataFrame({

                        "Date": equity.index,

                        "Equity": equity.to_numpy(),

                        **identity
                    })
                )

                for trade in trades:

                    trade_records.append({

                        **identity,

                        **trade
                    })

    results = pd.DataFrame(results)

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

    curves = pd.concat(
        equity_frames,
        ignore_index=True
    )

    return (
        results,
        curves,
        pd.DataFrame(trade_records)
    )


# ---------------------------------------
# STEP 5: GENERATE FINAL REPORTS
# ---------------------------------------

def evaluate():

    if not SELECTION_FILE.exists():

        raise FileNotFoundError(
            "Run --select before holdout evaluation"
        )

    completion_file = (
        REPORT_DIR / "evaluation_summary.json"
    )

    if completion_file.exists():

        raise FileExistsError(
            "Final evaluation already completed. "
            "Preserve the original holdout results."
        )

    selection = json.loads(
        SELECTION_FILE.read_text(encoding="utf-8")
    )

    # Ensure the experimental inputs are unchanged

    if (
        selection["input_fingerprints"]
        != fingerprint_inputs()
    ):

        raise ValueError(
            "Experiment inputs changed after model selection"
        )

    features, cutoff = load_metadata()

    if (
        features != selection["features"]

        or cutoff != pd.Timestamp(
            selection["holdout_start"]
        )
    ):

        raise ValueError(
            "Feature or holdout configuration changed"
        )

    predictions, training_details = evaluate_forecasts(
        selection
    )

    # Calculate forecasting performance

    regression, classification = summarize_predictions(

        predictions,

        ["Horizon", "Task", "Model"]
    )

    selected_predictions = predictions[
        predictions["SelectedModel"]
    ]

    selected_regression, selected_classification = (
        summarize_predictions(

            selected_predictions,

            ["Horizon", "Task", "Model"]
        )
    )

    # Calculate performance by stock

    stock_regression, stock_classification = (
        summarize_predictions(

            selected_predictions,

            ["Horizon", "Symbol", "Task", "Model"]
        )
    )

    # Evaluate trading performance

    backtests, curves, trades = evaluate_backtests(

        predictions,

        cutoff
    )

    base_cost = backtests[
        backtests["Scenario"] == "Base Cost"
    ]

    # Save all reports

    reports = {

        "holdout_predictions.csv": predictions,

        "training_details.csv": training_details,

        "regression_results.csv": regression,

        "classification_results.csv": classification,

        "selected_regression_results.csv": (
            selected_regression
        ),

        "selected_classification_results.csv": (
            selected_classification
        ),

        "stock_regression_results.csv": stock_regression,

        "stock_classification_results.csv": (
            stock_classification
        ),

        "holdout_backtest_results.csv": backtests,

        "holdout_base_cost_results.csv": base_cost,

        "holdout_equity_curves.csv": curves,

        "holdout_simulated_trades.csv": trades
    }

    for filename, report in reports.items():

        report.to_csv(

            REPORT_DIR / filename,

            index=False,

            date_format="%Y-%m-%d"
        )

        print(f"Saved: {filename}")

    summary = {

        "evaluated_at_utc": datetime.now(
            timezone.utc
        ).isoformat(),

        "holdout_start": selection["holdout_start"],

        "holdout_evaluated": True,

        "model_selection_changed": False,

        "selected_models": selection["models"],

        "regression_results": json.loads(
            selected_regression.to_json(
                orient="records"
            )
        ),

        "classification_results": json.loads(
            selected_classification.to_json(
                orient="records"
            )
        ),

        "cost_scenarios": bt.COST_SCENARIOS,

        "initial_capital": bt.INITIAL_CAPITAL
    }

    write_json(completion_file, summary)

    print("\nFINAL SELECTED REGRESSION RESULTS")

    print(
        selected_regression.round(6)
        .to_string(index=False)
    )

    print("\nFINAL SELECTED CLASSIFICATION RESULTS")

    print(
        selected_classification.round(6)
        .to_string(index=False)
    )

    print("\nHOLDOUT BASE COST BACKTEST RESULTS")

    print(

        base_cost[

            [
                "Horizon",
                "Task",
                "Model",
                "FinalCapital",
                "TotalReturnPct",
                "SharpeRatio",
                "MaxDrawdownPct",
                "CompletedTrades"
            ]

        ].round(4).to_string(index=False)
    )

    print("\n" + "=" * 55)

    print("Final holdout evaluation completed")

    print("Frozen model selection remains unchanged")

    print(f"Reports saved in: {REPORT_DIR}")

    print("=" * 55)


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="TradeX Final Model Evaluation"
    )

    group = parser.add_mutually_exclusive_group(
        required=True
    )

    group.add_argument(
        "--select",
        action="store_true"
    )

    group.add_argument(
        "--evaluate",
        action="store_true"
    )

    args = parser.parse_args()

    if args.select:

        select_models()

    elif args.evaluate:

        evaluate()
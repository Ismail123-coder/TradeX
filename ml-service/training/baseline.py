import json
from pathlib import Path

import numpy as np
import pandas as pd

from sklearn.linear_model import (
    LinearRegression,
    LogisticRegression
)

from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score
)


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

REPORT_DIR = BASE_DIR / "reports" / "baseline"

REPORT_DIR.mkdir(parents=True, exist_ok=True)


# Model configuration

HORIZONS = [1, 5]

N_SPLITS = 5

RANDOM_STATE = 42

INITIAL_TRAIN_RATIO = 0.50


def load_metadata():

    metadata_path = DATA_DIR / "feature_metadata.json"

    if not metadata_path.exists():

        raise FileNotFoundError(
            "Feature metadata not found. "
            "Run feature_engineering.py first."
        )

    metadata = json.loads(
        metadata_path.read_text(encoding="utf-8")
    )

    features = metadata["feature_columns"]

    cutoff = pd.Timestamp(
        metadata["holdout_start"]
    )

    if (
        len(features) != 24
        or len(set(features)) != 24
        or any(
            feature.startswith("Target")
            or feature in ["Date", "Split"]
            for feature in features
        )
    ):

        raise ValueError(
            "Invalid feature configuration"
        )

    return features, cutoff


def load_dataset(horizon, features, cutoff):

    file_path = (
        DATA_DIR / f"dataset_{horizon}d.csv"
    )

    if not file_path.exists():

        raise FileNotFoundError(
            f"Dataset not found: {file_path.name}"
        )

    df = pd.read_csv(
        file_path,
        parse_dates=["Date", "TargetDate"]
    )

    required = features + [
        "Symbol",
        "Exchange",
        "Date",
        "TargetDate",
        "TargetReturn",
        "TargetDirection",
        "Split"
    ]

    missing = [
        column for column in required
        if column not in df.columns
    ]

    if missing:

        raise ValueError(
            f"Missing columns: {missing}"
        )

    # Use only development observations

    development = df[
        df["Split"] == "development"
    ].copy()

    if development.empty:

        raise ValueError(
            "Development dataset is empty"
        )

    # Prevent holdout leakage

    if (
        development["Date"].isna().any()
        or development["TargetDate"].isna().any()
        or (development["Date"] >= cutoff).any()
        or (development["TargetDate"] >= cutoff).any()
        or (
            development["TargetDate"]
            <= development["Date"]
        ).any()
    ):

        raise ValueError(
            "Invalid development dates"
        )

    if development.duplicated(
        ["Symbol", "Exchange", "Date"]
    ).any():

        raise ValueError(
            "Duplicate development observations"
        )

    numeric_columns = features + [
        "TargetReturn",
        "TargetDirection"
    ]

    if not np.isfinite(
        development[numeric_columns]
    ).all().all():

        raise ValueError(
            "Missing or invalid model values"
        )

    if not development["TargetDirection"].eq(
        development["TargetReturn"].gt(0).astype(int)
    ).all():

        raise ValueError(
            "Invalid direction labels"
        )

    development = development.sort_values(
        ["Date", "Symbol"]
    ).reset_index(drop=True)

    print(f"Development records: {len(development)}")

    return development


def walk_forward_splits(df):

    # Use common trading dates for all stocks

    dates = np.sort(
        df["Date"].unique()
    )

    initial_train_size = int(
        len(dates) * INITIAL_TRAIN_RATIO
    )

    remaining_dates = dates[initial_train_size:]

    if (
        initial_train_size < 30
        or len(remaining_dates) < N_SPLITS
    ):

        raise ValueError(
            "Insufficient dates for validation"
        )

    validation_blocks = np.array_split(
        remaining_dates,
        N_SPLITS
    )

    for fold, block in enumerate(
        validation_blocks,
        start=1
    ):

        validation_start = pd.Timestamp(block[0])

        validation_end = pd.Timestamp(block[-1])

        # Purge training observations whose
        # target dates reach the validation period

        train = df[
            (df["Date"] < validation_start)
            & (df["TargetDate"] < validation_start)
        ].copy()

        validation = df[
            df["Date"].between(
                validation_start,
                validation_end
            )
        ].copy()

        if train.empty or validation.empty:

            raise ValueError(
                f"Empty dataset in fold {fold}"
            )

        if train["TargetDirection"].nunique() < 2:

            raise ValueError(
                f"Both direction classes required "
                f"in fold {fold}"
            )

        yield fold, train, validation


def train_baselines(
    train,
    validation,
    features,
    horizon
):

    X_train = train[features]

    X_validation = validation[features]

    y_return = train["TargetReturn"]

    y_direction = train["TargetDirection"]

    count = len(validation)

    momentum = validation[
        f"return_{horizon}d"
    ].to_numpy()

    # ---------------------------
    # Regression baselines
    # ---------------------------

    regression_predictions = {

        "Random Walk": np.zeros(count),

        "Historical Mean": np.full(
            count,
            y_return.mean()
        ),

        "Momentum": momentum
    }

    # Linear regression
    # Scaler is fitted on training data only

    linear_model = make_pipeline(
        StandardScaler(),
        LinearRegression()
    )

    linear_model.fit(
        X_train,
        y_return
    )

    regression_predictions["Linear Regression"] = (
        linear_model.predict(X_validation)
    )

    # ---------------------------
    # Classification baselines
    # ---------------------------

    positive_rate = float(
        y_direction.mean()
    )

    majority_class = int(
        positive_rate > 0.5
    )

    classification_predictions = {

        "Majority Class": np.full(
            count,
            majority_class
        ),

        "Momentum Direction": (
            momentum > 0
        ).astype(int)
    }

    # Logistic regression

    logistic_model = make_pipeline(
        StandardScaler(),

        LogisticRegression(
            max_iter=2000,
            random_state=RANDOM_STATE
        )
    )

    logistic_model.fit(
        X_train,
        y_direction
    )

    classification_predictions[
        "Logistic Regression"
    ] = logistic_model.predict(
        X_validation
    )

    return (
        regression_predictions,
        classification_predictions
    )


def regression_metrics(actual, predicted):

    return {

        "MAE": float(
            mean_absolute_error(
                actual,
                predicted
            )
        ),

        "RMSE": float(
            np.sqrt(
                mean_squared_error(
                    actual,
                    predicted
                )
            )
        ),

        "DirectionalAccuracy": float(
            accuracy_score(
                actual > 0,
                predicted > 0
            )
        )
    }


def classification_metrics(actual, predicted):

    return {

        "Accuracy": float(
            accuracy_score(
                actual,
                predicted
            )
        ),

        "Precision": float(
            precision_score(
                actual,
                predicted,
                zero_division=0
            )
        ),

        "Recall": float(
            recall_score(
                actual,
                predicted,
                zero_division=0
            )
        ),

        "F1Score": float(
            f1_score(
                actual,
                predicted,
                zero_division=0
            )
        )
    }


def create_prediction_records(
    validation,
    predictions,
    model_name,
    task,
    horizon,
    fold
):

    records = validation[
        [
            "Symbol",
            "Exchange",
            "Date",
            "TargetDate"
        ]
    ].copy()

    records["Horizon"] = horizon

    records["Fold"] = fold

    records["Task"] = task

    records["Model"] = model_name

    target = (
        "TargetReturn"
        if task == "Regression"
        else "TargetDirection"
    )

    records["Actual"] = (
        validation[target].to_numpy()
    )

    records["Predicted"] = predictions

    return records


def evaluate_horizon(
    horizon,
    features,
    cutoff
):

    print("\n" + "=" * 55)

    print(f"Evaluating {horizon}-day prediction models")

    print("=" * 55)

    df = load_dataset(
        horizon,
        features,
        cutoff
    )

    prediction_frames = []

    fold_reports = []

    for fold, train, validation in walk_forward_splits(df):

        print(f"\nFold {fold}/{N_SPLITS}")

        print(f"Training records: {len(train)}")

        print(f"Validation records: {len(validation)}")

        print(
            f"Validation period: "
            f"{validation['Date'].min().date()} "
            f"to {validation['Date'].max().date()}"
        )

        fold_reports.append({

            "Horizon": horizon,

            "Fold": fold,

            "TrainingRows": len(train),

            "ValidationRows": len(validation),

            "TrainingStart": train["Date"].min(),

            "TrainingEnd": train["Date"].max(),

            "LatestTrainingTarget": (
                train["TargetDate"].max()
            ),

            "ValidationStart": (
                validation["Date"].min()
            ),

            "ValidationEnd": (
                validation["Date"].max()
            )
        })

        regression, classification = train_baselines(
            train,
            validation,
            features,
            horizon
        )

        for task, predictions in [
            ("Regression", regression),
            ("Classification", classification)
        ]:

            for model_name, values in predictions.items():

                if not np.isfinite(values).all():

                    raise ValueError(
                        f"Invalid predictions: {model_name}"
                    )

                records = create_prediction_records(
                    validation,
                    values,
                    model_name,
                    task,
                    horizon,
                    fold
                )

                prediction_frames.append(records)

    return (
        pd.concat(
            prediction_frames,
            ignore_index=True
        ),
        pd.DataFrame(fold_reports)
    )


def summarize_predictions(
    predictions,
    group_columns
):

    regression_results = []

    classification_results = []

    for keys, group in predictions.groupby(
        group_columns,
        sort=True
    ):

        if not isinstance(keys, tuple):

            keys = (keys,)

        details = dict(
            zip(group_columns, keys)
        )

        details["Samples"] = len(group)

        actual = group["Actual"].to_numpy()

        predicted = group["Predicted"].to_numpy()

        if details["Task"] == "Regression":

            details.update(
                regression_metrics(
                    actual,
                    predicted
                )
            )

            regression_results.append(details)

        else:

            details.update(
                classification_metrics(
                    actual,
                    predicted
                )
            )

            classification_results.append(details)

    return (
        pd.DataFrame(regression_results),
        pd.DataFrame(classification_results)
    )


def run():

    print("=" * 55)

    print("TradeX Baseline Model Evaluation")

    print("=" * 55)

    features, cutoff = load_metadata()

    print(f"Input features: {len(features)}")

    print(f"Reserved holdout starts: {cutoff.date()}")

    all_predictions = []

    all_folds = []

    for horizon in HORIZONS:

        predictions, folds = evaluate_horizon(
            horizon,
            features,
            cutoff
        )

        all_predictions.append(predictions)

        all_folds.append(folds)

    predictions = pd.concat(
        all_predictions,
        ignore_index=True
    )

    folds = pd.concat(
        all_folds,
        ignore_index=True
    )

    # Overall out-of-fold performance

    regression, classification = summarize_predictions(
        predictions,

        ["Horizon", "Task", "Model"]
    )

    # Performance by validation fold

    fold_regression, fold_classification = (
        summarize_predictions(
            predictions,

            ["Horizon", "Fold", "Task", "Model"]
        )
    )

    # Performance by stock

    stock_regression, stock_classification = (
        summarize_predictions(
            predictions,

            ["Horizon", "Symbol", "Task", "Model"]
        )
    )

    regression = regression.sort_values(
        ["Horizon", "RMSE"]
    )

    classification = classification.sort_values(
        ["Horizon", "F1Score"],
        ascending=[True, False]
    )

    # Save evaluation reports

    reports = {

        "baseline_predictions.csv": predictions,

        "validation_folds.csv": folds,

        "regression_results.csv": regression,

        "classification_results.csv": classification,

        "fold_regression_results.csv": fold_regression,

        "fold_classification_results.csv": (
            fold_classification
        ),

        "stock_regression_results.csv": stock_regression,

        "stock_classification_results.csv": (
            stock_classification
        )
    }

    for filename, report in reports.items():

        report.to_csv(
            REPORT_DIR / filename,
            index=False,
            date_format="%Y-%m-%d"
        )

        print(f"Saved: {filename}")

    # Save evaluation configuration

    configuration = {

        "horizons": HORIZONS,

        "validation_folds": N_SPLITS,

        "initial_train_ratio": INITIAL_TRAIN_RATIO,

        "random_state": RANDOM_STATE,

        "features": features,

        "holdout_start": cutoff.strftime(
            "%Y-%m-%d"
        ),

        "holdout_evaluated": False,

        "training_strategy": (
            "Pooled multi-stock expanding window "
            "with target-date purging"
        )
    }

    (
        REPORT_DIR / "baseline_config.json"
    ).write_text(

        json.dumps(configuration, indent=4),

        encoding="utf-8"
    )

    print("\nREGRESSION RESULTS")

    print(
        regression.round(6).to_string(
            index=False
        )
    )

    print("\nCLASSIFICATION RESULTS")

    print(
        classification.round(6).to_string(
            index=False
        )
    )

    print("\n" + "=" * 55)

    print("Baseline model evaluation completed")

    print("Final holdout remains untouched")

    print(f"Reports directory: {REPORT_DIR}")

    print("=" * 55)


if __name__ == "__main__":

    run()
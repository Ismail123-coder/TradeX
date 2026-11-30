import json
from pathlib import Path

import numpy as np
import pandas as pd

from sklearn.ensemble import (
    RandomForestRegressor,
    RandomForestClassifier
)

# Reuse existing evaluation functions

from baseline import (
    load_metadata,
    load_dataset,
    walk_forward_splits,
    create_prediction_records,
    summarize_predictions
)

# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

REPORT_DIR = BASE_DIR / "reports" / "random_forest"

BASELINE_DIR = BASE_DIR / "reports" / "baseline"

REPORT_DIR.mkdir(parents=True, exist_ok=True)

# Model configuration

HORIZONS = [1, 5]

RANDOM_STATE = 42

CONFIGURATIONS = {

    "RF-A": {
        "n_estimators": 100,
        "max_depth": 5,
        "min_samples_leaf": 20
    },

    "RF-B": {
        "n_estimators": 200,
        "max_depth": 8,
        "min_samples_leaf": 10
    },

    "RF-C": {
        "n_estimators": 200,
        "max_depth": 12,
        "min_samples_leaf": 5
    }
}

def create_models(config):

    parameters = {
        **config,
        "max_features": "sqrt",
        "random_state": RANDOM_STATE,
        "n_jobs": -1
    }

    regressor = RandomForestRegressor(
        **parameters
    )

    classifier = RandomForestClassifier(
        **parameters
    )

    return regressor, classifier

def evaluate_horizon(horizon, features, cutoff):

    print("\n" + "=" * 55)

    print(f"Random Forest: {horizon}-day prediction")

    print("=" * 55)

    df = load_dataset(
        horizon,
        features,
        cutoff
    )

    prediction_frames = []

    importance_records = []

    # Use the same chronological folds as baselines

    for fold, train, validation in walk_forward_splits(df):

        print(f"\nValidation fold: {fold}")

        print(f"Training records: {len(train)}")

        print(f"Validation records: {len(validation)}")

        X_train = train[features]

        X_validation = validation[features]

        y_return = train["TargetReturn"]

        y_direction = train["TargetDirection"]

        for name, config in CONFIGURATIONS.items():

            print(f"Training {name}...")

            regressor, classifier = create_models(
                config
            )

            # Train return prediction model

            regressor.fit(
                X_train,
                y_return
            )

            # Train direction prediction model

            classifier.fit(
                X_train,
                y_direction
            )

            # Generate validation predictions

            predicted_returns = regressor.predict(
                X_validation
            )

            predicted_directions = classifier.predict(
                X_validation
            )

            models = [
                (
                    "Regression",
                    regressor,
                    predicted_returns
                ),
                (
                    "Classification",
                    classifier,
                    predicted_directions
                )
            ]

            for task, model, predictions in models:

                if not np.isfinite(predictions).all():

                    raise ValueError(
                        f"Invalid predictions: {name}"
                    )

                records = create_prediction_records(
                    validation,
                    predictions,
                    f"Random Forest {name}",
                    task,
                    horizon,
                    fold
                )

                # Retain estimated UP probability
                # for classification models

                if task == "Classification":

                    positive_index = list(
                        model.classes_
                    ).index(1)

                    records["ProbabilityUp"] = (
                        model.predict_proba(
                            X_validation
                        )[:, positive_index]
                    )

                else:

                    records["ProbabilityUp"] = np.nan

                prediction_frames.append(records)

                # Record feature importance

                for feature, importance in zip(
                    features,
                    model.feature_importances_
                ):

                    importance_records.append({

                        "Horizon": horizon,

                        "Fold": fold,

                        "Task": task,

                        "Model": f"Random Forest {name}",

                        "Feature": feature,

                        "Importance": float(importance)
                    })

    return (
        pd.concat(
            prediction_frames,
            ignore_index=True
        ),

        pd.DataFrame(importance_records)
    )

def load_baseline_predictions():

    file_path = (
        BASELINE_DIR /
        "baseline_predictions.csv"
    )

    if not file_path.exists():

        raise FileNotFoundError(
            "Baseline predictions not found. "
            "Run training/baseline.py first."
        )

    return pd.read_csv(
        file_path,
        parse_dates=["Date", "TargetDate"]
    )

def verify_comparable_predictions(baseline, forest):

    print("\nVerifying comparable validation samples...")

    keys = [
        "Horizon",
        "Fold",
        "Symbol",
        "Exchange",
        "Date",
        "TargetDate"
    ]

    # Every model must be evaluated using
    # identical observations within each task.

    for horizon in HORIZONS:

        for task in [
            "Regression",
            "Classification"
        ]:

            baseline_group = baseline[
                (baseline["Horizon"] == horizon)
                & (baseline["Task"] == task)
            ]

            forest_group = forest[
                (forest["Horizon"] == horizon)
                & (forest["Task"] == task)
            ]

            if baseline_group.empty or forest_group.empty:

                raise ValueError(
                    "Missing comparison predictions"
                )

            reference_model = (
                baseline_group["Model"].iloc[0]
            )

            reference = baseline_group[
                baseline_group["Model"] == reference_model
            ]

            reference = reference[
                keys + ["Actual"]
            ].sort_values(keys).reset_index(drop=True)

            if reference.duplicated(keys).any():

                raise ValueError(
                    "Duplicate validation observations"
                )

            combined = pd.concat(
                [baseline_group, forest_group],
                ignore_index=True
            )

            for model_name, group in combined.groupby("Model"):

                actual = group[
                    keys + ["Actual"]
                ].sort_values(keys).reset_index(drop=True)

                try:

                    pd.testing.assert_frame_equal(
                        reference[keys],
                        actual[keys],
                        check_dtype=False
                    )

                    np.testing.assert_allclose(
                        reference["Actual"],
                        actual["Actual"],
                        rtol=1e-10,
                        atol=1e-12
                    )

                except AssertionError as error:

                    raise ValueError(
                        f"Validation mismatch: {model_name}. "
                        "Regenerate baseline reports using "
                        "the same dataset."
                    ) from error

    print("Validation samples match successfully")

def select_best_models(regression, classification):

    # Lowest RMSE for regression

    best_regression = (
        regression
        .sort_values(
            ["Horizon", "RMSE", "MAE", "Model"]
        )
        .groupby("Horizon", sort=True)
        .head(1)
    )

    # Highest F1 score for classification

    best_classification = (
        classification
        .sort_values(
            ["Horizon", "F1Score", "Accuracy", "Model"],
            ascending=[True, False, False, True]
        )
        .groupby("Horizon", sort=True)
        .head(1)
    )

    return best_regression, best_classification

def save_feature_importance(importance):

    # Average importance across validation folds

    summary = (
        importance
        .groupby(
            [
                "Horizon",
                "Task",
                "Model",
                "Feature"
            ],
            as_index=False
        )["Importance"]
        .mean()
    )

    summary = summary.sort_values(

        [
            "Horizon",
            "Task",
            "Model",
            "Importance"
        ],

        ascending=[
            True,
            True,
            True,
            False
        ]
    )

    summary.to_csv(
        REPORT_DIR / "feature_importance.csv",
        index=False
    )

    return summary

def run():

    print("=" * 55)

    print("TradeX Random Forest Model Evaluation")

    print("=" * 55)

    features, cutoff = load_metadata()

    baseline = load_baseline_predictions()

    print(f"Input features: {len(features)}")

    print(f"Holdout starts: {cutoff.date()}")

    all_predictions = []

    all_importance = []

    # Evaluate both prediction horizons

    for horizon in HORIZONS:

        predictions, importance = evaluate_horizon(
            horizon,
            features,
            cutoff
        )

        all_predictions.append(predictions)

        all_importance.append(importance)

    forest_predictions = pd.concat(
        all_predictions,
        ignore_index=True
    )

    importance = pd.concat(
        all_importance,
        ignore_index=True
    )

    # Verify fair comparison with baseline models

    verify_comparable_predictions(
        baseline,
        forest_predictions
    )

    # Random Forest evaluation results

    regression, classification = summarize_predictions(

        forest_predictions,

        ["Horizon", "Task", "Model"]
    )

    best_regression, best_classification = (
        select_best_models(
            regression,
            classification
        )
    )

    # Compare every RF configuration with baselines

    combined_predictions = pd.concat(

        [
            baseline,
            forest_predictions
        ],

        ignore_index=True
    )

    comparison_regression, comparison_classification = (
        summarize_predictions(

            combined_predictions,

            ["Horizon", "Task", "Model"]
        )
    )

    comparison_regression = (
        comparison_regression.sort_values(
            ["Horizon", "RMSE"]
        )
    )

    comparison_classification = (
        comparison_classification.sort_values(
            ["Horizon", "F1Score"],
            ascending=[True, False]
        )
    )

    # Performance by individual stock

    stock_regression, stock_classification = (
        summarize_predictions(

            forest_predictions,

            [
                "Horizon",
                "Symbol",
                "Task",
                "Model"
            ]
        )
    )

    # Save feature importance

    save_feature_importance(importance)

    # Save evaluation reports

    reports = {

        "random_forest_predictions.csv": (
            forest_predictions
        ),

        "regression_results.csv": regression,

        "classification_results.csv": classification,

        "best_regression_models.csv": best_regression,

        "best_classification_models.csv": (
            best_classification
        ),

        "regression_comparison.csv": (
            comparison_regression
        ),

        "classification_comparison.csv": (
            comparison_classification
        ),

        "stock_regression_results.csv": (
            stock_regression
        ),

        "stock_classification_results.csv": (
            stock_classification
        ),

        "fold_feature_importance.csv": importance
    }

    for filename, report in reports.items():

        report.to_csv(

            REPORT_DIR / filename,

            index=False,

            date_format="%Y-%m-%d"
        )

        print(f"Saved: {filename}")

    # Save experimental configuration

    configuration = {

        "horizons": HORIZONS,

        "random_state": RANDOM_STATE,

        "features": features,

        "configurations": CONFIGURATIONS,

        "max_features": "sqrt",

        "holdout_start": cutoff.strftime(
            "%Y-%m-%d"
        ),

        "holdout_evaluated": False,

        "selection_metrics": {

            "regression": "RMSE",

            "classification": "F1Score"
        },

        "best_regression": json.loads(
            best_regression.to_json(
                orient="records"
            )
        ),

        "best_classification": json.loads(
            best_classification.to_json(
                orient="records"
            )
        )
    }

    (
        REPORT_DIR / "random_forest_config.json"
    ).write_text(

        json.dumps(
            configuration,
            indent=4
        ),

        encoding="utf-8"
    )

    # Display results

    print("\nBEST RANDOM FOREST REGRESSION MODELS")

    print(
        best_regression.round(6)
        .to_string(index=False)
    )

    print("\nBEST RANDOM FOREST CLASSIFICATION MODELS")

    print(
        best_classification.round(6)
        .to_string(index=False)
    )

    print("\nREGRESSION MODEL COMPARISON")

    print(
        comparison_regression.round(6)
        .to_string(index=False)
    )

    print("\nCLASSIFICATION MODEL COMPARISON")

    print(
        comparison_classification.round(6)
        .to_string(index=False)
    )

    print("\n" + "=" * 55)

    print("Random Forest evaluation completed")

    print("Final holdout remains untouched")

    print(f"Reports saved in: {REPORT_DIR}")

    print("=" * 55)

if __name__ == "__main__":

    run()
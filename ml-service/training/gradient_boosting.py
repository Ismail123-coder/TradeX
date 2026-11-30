import json
from pathlib import Path

import numpy as np
import pandas as pd

from sklearn.ensemble import (
    GradientBoostingRegressor,
    GradientBoostingClassifier
)

# Reuse existing validation functions

from baseline import (
    load_metadata,
    load_dataset,
    walk_forward_splits,
    create_prediction_records,
    summarize_predictions
)

from random_forest import (
    verify_comparable_predictions,
    select_best_models
)


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

REPORT_DIR = (
    BASE_DIR / "reports" / "gradient_boosting"
)

BASELINE_DIR = (
    BASE_DIR / "reports" / "baseline"
)

FOREST_DIR = (
    BASE_DIR / "reports" / "random_forest"
)

REPORT_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# Model configuration

HORIZONS = [1, 5]

RANDOM_STATE = 42

CONFIGURATIONS = {

    "GB-A": {
        "n_estimators": 100,
        "learning_rate": 0.05,
        "max_depth": 2,
        "min_samples_leaf": 20
    },

    "GB-B": {
        "n_estimators": 200,
        "learning_rate": 0.05,
        "max_depth": 3,
        "min_samples_leaf": 15
    },

    "GB-C": {
        "n_estimators": 200,
        "learning_rate": 0.03,
        "max_depth": 4,
        "min_samples_leaf": 10
    }
}


def create_models(config):

    parameters = {
        **config,
        "subsample": 0.8,
        "random_state": RANDOM_STATE
    }

    regressor = GradientBoostingRegressor(
        loss="squared_error",
        **parameters
    )

    classifier = GradientBoostingClassifier(
        loss="log_loss",
        **parameters
    )

    return regressor, classifier


def evaluate_horizon(horizon, features, cutoff):

    print("\n" + "=" * 55)

    print(
        f"Gradient Boosting: {horizon}-day prediction"
    )

    print("=" * 55)

    df = load_dataset(
        horizon,
        features,
        cutoff
    )

    prediction_frames = []

    importance_records = []

    # Reuse existing chronological validation folds

    for fold, train, validation in walk_forward_splits(df):

        print(f"\nValidation fold: {fold}")

        print(f"Training records: {len(train)}")

        print(f"Validation records: {len(validation)}")

        X_train = train[features]

        X_validation = validation[features]

        y_return = train["TargetReturn"]

        y_direction = train["TargetDirection"]

        # Evaluate each hyperparameter configuration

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

                # Store out-of-fold predictions

                records = create_prediction_records(
                    validation,
                    predictions,
                    f"Gradient Boosting {name}",
                    task,
                    horizon,
                    fold
                )

                # Estimated positive-return probability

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

                # Collect feature importance

                for feature, importance in zip(
                    features,
                    model.feature_importances_
                ):

                    importance_records.append({

                        "Horizon": horizon,

                        "Fold": fold,

                        "Task": task,

                        "Model": (
                            f"Gradient Boosting {name}"
                        ),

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


def load_previous_predictions():

    baseline_file = (
        BASELINE_DIR /
        "baseline_predictions.csv"
    )

    forest_file = (
        FOREST_DIR /
        "random_forest_predictions.csv"
    )

    if not baseline_file.exists():

        raise FileNotFoundError(
            "Baseline predictions not found. "
            "Run training/baseline.py first."
        )

    if not forest_file.exists():

        raise FileNotFoundError(
            "Random Forest predictions not found. "
            "Run training/random_forest.py first."
        )

    baseline = pd.read_csv(
        baseline_file,
        parse_dates=["Date", "TargetDate"]
    )

    forest = pd.read_csv(
        forest_file,
        parse_dates=["Date", "TargetDate"]
    )

    return baseline, forest


def save_feature_importance(importance):

    # Average feature importance across folds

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

    print("Saved: feature_importance.csv")

    return summary


def run():

    print("=" * 55)

    print("TradeX Gradient Boosting Model Evaluation")

    print("=" * 55)

    # Load input features and saved holdout boundary

    features, cutoff = load_metadata()

    baseline, forest = load_previous_predictions()

    print(f"Input features: {len(features)}")

    print(f"Holdout starts: {cutoff.date()}")

    # Verify existing baseline and forest results

    verify_comparable_predictions(
        baseline,
        forest
    )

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

    boosting_predictions = pd.concat(

        all_predictions,

        ignore_index=True
    )

    importance = pd.concat(

        all_importance,

        ignore_index=True
    )

    # Ensure identical validation observations

    verify_comparable_predictions(
        baseline,
        boosting_predictions
    )

    verify_comparable_predictions(
        forest,
        boosting_predictions
    )

    # Gradient Boosting evaluation results

    regression, classification = summarize_predictions(

        boosting_predictions,

        ["Horizon", "Task", "Model"]
    )

    # Select best Gradient Boosting configurations

    best_regression, best_classification = (
        select_best_models(
            regression,
            classification
        )
    )

    # Combine all model predictions

    combined_predictions = pd.concat(

        [
            baseline,
            forest,
            boosting_predictions
        ],

        ignore_index=True
    )

    # Compare baseline, Random Forest
    # and Gradient Boosting models

    comparison_regression, comparison_classification = (
        summarize_predictions(

            combined_predictions,

            ["Horizon", "Task", "Model"]
        )
    )

    comparison_regression = (
        comparison_regression.sort_values(

            ["Horizon", "RMSE", "MAE", "Model"]
        )
    )

    comparison_classification = (
        comparison_classification.sort_values(

            [
                "Horizon",
                "F1Score",
                "Accuracy",
                "Model"
            ],

            ascending=[
                True,
                False,
                False,
                True
            ]
        )
    )

    # Provisional leaders across all models
    # These are not final deployment selections.

    leading_regression, leading_classification = (
        select_best_models(
            comparison_regression,
            comparison_classification
        )
    )

    # Performance by stock

    stock_regression, stock_classification = (
        summarize_predictions(

            boosting_predictions,

            [
                "Horizon",
                "Symbol",
                "Task",
                "Model"
            ]
        )
    )

    # Performance by validation fold

    fold_regression, fold_classification = (
        summarize_predictions(

            boosting_predictions,

            [
                "Horizon",
                "Fold",
                "Task",
                "Model"
            ]
        )
    )

    # Save feature importance

    save_feature_importance(importance)

    # Prepare evaluation reports

    reports = {

        "gradient_boosting_predictions.csv": (
            boosting_predictions
        ),

        "regression_results.csv": regression,

        "classification_results.csv": classification,

        "best_regression_models.csv": (
            best_regression
        ),

        "best_classification_models.csv": (
            best_classification
        ),

        "regression_comparison.csv": (
            comparison_regression
        ),

        "classification_comparison.csv": (
            comparison_classification
        ),

        "leading_regression_models.csv": (
            leading_regression
        ),

        "leading_classification_models.csv": (
            leading_classification
        ),

        "stock_regression_results.csv": (
            stock_regression
        ),

        "stock_classification_results.csv": (
            stock_classification
        ),

        "fold_regression_results.csv": (
            fold_regression
        ),

        "fold_classification_results.csv": (
            fold_classification
        ),

        "fold_feature_importance.csv": importance,

        "all_model_predictions.csv": (
            combined_predictions
        )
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

        "subsample": 0.8,

        "regression_loss": "squared_error",

        "classification_loss": "log_loss",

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
        ),

        "leading_regression": json.loads(
            leading_regression.to_json(
                orient="records"
            )
        ),

        "leading_classification": json.loads(
            leading_classification.to_json(
                orient="records"
            )
        )
    }

    (
        REPORT_DIR /
        "gradient_boosting_config.json"
    ).write_text(

        json.dumps(
            configuration,
            indent=4
        ),

        encoding="utf-8"
    )

    # Display evaluation results

    print("\nBEST GRADIENT BOOSTING REGRESSION MODELS")

    print(
        best_regression.round(6)
        .to_string(index=False)
    )

    print("\nBEST GRADIENT BOOSTING CLASSIFICATION MODELS")

    print(
        best_classification.round(6)
        .to_string(index=False)
    )

    print("\nALL REGRESSION MODEL COMPARISON")

    print(
        comparison_regression.round(6)
        .to_string(index=False)
    )

    print("\nALL CLASSIFICATION MODEL COMPARISON")

    print(
        comparison_classification.round(6)
        .to_string(index=False)
    )

    print("\nLEADING REGRESSION MODELS")

    print(
        leading_regression.round(6)
        .to_string(index=False)
    )

    print("\nLEADING CLASSIFICATION MODELS")

    print(
        leading_classification.round(6)
        .to_string(index=False)
    )

    print("\n" + "=" * 55)

    print("Gradient Boosting evaluation completed")

    print("Final holdout remains untouched")

    print(f"Reports saved in: {REPORT_DIR}")

    print("=" * 55)


if __name__ == "__main__":

    run()
import hashlib
import json
import platform
import tempfile

from pathlib import Path
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import scipy
import sklearn

from sklearn.linear_model import (
    LinearRegression,
    LogisticRegression
)

from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

from baseline import load_metadata, load_dataset

from final_evaluation import (
    fingerprint_inputs,
    load_holdout
)

import random_forest as rf
import gradient_boosting as gb


# Project directories

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data" / "processed"

MODEL_DIR = BASE_DIR / "models"

REPORT_DIR = (
    BASE_DIR / "reports" / "final_evaluation"
)

MODEL_DIR.mkdir(parents=True, exist_ok=True)

HORIZONS = [1, 5]

SYMBOLS = [
    "RELIANCE",
    "TCS",
    "INFY",
    "HDFCBANK",
    "ITC"
]

RANDOM_STATE = 42


def sha256_file(path):

    return hashlib.sha256(
        path.read_bytes()
    ).hexdigest()


def load_selection():

    selection = json.loads(
        (
            REPORT_DIR / "selected_models.json"
        ).read_text(encoding="utf-8")
    )

    evaluation = json.loads(
        (
            REPORT_DIR / "evaluation_summary.json"
        ).read_text(encoding="utf-8")
    )

    if not evaluation["holdout_evaluated"]:

        raise ValueError(
            "Final holdout evaluation is incomplete"
        )

    if selection["models"] != evaluation["selected_models"]:

        raise ValueError(
            "Selected models do not match evaluation"
        )

    if selection["input_fingerprints"] != fingerprint_inputs():

        raise ValueError(
            "Experimental inputs changed after selection"
        )

    features, cutoff = load_metadata()

    if (
        features != selection["features"]
        or cutoff != pd.Timestamp(selection["holdout_start"])
    ):

        raise ValueError(
            "Feature configuration mismatch"
        )

    expected = {
        (h, task)
        for h in HORIZONS
        for task in ["Regression", "Classification"]
    }

    actual = {
        (item["horizon"], item["task"])
        for item in selection["models"]
    }

    if len(selection["models"]) != 4 or actual != expected:

        raise ValueError(
            "Expected exactly four selected models"
        )

    return selection, evaluation, features, cutoff


def train_model(selection, train, features):

    name = selection["model"]
    task = selection["task"]
    horizon = selection["horizon"]

    target = (
        "TargetReturn"
        if task == "Regression"
        else "TargetDirection"
    )

    X = train[features]
    y = train[target]

    bundle = {
        "model_name": name,
        "task": task,
        "horizon": horizon,
        "features": features,
        "kind": None,
        "estimator": None
    }

    # -----------------------------
    # Simple regression baselines
    # -----------------------------

    if name == "Random Walk" and task == "Regression":

        bundle["kind"] = "constant"

        bundle["value"] = 0.0

        return bundle

    if name == "Historical Mean" and task == "Regression":

        bundle["kind"] = "constant"

        bundle["value"] = float(y.mean())

        return bundle

    if name == "Momentum" and task == "Regression":

        bundle["kind"] = "momentum"

        bundle["feature"] = f"return_{horizon}d"

        return bundle

    # -----------------------------
    # Classification baselines
    # -----------------------------

    if name == "Majority Class" and task == "Classification":

        bundle["kind"] = "constant"

        bundle["value"] = int(y.mean() > 0.5)

        return bundle

    if name == "Momentum Direction" and task == "Classification":

        bundle["kind"] = "momentum_direction"

        bundle["feature"] = f"return_{horizon}d"

        return bundle

    # -----------------------------
    # Linear and Logistic Regression
    # -----------------------------

    if name == "Linear Regression" and task == "Regression":

        model = make_pipeline(
            StandardScaler(),
            LinearRegression()
        )

    elif name == "Logistic Regression" and task == "Classification":

        model = make_pipeline(
            StandardScaler(),

            LogisticRegression(
                max_iter=2000,
                random_state=RANDOM_STATE
            )
        )

    # -----------------------------
    # Random Forest
    # -----------------------------

    elif name.startswith("Random Forest "):

        config_name = name.replace(
            "Random Forest ", "", 1
        )

        regressor, classifier = rf.create_models(
            rf.CONFIGURATIONS[config_name]
        )

        model = (
            regressor
            if task == "Regression"
            else classifier
        )

    # -----------------------------
    # Gradient Boosting
    # -----------------------------

    elif name.startswith("Gradient Boosting "):

        config_name = name.replace(
            "Gradient Boosting ", "", 1
        )

        regressor, classifier = gb.create_models(
            gb.CONFIGURATIONS[config_name]
        )

        model = (
            regressor
            if task == "Regression"
            else classifier
        )

    else:

        raise ValueError(
            f"Unsupported selected model: {name}"
        )

    # Train using development data only

    model.fit(X, y)

    bundle["kind"] = "estimator"

    bundle["estimator"] = model

    return bundle


def predict_bundle(bundle, data):

    features = bundle["features"]

    missing = [
        feature for feature in features
        if feature not in data.columns
    ]

    if missing:

        raise ValueError(
            f"Missing input features: {missing}"
        )

    X = data[features]

    if not np.isfinite(X.to_numpy(dtype=float)).all():

        raise ValueError(
            "Invalid model input values"
        )

    kind = bundle["kind"]

    probability = None

    # Constant prediction

    if kind == "constant":

        predictions = np.full(
            len(X),
            bundle["value"]
        )

    # Historical momentum

    elif kind == "momentum":

        predictions = X[
            bundle["feature"]
        ].to_numpy()

    # Historical momentum direction

    elif kind == "momentum_direction":

        predictions = (
            X[bundle["feature"]] > 0
        ).astype(int).to_numpy()

    # Trained ML estimator

    elif kind == "estimator":

        model = bundle["estimator"]

        predictions = model.predict(X)

        if (
            bundle["task"] == "Classification"
            and hasattr(model, "predict_proba")
        ):

            positive_index = list(
                model.classes_
            ).index(1)

            probability = model.predict_proba(
                X
            )[:, positive_index]

    else:

        raise ValueError(
            f"Unsupported model kind: {kind}"
        )

    predictions = np.asarray(predictions)

    if not np.isfinite(predictions).all():

        raise ValueError(
            "Model generated invalid predictions"
        )

    if bundle["task"] == "Classification":

        if not np.isin(predictions, [0, 1]).all():

            raise ValueError(
                "Invalid classification output"
            )

    if probability is not None:

        if (
            not np.isfinite(probability).all()
            or not np.all(
                (probability >= 0)
                & (probability <= 1)
            )
        ):

            raise ValueError(
                "Invalid probability output"
            )

    return predictions, probability


def verify_saved_model(
    bundle,
    holdout,
    previous_predictions
):

    keys = [
        "Symbol",
        "Exchange",
        "Date",
        "TargetDate"
    ]

    reference = previous_predictions.loc[

        (previous_predictions["Horizon"] == bundle["horizon"])

        & (previous_predictions["Task"] == bundle["task"])

        & (previous_predictions["Model"] == bundle["model_name"]),

        keys + ["Predicted"]
    ]

    generated, _ = predict_bundle(
        bundle,
        holdout
    )

    current = holdout[keys].copy()

    current["Generated"] = generated

    comparison = current.merge(

        reference,

        on=keys,

        how="outer",

        validate="one_to_one",

        indicator=True
    )

    if not comparison["_merge"].eq("both").all():

        raise ValueError(
            "Saved model evaluation samples do not match"
        )

    # Verify prediction parity with the previous evaluation

    if bundle["task"] == "Classification":

        np.testing.assert_array_equal(

            comparison["Generated"],

            comparison["Predicted"]
        )

    else:

        np.testing.assert_allclose(

            comparison["Generated"],

            comparison["Predicted"],

            rtol=1e-7,

            atol=1e-10
        )

    print("Saved model prediction verification passed")


def load_latest_features(features):

    latest = pd.read_csv(

        DATA_DIR / "latest_features.csv",

        parse_dates=["Date"]
    )

    required = [
        "Symbol",
        "Exchange",
        "Date",
        "Close"
    ] + features

    if latest.empty or not set(required).issubset(latest.columns):

        raise ValueError(
            "Latest stock features are unavailable"
        )

    if (
        latest.duplicated(["Symbol", "Exchange"]).any()
        or latest[required].isna().any().any()
        or not latest["Symbol"].isin(SYMBOLS).all()
        or not latest["Exchange"].eq("NSE").all()
        or not np.isfinite(latest[features + ["Close"]]).all().all()
        or latest["Close"].le(0).any()
    ):

        raise ValueError(
            "Invalid latest feature dataset"
        )

    missing = sorted(
        set(SYMBOLS) - set(latest["Symbol"])
    )

    if missing:

        print(
            "WARNING: Latest features unavailable for:",
            ", ".join(missing)
        )

    return latest


def run():

    print("=" * 55)
    print("TradeX Final Model Training")
    print("=" * 55)

    metadata_file = MODEL_DIR / "model_metadata.json"

    if metadata_file.exists():

        raise FileExistsError(
            "A saved model version already exists. "
            "Archive it before creating another version."
        )

    selection, evaluation, features, cutoff = load_selection()

    latest = load_latest_features(features)

    previous_predictions = pd.read_csv(

        REPORT_DIR / "holdout_predictions.csv",

        parse_dates=["Date", "TargetDate"]
    )

    now = datetime.now(timezone.utc)

    version = now.strftime(
        "tradex-v1-%Y%m%dT%H%M%S%fZ"
    )

    metadata = {

        "model_version": version,

        "created_at_utc": now.isoformat(),

        "holdout_start": cutoff.strftime("%Y-%m-%d"),

        "training_protocol": (
            "Development data only"
        ),

        "feature_columns": features,

        "feature_count": len(features),

        "supported_symbols": SYMBOLS,

        "horizons": HORIZONS,

        "target": "Future adjusted close return",

        "direction_labels": {
            "0": "NON-UP",
            "1": "UP"
        },

        "versions": {

            "python": platform.python_version(),

            "scikit_learn": sklearn.__version__,

            "numpy": np.__version__,

            "pandas": pd.__version__,

            "scipy": scipy.__version__,

            "joblib": joblib.__version__
        },

        "input_fingerprints": (
            selection["input_fingerprints"]
        ),

        "models": {}
    }

    prediction_frames = []

    # Stage files before publishing the model package

    with tempfile.TemporaryDirectory(
        dir=MODEL_DIR
    ) as temporary:

        stage = Path(temporary)

        for horizon in HORIZONS:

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

            for task in ["Regression", "Classification"]:

                selected = next(

                    item for item in selection["models"]

                    if item["horizon"] == horizon

                    and item["task"] == task
                )

                print(
                    f"\nTraining {selected['model']} "
                    f"for {horizon}-day {task}"
                )

                bundle = train_model(
                    selected,
                    train,
                    features
                )

                bundle["model_version"] = version

                prefix = (
                    "return"
                    if task == "Regression"
                    else "direction"
                )

                key = f"{prefix}_{horizon}d"

                filename = (
                    f"{prefix}_model_{horizon}d.joblib"
                )

                path = stage / filename

                # Save model and preprocessing pipeline

                joblib.dump(
                    bundle,
                    path,
                    compress=3
                )

                # Reload only our locally generated artifact

                restored = joblib.load(path)

                verify_saved_model(
                    restored,
                    holdout,
                    previous_predictions
                )

                # Retrieve independently evaluated metrics

                result_key = (
                    "regression_results"
                    if task == "Regression"
                    else "classification_results"
                )

                metrics = next(

                    item for item in evaluation[result_key]

                    if item["Horizon"] == horizon

                    and item["Model"] == selected["model"]
                )

                metadata["models"][key] = {

                    "file": filename,

                    "sha256": sha256_file(path),

                    "model_name": selected["model"],

                    "task": task,

                    "horizon": horizon,

                    "kind": restored["kind"],

                    "training_rows": len(train),

                    "training_start": (
                        train["Date"].min().strftime("%Y-%m-%d")
                    ),

                    "training_end": (
                        train["Date"].max().strftime("%Y-%m-%d")
                    ),

                    "latest_training_target": (
                        train["TargetDate"].max().strftime("%Y-%m-%d")
                    ),

                    "selection_metric": selected["selection_metric"],

                    "validation_score": selected["validation_score"],

                    "holdout_metrics": metrics
                }

                # Test inference using latest available features

                values, probability = predict_bundle(
                    restored,
                    latest
                )

                preview = latest[
                    ["Symbol", "Exchange", "Date", "Close"]
                ].copy()

                preview["Horizon"] = horizon

                preview["Task"] = task

                preview["Model"] = selected["model"]

                preview["Predicted"] = values

                preview["ProbabilityUp"] = (
                    probability
                    if probability is not None
                    else np.nan
                )

                preview["ModelVersion"] = version

                prediction_frames.append(preview)

                print(f"Prepared: {filename}")

        # Prepare prediction preview

        previews = pd.concat(
            prediction_frames,
            ignore_index=True
        )

        previews = previews.sort_values(
            ["Symbol", "Horizon", "Task"]
        )

        previews.to_csv(

            stage / "prediction_preview.csv",

            index=False,

            date_format="%Y-%m-%d"
        )

        # Write model metadata

        (stage / "model_metadata.json").write_text(

            json.dumps(
                metadata,
                indent=4,
                allow_nan=False
            ),

            encoding="utf-8"
        )

        # Publish verified model artifacts

        for details in metadata["models"].values():

            filename = details["file"]

            (stage / filename).replace(
                MODEL_DIR / filename
            )

        # Save the local prediction preview

        (stage / "prediction_preview.csv").replace(
            REPORT_DIR / "prediction_preview.csv"
        )

        # Publish metadata last

        (stage / "model_metadata.json").replace(
            metadata_file
        )

    print("\nLATEST AVAILABLE PREDICTION PREVIEW")

    print(

        previews[

            [
                "Symbol",
                "Date",
                "Horizon",
                "Task",
                "Predicted",
                "ProbabilityUp"
            ]

        ].round(6).to_string(index=False)
    )

    print("\n" + "=" * 55)

    print("Final models saved successfully")

    print(f"Model version: {version}")

    print(f"Saved models: {len(metadata['models'])}")

    print(f"Model directory: {MODEL_DIR}")

    print("=" * 55)


if __name__ == "__main__":

    run()
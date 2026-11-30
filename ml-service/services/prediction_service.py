import hashlib
import io
import json
import platform

from pathlib import Path
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import scipy
import sklearn


BASE_DIR = Path(__file__).resolve().parents[1]

MODEL_DIR = BASE_DIR / "models"

FEATURE_FILE = (
    BASE_DIR / "data" / "processed" / "latest_features.csv"
)

METADATA_FILE = MODEL_DIR / "model_metadata.json"


STOCKS = {
    "RELIANCE": "Reliance Industries",
    "TCS": "Tata Consultancy Services",
    "INFY": "Infosys",
    "HDFCBANK": "HDFC Bank",
    "ITC": "ITC Limited"
}

HORIZONS = [1, 5]


class PredictionService:

    def __init__(self):

        self.metadata = None
        self.models = {}
        self.predictions = {}
        self.generated_at = None

    @property
    def ready(self):

        return (
            self.metadata is not None
            and len(self.models) == 4
            and bool(self.predictions)
        )

    def validate_versions(self, metadata):

        current_versions = {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "scipy": scipy.__version__,
            "joblib": joblib.__version__
        }

        for name, version in current_versions.items():

            expected = metadata["versions"][name]

            if version != expected:

                raise RuntimeError(
                    f"{name} version mismatch: "
                    f"expected {expected}, found {version}"
                )

    def load_models(self):

        print("\nLoading TradeX ML models...")

        metadata = json.loads(
            METADATA_FILE.read_text(encoding="utf-8")
        )

        self.validate_versions(metadata)

        features = metadata["feature_columns"]

        if len(features) != 24 or len(set(features)) != 24:

            raise ValueError("Invalid feature configuration")

        if set(metadata["supported_symbols"]) != set(STOCKS):

            raise ValueError("Unsupported stock configuration")

        loaded = {}

        for horizon in HORIZONS:

            for prefix, task in [
                ("return", "Regression"),
                ("direction", "Classification")
            ]:

                key = f"{prefix}_{horizon}d"

                details = metadata["models"][key]

                filename = f"{prefix}_model_{horizon}d.joblib"

                if details["file"] != filename:

                    raise ValueError("Unexpected model filename")

                path = MODEL_DIR / filename

                model_bytes = path.read_bytes()

                checksum = hashlib.sha256(
                    model_bytes
                ).hexdigest()

                if checksum != details["sha256"]:

                    raise ValueError(
                        f"Model checksum mismatch: {filename}"
                    )

                # Load trusted, locally generated models only

                bundle = joblib.load(
                    io.BytesIO(model_bytes)
                )

                if (
                    bundle["features"] != features
                    or bundle["horizon"] != horizon
                    or bundle["task"] != task
                    or bundle["model_name"] != details["model_name"]
                    or bundle["model_version"] != metadata["model_version"]
                ):

                    raise ValueError(
                        f"Invalid model configuration: {filename}"
                    )

                loaded[key] = bundle

                print(f"Loaded: {filename}")

        self.metadata = metadata

        self.models = loaded

    def load_features(self):

        print("\nLoading latest stock features...")

        df = pd.read_csv(
            FEATURE_FILE,
            parse_dates=["Date"]
        )

        features = self.metadata["feature_columns"]

        required = [
            "Symbol",
            "Exchange",
            "Date",
            "Close"
        ] + features

        if df.empty or not set(required).issubset(df.columns):

            raise ValueError("Stock features unavailable")

        if (
            df[required].isna().any().any()
            or df.duplicated(["Symbol", "Exchange"]).any()
            or not df["Symbol"].isin(STOCKS).all()
            or not df["Exchange"].eq("NSE").all()
            or not np.isfinite(df[features + ["Close"]]).all().all()
            or df["Close"].le(0).any()
        ):

            raise ValueError("Invalid stock feature dataset")

        today = (
            pd.Timestamp.now(tz="Asia/Kolkata")
            .normalize()
            .tz_localize(None)
        )

        if (df["Date"] >= today).any():

            raise ValueError(
                "Current or future session found in snapshot"
            )

        return df

    def predict_bundle(self, bundle, data):

        X = data[bundle["features"]]

        kind = bundle["kind"]

        probability = None

        # Constant baseline

        if kind == "constant":

            predicted = np.full(
                len(X),
                bundle["value"]
            )

        # Momentum return prediction

        elif kind == "momentum":

            predicted = X[
                bundle["feature"]
            ].to_numpy()

        # Momentum direction prediction

        elif kind == "momentum_direction":

            predicted = (
                X[bundle["feature"]] > 0
            ).astype(int).to_numpy()

        # Trained machine learning estimator

        elif kind == "estimator":

            model = bundle["estimator"]

            predicted = model.predict(X)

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
                f"Unsupported model type: {kind}"
            )

        predicted = np.asarray(predicted)

        if (
            predicted.shape != (len(X),)
            or not np.isfinite(predicted).all()
        ):

            raise ValueError("Invalid prediction output")

        if bundle["task"] == "Classification":

            if not np.isin(predicted, [0, 1]).all():

                raise ValueError("Invalid direction output")

        if probability is not None:

            if (
                not np.isfinite(probability).all()
                or not np.all(
                    (probability >= 0) & (probability <= 1)
                )
            ):

                raise ValueError("Invalid probability output")

        return predicted, probability

    def initialize(self):

        self.load_models()

        features = self.load_features()

        generated_at = datetime.now(
            timezone.utc
        ).isoformat()

        predictions = {}

        for index in range(len(features)):

            row = features.iloc[[index]]

            symbol = str(row["Symbol"].iloc[0])

            close_price = float(row["Close"].iloc[0])

            as_of_date = row["Date"].iloc[0].strftime(
                "%Y-%m-%d"
            )

            forecasts = []

            for horizon in HORIZONS:

                return_bundle = self.models[
                    f"return_{horizon}d"
                ]

                direction_bundle = self.models[
                    f"direction_{horizon}d"
                ]

                returns, _ = self.predict_bundle(
                    return_bundle,
                    row
                )

                directions, probabilities = (
                    self.predict_bundle(
                        direction_bundle,
                        row
                    )
                )

                predicted_return = float(returns[0])

                direction = (
                    "UP"
                    if int(directions[0]) == 1
                    else "NON-UP"
                )

                implied_price = (
                    close_price * (1 + predicted_return)
                )

                if (
                    not np.isfinite(implied_price)
                    or implied_price <= 0
                ):

                    implied_price = None

                probability_up = (
                    round(float(probabilities[0]) * 100, 2)
                    if probabilities is not None
                    else None
                )

                forecasts.append({

                    "horizon": horizon,

                    "predictedReturnPct": round(
                        predicted_return * 100, 4
                    ),

                    "predictedPrice": (
                        round(implied_price, 2)
                        if implied_price is not None
                        else None
                    ),

                    "direction": direction,

                    "probabilityUpPct": probability_up,

                    "returnModel": return_bundle["model_name"],

                    "directionModel": direction_bundle["model_name"]

                })

            predictions[symbol] = {

                "symbol": symbol,

                "company": STOCKS[symbol],

                "exchange": "NSE",

                "currency": "INR",

                "referencePrice": round(close_price, 2),

                "asOfDate": as_of_date,

                "generatedAt": generated_at,

                "modelVersion": self.metadata["model_version"],

                "dataStatus": "historical_snapshot",

                "forecasts": forecasts
            }

        self.predictions = predictions

        self.generated_at = generated_at

        print("\nTradeX prediction service initialized")

        print(f"Models loaded: {len(self.models)}")

        print(f"Stocks available: {len(self.predictions)}")

    def get_prediction(self, symbol):

        symbol = symbol.strip().upper()

        prediction = self.predictions.get(symbol)

        if prediction is None:

            return None

        today = pd.Timestamp.now(
            tz="Asia/Kolkata"
        ).date()

        reference_date = pd.Timestamp(
            prediction["asOfDate"]
        ).date()

        return {

            **prediction,

            "dataAgeDays": (
                today - reference_date
            ).days
        }

    def get_all_predictions(self):

        return [
            self.get_prediction(symbol)
            for symbol in STOCKS
            if symbol in self.predictions
        ]

    def get_model_information(self):

        models = []

        for key, details in self.metadata["models"].items():

            models.append({

                "key": key,

                "modelName": details["model_name"],

                "task": details["task"],

                "horizon": details["horizon"],

                "trainingRows": details["training_rows"],

                "trainingStart": details["training_start"],

                "trainingEnd": details["training_end"],

                "latestTrainingTarget": (
                    details["latest_training_target"]
                ),

                "selectionMetric": details["selection_metric"],

                "validationScore": details["validation_score"],

                "holdoutMetrics": details["holdout_metrics"]
            })

        return {

            "modelVersion": self.metadata["model_version"],

            "createdAt": self.metadata["created_at_utc"],

            "featureCount": self.metadata["feature_count"],

            "holdoutStart": self.metadata["holdout_start"],

            "supportedSymbols": list(STOCKS),

            "horizons": HORIZONS,

            "models": models
        }

    def unavailable_symbols(self):

        return [
            symbol for symbol in STOCKS
            if symbol not in self.predictions
        ]
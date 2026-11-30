import hashlib
import io
import json
import logging
import platform
from copy import deepcopy
from pathlib import Path
from datetime import datetime, timezone
from threading import RLock

import joblib
import numpy as np
import pandas as pd
import scipy
import sklearn

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"
METADATA_FILE = MODEL_DIR / "model_metadata.json"

FEATURE_FILE = BASE_DIR / "data" / "processed" / "latest_features.csv"
INFERENCE_FEATURE_FILE = (
    BASE_DIR / "data" / "inference" / "processed" / "latest_features.csv"
)

STOCKS = {
    "RELIANCE": "Reliance Industries",
    "TCS": "Tata Consultancy Services",
    "INFY": "Infosys",
    "HDFCBANK": "HDFC Bank",
    "ITC": "ITC Limited",
}
HORIZONS = [1, 5]
logger = logging.getLogger(__name__)


class PredictionService:
    def __init__(self):
        self.metadata = None
        self.models = {}
        # Publish predictions and generation time together.
        self._snapshot = ({}, None)
        self._update_lock = RLock()

    @property
    def predictions(self):
        return deepcopy(self._snapshot[0])

    @property
    def generated_at(self):
        return self._snapshot[1]

    @property
    def ready(self):
        return (
            self.metadata is not None
            and len(self.models) == 4
            and bool(self._snapshot[0])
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

    def load_features(self, path=FEATURE_FILE):
        print(f"\nLoading stock features: {path}")
        data = pd.read_csv(path)
        return self.validate_features(data)

    def validate_features(self, data, require_complete=False):
        df = data.copy()
        features = self.metadata["feature_columns"]
        required = ["Symbol", "Exchange", "Date", "Close"] + features

        if df.empty or not set(required).issubset(df.columns):
            raise ValueError("Stock features unavailable")

        df["Date"] = pd.to_datetime(df["Date"], format="%Y-%m-%d", errors="raise")
        if df["Date"].dt.tz is not None:
            raise ValueError("Trading dates must be timezone-naive")
        if not df["Date"].eq(df["Date"].dt.normalize()).all():
            raise ValueError("Trading dates must not contain times")

        for column in features + ["Close"]:
            df[column] = pd.to_numeric(df[column], errors="raise")

        if (
            df[required].isna().any().any()
            or df.duplicated(["Symbol", "Exchange"]).any()
            or not df["Symbol"].isin(STOCKS).all()
            or not df["Exchange"].eq("NSE").all()
            or not np.isfinite(df[features + ["Close"]]).all().all()
            or df["Close"].le(0).any()
        ):
            raise ValueError("Invalid stock feature dataset")

        today = pd.Timestamp.now(tz="Asia/Kolkata").normalize().tz_localize(None)
        if (df["Date"] >= today).any():
            raise ValueError("Current or future session found in snapshot")

        if require_complete and (
            set(df["Symbol"]) != set(STOCKS) or df["Date"].nunique() != 1
        ):
            raise ValueError("Dynamic snapshot must include all five stocks on the same date")

        return df.sort_values("Symbol").reset_index(drop=True)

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

            probability = np.asarray(probability)

            if (
                probability.shape != (len(X),)
                or
                not np.isfinite(probability).all()
                or not np.all(
                    (probability >= 0) & (probability <= 1)
                )
            ):

                raise ValueError("Invalid probability output")

        return predicted, probability

    def build_predictions(self, features):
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

                if not np.isfinite(predicted_return * 100):
                    raise ValueError("Invalid return percentage")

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

        return predictions, generated_at

    def refresh_predictions(self, features=None):
        """Publish a validated, newer snapshot. Return True if updated."""
        with self._update_lock:
            if self.metadata is None or len(self.models) != 4:
                raise RuntimeError("Models must be loaded before refresh")

            if features is None:
                features = self.load_features(INFERENCE_FEATURE_FILE)
            features = self.validate_features(features, require_complete=True)
            next_date = features["Date"].iloc[0].strftime("%Y-%m-%d")
            previous = self._snapshot[0]

            if previous:
                previous_date = max(p["asOfDate"] for p in previous.values())
                if next_date < previous_date:
                    raise ValueError("New prediction snapshot is older than current snapshot")
                if next_date == previous_date and (
                    set(previous) == set(STOCKS)
                    and all(p["asOfDate"] == next_date for p in previous.values())
                ):
                    print(f"No new market session: {next_date}")
                    return False

            # Do not change published state until every forecast succeeds.
            candidate = self.build_predictions(features)
            self._snapshot = candidate
            print(f"Updated predictions for {len(candidate[0])} stocks: {next_date}")
            return True

    def initialize(self):
        """Load trusted models once; recover from valid local feature files."""
        with self._update_lock:
            if self.metadata is None or len(self.models) != 4:
                self.load_models()

            if not self.ready:
                try:
                    original = self.load_features(FEATURE_FILE)
                    self._snapshot = self.build_predictions(original)
                except Exception:
                    logger.exception("Original feature snapshot unavailable")

            if INFERENCE_FEATURE_FILE.exists():
                try:
                    self.refresh_predictions()
                except Exception:
                    logger.exception("Dynamic snapshot rejected; keeping previous forecasts")

            if not self.ready:
                raise RuntimeError("No valid prediction snapshot available")

            print("\nTradeX prediction service initialized")
            print(f"Models loaded: {len(self.models)}")
            print(f"Stocks available: {len(self._snapshot[0])}")

    @staticmethod
    def with_data_age(prediction):
        today = pd.Timestamp.now(tz="Asia/Kolkata").date()
        reference_date = pd.Timestamp(prediction["asOfDate"]).date()
        return {
            **deepcopy(prediction),
            "dataAgeDays": (today - reference_date).days,
        }

    def get_prediction(self, symbol):
        prediction = self._snapshot[0].get(symbol.strip().upper())
        return self.with_data_age(prediction) if prediction is not None else None

    def get_all_predictions(self):
        # Capture a single snapshot, even if an update occurs concurrently.
        snapshot = self._snapshot[0]
        return [
            self.with_data_age(snapshot[symbol])
            for symbol in STOCKS if symbol in snapshot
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
        snapshot = self._snapshot[0]
        return [symbol for symbol in STOCKS if symbol not in snapshot]

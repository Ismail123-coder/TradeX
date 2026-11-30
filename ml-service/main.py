import logging

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse

from services.prediction_service import (
    PredictionService,
    STOCKS
)


logging.basicConfig(level=logging.INFO)

logger = logging.getLogger("tradex.ml")

prediction_service = PredictionService()


# Load models when the FastAPI server starts

@asynccontextmanager
async def lifespan(app: FastAPI):

    global prediction_service

    service = PredictionService()

    try:

        service.initialize()

        prediction_service = service

        logger.info(
            "TradeX ML service initialized successfully"
        )

    except Exception:

        prediction_service = PredictionService()

        logger.exception(
            "Unable to initialize prediction service"
        )

    yield

    prediction_service = PredictionService()

    logger.info("TradeX ML service stopped")


app = FastAPI(

    title="TradeX ML Service",

    description=(
        "AI-powered stock forecasting service for TradeX"
    ),

    version="1.0.0",

    lifespan=lifespan
)


DISCLAIMER = (
    "Experimental forecasts based on historical data. "
    "Predicted prices are implied reference prices, "
    "not guaranteed executable market prices. "
    "Direction probabilities may be uncalibrated. "
    "For educational and paper trading purposes only."
)


def require_models():

    if not prediction_service.ready:

        raise HTTPException(

            status_code=503,

            detail="ML prediction service is unavailable"
        )


# Root endpoint

@app.get("/")
def root():

    return {

        "success": True,

        "message": "TradeX ML Service is running",

        "service": "TradeX AI/ML"
    }


# Health endpoint

@app.get("/api/health")
def health_check():

    ready = prediction_service.ready

    available = len(
        prediction_service.predictions
    )

    status = (
        "unavailable"
        if not ready
        else "healthy"
        if available == len(STOCKS)
        else "partial"
    )

    return JSONResponse(

        status_code=200 if ready else 503,

        content={

            "success": ready,

            "status": status,

            "service": "TradeX ML Service",

            "version": "1.0.0",

            "modelReady": ready,

            "modelsLoaded": len(
                prediction_service.models
            ),

            "availableStocks": available,

            "unavailableSymbols": (
                prediction_service.unavailable_symbols()
            ),

            "dataStatus": "historical_snapshot",

            "generatedAt": prediction_service.generated_at
        }
    )


# Model information endpoint

@app.get("/api/models")
def get_models():

    require_models()

    return {

        "success": True,

        **prediction_service.get_model_information()
    }


# All stock predictions

@app.get("/api/predictions")
def get_predictions():

    require_models()

    predictions = (
        prediction_service.get_all_predictions()
    )

    return {

        "success": True,

        "source": "TradeX ML",

        "dataStatus": "historical_snapshot",

        "modelVersion": (
            prediction_service.metadata["model_version"]
        ),

        "generatedAt": prediction_service.generated_at,

        "count": len(predictions),

        "predictions": predictions,

        "unavailableSymbols": (
            prediction_service.unavailable_symbols()
        ),

        "disclaimer": DISCLAIMER
    }


# Individual stock prediction

@app.get("/api/predictions/{symbol}")
def get_stock_prediction(symbol: str):

    symbol = symbol.strip().upper()

    if symbol not in STOCKS:

        raise HTTPException(

            status_code=404,

            detail="Unsupported stock symbol"
        )

    require_models()

    prediction = (
        prediction_service.get_prediction(symbol)
    )

    if prediction is None:

        raise HTTPException(

            status_code=503,

            detail="Stock prediction is unavailable"
        )

    return {

        "success": True,

        "source": "TradeX ML",

        "prediction": prediction,

        "disclaimer": DISCLAIMER
    }
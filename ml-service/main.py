import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse

from services.prediction_service import PredictionService, STOCKS
from services.scheduler_service import PredictionScheduler
from services.evaluation_route import router as evaluation_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("tradex.ml")

prediction_service = PredictionService()
scheduler = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global prediction_service, scheduler

    service = PredictionService()
    prediction_service = service

    try:
        await asyncio.to_thread(service.initialize)
        logger.info("TradeX ML service initialized successfully")
    except Exception:
        # Keep the service so the scheduler can retry initialization.
        logger.exception("Unable to initialize prediction service")

    scheduler = PredictionScheduler(service)
    scheduler.start()

    try:
        yield
    finally:
        await asyncio.to_thread(scheduler.stop)
        scheduler = None
        prediction_service = PredictionService()
        logger.info("TradeX ML service stopped")


app = FastAPI(
    title="TradeX ML Service",
    description="AI-powered stock forecasting service for TradeX",
    version="1.0.0",
    lifespan=lifespan,
)
app.include_router(evaluation_router)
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
            detail="ML prediction service is unavailable",
        )


def snapshot_details(predictions):
    symbols = {item["symbol"] for item in predictions}
    dates = [item["asOfDate"] for item in predictions]
    timestamps = [item["generatedAt"] for item in predictions]
    return {
        "generatedAt": max(timestamps, default=None),
        "latestMarketDate": max(dates, default=None),
        "unavailableSymbols": [s for s in STOCKS if s not in symbols],
    }


@app.get("/")
def root():
    return {
        "success": True,
        "message": "TradeX ML Service is running",
        "service": "TradeX AI/ML",
    }


@app.get("/api/health")
def health_check():
    predictions = prediction_service.get_all_predictions()
    details = snapshot_details(predictions)
    models_loaded = len(prediction_service.models)
    ready = bool(predictions) and models_loaded == 4
    available = len(predictions)
    status = (
        "unavailable" if not ready else
        "healthy" if available == len(STOCKS) else "partial"
    )

    return JSONResponse(
        status_code=200 if ready else 503,
        content={
            "success": ready,
            "status": status,
            "service": "TradeX ML Service",
            "version": "1.0.0",
            "modelReady": ready,
            "modelsLoaded": models_loaded,
            "availableStocks": available,
            "dataStatus": "historical_snapshot",
            **details,
            "scheduler": scheduler.status() if scheduler else None,
        },
    )


@app.get("/api/models")
def get_models():
    require_models()
    return {"success": True, **prediction_service.get_model_information()}


@app.get("/api/predictions")
def get_predictions():
    require_models()
    predictions = prediction_service.get_all_predictions()
    return {
        "success": True,
        "source": "TradeX ML",
        "dataStatus": "historical_snapshot",
        "modelVersion": prediction_service.metadata["model_version"],
        "count": len(predictions),
        "predictions": predictions,
        **snapshot_details(predictions),
        "disclaimer": DISCLAIMER,
    }


@app.get("/api/predictions/{symbol}")
def get_stock_prediction(symbol: str):
    symbol = symbol.strip().upper()
    if symbol not in STOCKS:
        raise HTTPException(status_code=404, detail="Unsupported stock symbol")

    require_models()
    prediction = prediction_service.get_prediction(symbol)
    if prediction is None:
        raise HTTPException(status_code=503, detail="Stock prediction is unavailable")

    return {
        "success": True,
        "source": "TradeX ML",
        "prediction": prediction,
        "disclaimer": DISCLAIMER,
    }

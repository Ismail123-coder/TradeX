from fastapi import FastAPI

app = FastAPI(
    title="TradeX ML Service",
    description="AI-powered stock forecasting service for TradeX",
    version="1.0.0"
)

@app.get("/")
def root():
    return {
        "success": True,
        "message": "TradeX ML Service is running",
        "service": "TradeX AI/ML"
    }

@app.get("/api/health")
def health_check():
    return {
        "success": True,
        "status": "healthy",
        "service": "TradeX ML Service",
        "version": "1.0.0",
        "modelReady": False
    }
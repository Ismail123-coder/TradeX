from fastapi import APIRouter, HTTPException

from .trading_calendar_service import (
    TradingCalendarError,
    resolve_forecast_target,
)


router = APIRouter(
    prefix="/internal",
    tags=["Forecast Evaluation"],
)


@router.get("/forecast-target/{symbol}")
def get_forecast_target(
    symbol: str,
    as_of_date: str,
    horizon: int,
):

    try:

        return resolve_forecast_target(
            symbol=symbol,
            as_of_date=as_of_date,
            horizon=horizon,
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error

    except TradingCalendarError as error:

        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error
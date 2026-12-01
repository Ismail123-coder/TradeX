import math

from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

import pandas as pd
import yfinance as yf

from .data_service import STOCKS


# Historical data configuration

IST = timezone(
    timedelta(hours=5, minutes=30)
)

DATA_SOURCE = "Yahoo Finance"

MAX_RANGE_DAYS = 366

REQUEST_TIMEOUT = 30

REQUIRED_COLUMNS = [
    "Close",
    "Adj Close",
    "Dividends",
    "Stock Splits",
]


# Custom historical data exception

class HistoricalDataError(Exception):
    pass


# Retrieve current Indian market date

def get_current_market_date():
    return datetime.now(IST).date()


# Validate stock symbol

def validate_symbol(symbol):

    if not isinstance(symbol, str):
        raise ValueError(
            "Stock symbol must be a string."
        )

    normalized_symbol = symbol.strip().upper()

    if normalized_symbol not in STOCKS:
        raise ValueError(
            "Unsupported stock symbol."
        )

    return normalized_symbol


# Validate YYYY-MM-DD dates

def validate_date(value, field_name):

    if not isinstance(value, str):
        raise ValueError(
            f"{field_name} must use YYYY-MM-DD format."
        )

    try:
        parsed_date = date.fromisoformat(value)

    except ValueError as error:
        raise ValueError(
            f"Invalid {field_name}."
        ) from error

    if parsed_date.isoformat() != value:
        raise ValueError(
            f"{field_name} must use YYYY-MM-DD format."
        )

    return parsed_date


# Validate requested historical date range

def validate_date_range(start_date, end_date):

    start = validate_date(
        start_date,
        "start_date",
    )

    end = validate_date(
        end_date,
        "end_date",
    )

    today = get_current_market_date()

    if start > end:
        raise ValueError(
            "Start date cannot be later than end date."
        )

    # Reject incomplete current-day market data

    if end >= today:
        raise ValueError(
            "End date must be before the current market date."
        )

    requested_days = (end - start).days + 1

    if requested_days > MAX_RANGE_DAYS:
        raise ValueError(
            f"Date range cannot exceed {MAX_RANGE_DAYS} days."
        )

    return start, end


# Validate numeric historical values

def validate_number(
    value,
    field_name,
    market_date,
    positive=False,
):

    try:
        number = float(value)

    except (TypeError, ValueError, OverflowError) as error:
        raise HistoricalDataError(
            f"Invalid {field_name} on {market_date}."
        ) from error

    if not math.isfinite(number):
        raise HistoricalDataError(
            f"Missing or invalid {field_name} "
            f"on {market_date}."
        )

    if positive and number <= 0:
        raise HistoricalDataError(
            f"{field_name} must be positive "
            f"on {market_date}."
        )

    if not positive and number < 0:
        raise HistoricalDataError(
            f"{field_name} cannot be negative "
            f"on {market_date}."
        )

    return number


# Normalize and validate provider data

def prepare_historical_records(
    historical_data,
    start_date,
    end_date,
):

    if (
        not isinstance(historical_data, pd.DataFrame)
        or historical_data.empty
    ):
        raise HistoricalDataError(
            "No historical market data returned."
        )

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in historical_data.columns
    ]

    if missing_columns:
        raise HistoricalDataError(
            "Required historical columns are missing: "
            + ", ".join(missing_columns)
        )

    if not isinstance(
        historical_data.index,
        pd.DatetimeIndex,
    ):
        raise HistoricalDataError(
            "Invalid historical date index."
        )

    data = historical_data.copy()

    if data.index.hasnans:
        raise HistoricalDataError(
            "Historical data contains invalid dates."
        )

    # Convert provider timestamps to Indian market time.
    # Naive daily timestamps are treated as session labels.

    if data.index.tz is not None:

        data.index = data.index.tz_convert(
            "Asia/Kolkata"
        )

    data = data.sort_index()

    records = []

    observed_dates = set()

    for timestamp, row in data.iterrows():

        session_date = timestamp.date()

        market_date = session_date.isoformat()

        # Reject dates outside the requested range

        if not start_date <= session_date <= end_date:

            raise HistoricalDataError(
                f"Unexpected market date: {market_date}."
            )

        # Prevent duplicate session records

        if market_date in observed_dates:

            raise HistoricalDataError(
                f"Duplicate market date: {market_date}."
            )

        observed_dates.add(market_date)

        # Closing price

        close = validate_number(
            row["Close"],
            "Close",
            market_date,
            positive=True,
        )

        # Adjusted closing price

        adjusted_close = validate_number(
            row["Adj Close"],
            "Adjusted close",
            market_date,
            positive=True,
        )

        # Dividend information

        dividends = validate_number(
            row["Dividends"],
            "Dividends",
            market_date,
        )

        # Stock split information

        stock_splits = validate_number(
            row["Stock Splits"],
            "Stock splits",
            market_date,
        )

        records.append({
            "date": market_date,
            "close": close,
            "adjustedClose": adjusted_close,
            "dividends": dividends,
            "stockSplits": stock_splits,
        })

    if not records:
        raise HistoricalDataError(
            "No valid historical records found."
        )

    return records


# Retrieve historical stock prices

def fetch_historical_prices(
    symbol,
    start_date,
    end_date,
):

    normalized_symbol = validate_symbol(symbol)

    start, end = validate_date_range(
        start_date,
        end_date,
    )

    # Map TradeX symbol to Yahoo Finance NSE ticker

    ticker_symbol = f"{normalized_symbol}.NS"

    # Yahoo Finance uses an exclusive end date.
    # Add one day to include the requested end date.

    provider_end_date = end + timedelta(days=1)

    try:

        ticker = yf.Ticker(ticker_symbol)

        historical_data = ticker.history(
            start=start.isoformat(),
            end=provider_end_date.isoformat(),
            interval="1d",
            auto_adjust=False,
            back_adjust=False,
            actions=True,
            prepost=False,
            repair=False,
            keepna=True,
            rounding=False,
            timeout=REQUEST_TIMEOUT,
        )

    except Exception as error:

        raise HistoricalDataError(
            f"Unable to retrieve historical prices "
            f"for {normalized_symbol}."
        ) from error

    # Validate retrieved market data

    records = prepare_historical_records(
        historical_data,
        start,
        end,
    )

    # Record retrieval timestamp

    retrieved_at = datetime.now(
        timezone.utc
    ).isoformat()

    # Return structured historical response

    return {
        "success": True,
        "source": DATA_SOURCE,
        "symbol": normalized_symbol,
        "providerSymbol": ticker_symbol,
        "exchange": "NSE",
        "currency": "INR",
        "interval": "1d",
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "firstAvailableDate": records[0]["date"],
        "lastAvailableDate": records[-1]["date"],
        "dataRetrievedAt": retrieved_at,
        "count": len(records),
        "records": records,
    }
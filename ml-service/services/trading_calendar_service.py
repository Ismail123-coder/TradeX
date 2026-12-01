from datetime import (
    date,
    datetime,
    time,
    timedelta,
    timezone,
)

from .historical_price_service import (
    HistoricalDataError,
    fetch_historical_prices,
    get_current_market_date,
    validate_date,
    validate_symbol,
)


# Trading calendar configuration

IST = timezone(
    timedelta(hours=5, minutes=30)
)

CALENDAR_SOURCE = "NSE Capital Market"

CALENDAR_VERSION = "NSE-2026-NOV-DEC-v1"

CALENDAR_START = date(2026, 11, 1)

CALENDAR_END = date(2026, 12, 31)

SUPPORTED_HORIZONS = (1, 5)

REGULAR_MARKET_OPEN = time(9, 15)


# NSE trading holidays
# Covered period: November - December 2026

MARKET_HOLIDAYS = {
    date(2026, 11, 10): "Diwali-Balipratipada",
    date(2026, 11, 24): "Guru Nanak Jayanti",
    date(2026, 12, 25): "Christmas",
}


# Special live trading sessions

SPECIAL_SESSIONS = {
    date(2026, 11, 8): {
        "name": "Muhurat Trading",
        "openTime": time(14, 20),
    },
}


# Custom trading calendar exception

class TradingCalendarError(Exception):
    pass


# Validate calendar coverage

def validate_calendar_coverage(session_date):

    if not (
        CALENDAR_START
        <= session_date
        <= CALENDAR_END
    ):
        raise TradingCalendarError(
            f"Trading calendar unavailable for "
            f"{session_date.isoformat()}."
        )


# Check whether a date is an NSE trading day

def is_trading_day(session_date):

    validate_calendar_coverage(session_date)

    # Special live sessions take priority
    # over normal weekend rules

    if session_date in SPECIAL_SESSIONS:
        return True

    # Saturday and Sunday

    if session_date.weekday() >= 5:
        return False

    # Exchange holidays

    if session_date in MARKET_HOLIDAYS:
        return False

    return True


# Retrieve scheduled market opening timestamp

def get_market_open_at(session_date):

    if not is_trading_day(session_date):

        raise TradingCalendarError(
            "Market opening time is unavailable "
            "for a non-trading day."
        )

    special_session = SPECIAL_SESSIONS.get(
        session_date
    )

    if special_session:

        opening_time = special_session["openTime"]

    else:

        opening_time = REGULAR_MARKET_OPEN

    opening_datetime = datetime.combine(
        session_date,
        opening_time,
        tzinfo=IST,
    )

    # Convert to UTC for MongoDB compatibility

    return opening_datetime.astimezone(
        timezone.utc
    )


# Identify forecast target trading sessions

def get_target_sessions(as_of_date, horizon):

    reference_date = validate_date(
        as_of_date,
        "as_of_date",
    )

    if (
        type(horizon) is not int
        or horizon not in SUPPORTED_HORIZONS
    ):

        raise ValueError(
            "Forecast horizon must be 1 or 5."
        )

    validate_calendar_coverage(reference_date)

    if not is_trading_day(reference_date):

        raise TradingCalendarError(
            "Reference date is not an NSE trading day."
        )

    sessions = []

    current_date = reference_date

    # Count trading sessions instead of calendar days

    while len(sessions) < horizon:

        current_date += timedelta(days=1)

        if is_trading_day(current_date):

            sessions.append(current_date)

    first_session = sessions[0]

    target_session = sessions[-1]

    first_session_open = get_market_open_at(
        first_session
    )

    return {
        "calendarSource": CALENDAR_SOURCE,
        "calendarVersion": CALENDAR_VERSION,

        "asOfDate": reference_date.isoformat(),

        "horizon": horizon,

        "firstSessionDate": (
            first_session.isoformat()
        ),

        "firstSessionOpenAt": (
            first_session_open.isoformat()
        ),

        "targetDate": target_session.isoformat(),

        "tradingDates": [
            session.isoformat()
            for session in sessions
        ],
    }


# Verify target sessions against historical market data

def resolve_forecast_target(
    symbol,
    as_of_date,
    horizon,
):

    normalized_symbol = validate_symbol(symbol)

    # Identify the expected target sessions

    target = get_target_sessions(
        as_of_date,
        horizon,
    )

    target_date = date.fromisoformat(
        target["targetDate"]
    )

    today = get_current_market_date()

    result = {
        "success": True,
        "symbol": normalized_symbol,
        **target,
    }

    # Wait until the target session date has passed
    # to avoid incomplete current-day data

    if target_date >= today:

        return {
            **result,
            "status": "PENDING_TARGET",
            "message": (
                "Target trading session data "
                "is not ready for evaluation."
            ),
        }

    # Retrieve historical prices from one snapshot

    try:

        historical = fetch_historical_prices(
            normalized_symbol,
            as_of_date,
            target["targetDate"],
        )

    except HistoricalDataError:

        return {
            **result,
            "status": "DATA_UNAVAILABLE",
            "message": (
                "Historical market data is "
                "temporarily unavailable or invalid."
            ),
        }

    records_by_date = {
        record["date"]: record
        for record in historical["records"]
    }

    # Reference date and all expected trading sessions
    # must be available in the historical dataset

    expected_dates = {
        as_of_date,
        *target["tradingDates"],
    }

    observed_dates = set(
        records_by_date.keys()
    )

    missing_dates = sorted(
        expected_dates - observed_dates
    )

    unexpected_dates = sorted(
        observed_dates - expected_dates
    )

    # Unexpected trading dates may indicate
    # outdated calendar configuration

    if unexpected_dates:

        return {
            **result,
            "status": "CALENDAR_MISMATCH",
            "missingDates": missing_dates,
            "unexpectedDates": unexpected_dates,
            "message": (
                "Historical data does not match "
                "the configured trading calendar."
            ),
        }

    # Never skip a missing expected trading session

    if missing_dates:

        return {
            **result,
            "status": "MISSING_DATA",
            "missingDates": missing_dates,
            "message": (
                "Required trading session prices "
                "are missing."
            ),
        }

    reference_record = records_by_date[
        as_of_date
    ]

    target_record = records_by_date[
        target["targetDate"]
    ]

    # Historical data is ready for outcome evaluation

    return {
        **result,

        "status": "READY",

        "source": historical["source"],

        "dataRetrievedAt": (
            historical["dataRetrievedAt"]
        ),

        "referenceClose": (
            reference_record["close"]
        ),

        "referenceAdjustedClose": (
            reference_record["adjustedClose"]
        ),

        "actualClose": (
            target_record["close"]
        ),

        "targetAdjustedClose": (
            target_record["adjustedClose"]
        ),

        "records": historical["records"],
    }
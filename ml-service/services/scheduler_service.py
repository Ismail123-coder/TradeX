import logging
from datetime import datetime, time, timedelta, timezone
from threading import Event, Lock, Thread

from services.data_service import collect_market_data, save_market_data
from services.feature_service import build_latest_features, save_latest_features

logger = logging.getLogger("tradex.ml.scheduler")
IST = timezone(timedelta(hours=5, minutes=30))
UPDATE_TIME = time(0, 30)
RETRY_DELAY = timedelta(minutes=30)
MAX_ATTEMPTS = 3


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def scheduled_time(day):
    return datetime.combine(day, UPDATE_TIME, tzinfo=IST)


class PredictionScheduler:
    def __init__(self, service):
        self.service = service
        self._stop_event = Event()
        self._lock = Lock()
        self._thread = None
        self._pending = None
        self._state = {
            "running": False,
            "refreshing": False,
            "lastAttemptAt": None,
            "lastSuccessfulCheckAt": None,
            "lastOutcome": None,
            "lastError": None,
            "nextAttemptAt": None,
            "attemptsToday": 0,
        }

    def _set_state(self, **changes):
        with self._lock:
            self._state.update(changes)

    def status(self):
        with self._lock:
            return dict(self._state)

    def start(self):
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = Thread(
            target=self._run,
            name="tradex-prediction-scheduler",
            daemon=True,
        )
        self._thread.start()

    def stop(self):
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join()

    def _persist_pending(self):
        raw, latest = self._pending
        save_latest_features(latest)
        save_market_data(raw)
        self._pending = None

    def refresh_once(self):
        # If a previous publish succeeded but disk saving failed,
        # retry saving the exact same inputs before fetching again.
        if self._pending is not None:
            self._persist_pending()
            return "updated"

        raw, _ = collect_market_data()
        latest = build_latest_features(raw)

        if self.service.metadata is None or len(self.service.models) != 4:
            self.service.load_models()

        updated = self.service.refresh_predictions(latest)

        if not updated:
            return "unchanged"

        self._pending = (raw, latest)
        self._persist_pending()
        return "updated"

    def _run(self):
        self._set_state(running=True)
        day = None
        attempts = 0
        next_attempt = None

        try:
            while not self._stop_event.is_set():
                now = datetime.now(IST)

                if day != now.date():
                    day = now.date()
                    attempts = 0
                    next_attempt = scheduled_time(day)
                    self._set_state(attemptsToday=0)

                self._set_state(nextAttemptAt=next_attempt.isoformat())

                if now < next_attempt:
                    # Recheck the clock regularly, including after sleep/resume.
                    delay = min(60, (next_attempt - now).total_seconds())
                    self._stop_event.wait(delay)
                    continue

                attempts += 1
                self._set_state(
                    refreshing=True,
                    attemptsToday=attempts,
                    lastAttemptAt=utc_now(),
                    nextAttemptAt=None,
                )

                try:
                    outcome = self.refresh_once()
                    self._set_state(
                        lastOutcome=outcome,
                        lastSuccessfulCheckAt=utc_now(),
                        lastError=None,
                    )
                    logger.info("Prediction refresh: %s", outcome)
                except Exception:
                    outcome = "failed"
                    self._set_state(
                        lastOutcome=outcome,
                        lastError="Prediction refresh failed; see server logs.",
                    )
                    logger.exception("Prediction refresh failed")
                finally:
                    self._set_state(refreshing=False)

                now = datetime.now(IST)
                if outcome == "updated" or attempts >= MAX_ATTEMPTS:
                    next_attempt = scheduled_time(day + timedelta(days=1))
                else:
                    # Unchanged could mean a holiday OR a delayed provider.
                    next_attempt = min(
                        now + RETRY_DELAY,
                        scheduled_time(day + timedelta(days=1)),
                    )
        finally:
            self._set_state(
                running=False,
                refreshing=False,
                nextAttemptAt=None,
            )

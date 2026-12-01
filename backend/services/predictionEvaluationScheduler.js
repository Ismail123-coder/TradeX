const {
  evaluatePendingPredictions,
} = require("./predictionEvaluationService");

// Scheduler configuration

const STARTUP_DELAY = 30 * 1000;

const EVALUATION_INTERVAL = 30 * 60 * 1000;

const BATCH_INTERVAL = 5 * 60 * 1000;

const BATCH_SIZE = 10;

// Scheduler state

let running = false;

let inProgress = false;

let timer = null;

let cursor = null;

// Schedule the next evaluation

const scheduleNextEvaluation = (delay) => {
  if (!running) return;

  if (timer !== null) {
    clearTimeout(timer);
  }

  timer = setTimeout(() => {
    timer = null;

    void runEvaluation();
  }, delay);

  const nextRun = new Date(
    Date.now() + delay
  );

  console.log(
    "Next forecast evaluation:",
    nextRun.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
};

// Execute forecast evaluation

const runEvaluation = async () => {
  if (!running || inProgress) {
    return;
  }

  inProgress = true;

  let nextDelay = EVALUATION_INTERVAL;

  try {
    console.log(
      "Checking pending forecast outcomes..."
    );

    // Process one batch of pending forecasts

    const result =
      await evaluatePendingPredictions({
        limit: BATCH_SIZE,
        afterId: cursor,
      });

    // Display evaluation summary

    console.log(
      "Forecast evaluation completed:",
      {
        checked: result.checked,

        evaluated: result.evaluated,

        pending: result.pending,

        skipped: result.skipped,

        failed: result.failed,
      }
    );

    // Continue remaining batches

    if (result.nextCursor !== null) {
      cursor = result.nextCursor;

      nextDelay = BATCH_INTERVAL;

      console.log(
        "More pending forecasts may be available."
      );

    } else {
      // End of current evaluation cycle

      cursor = null;

      nextDelay = EVALUATION_INTERVAL;

      console.log(
        "Forecast evaluation cycle completed."
      );
    }

  } catch (error) {
    // Preserve cursor for retry

    console.error(
      "Automatic forecast evaluation failed."
    );

    console.log(
      "Evaluation will retry in 30 minutes."
    );

    nextDelay = EVALUATION_INTERVAL;

  } finally {
    inProgress = false;

    // Prevent overlapping evaluation operations

    if (running) {
      scheduleNextEvaluation(nextDelay);
    }
  }
};

// Start automatic evaluation scheduler

const startPredictionEvaluation = () => {
  if (running) return;

  running = true;

  console.log(
    "Automatic forecast evaluation started."
  );

  console.log(
    "Evaluation interval: 30 minutes"
  );

  console.log(
    "Evaluation batch size: 10 forecasts"
  );

  // Allow other startup operations to begin

  if (!inProgress) {
    scheduleNextEvaluation(STARTUP_DELAY);
  }
};

// Stop automatic evaluation scheduler

const stopPredictionEvaluation = () => {
  running = false;

  if (timer !== null) {
    clearTimeout(timer);

    timer = null;
  }

  console.log(
    "Automatic forecast evaluation stopped."
  );
};

module.exports = {
  startPredictionEvaluation,
  stopPredictionEvaluation,
};
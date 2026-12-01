const {
  syncPredictions,
} = require("./predictionStorageService");

const {
  MLServiceError,
} = require("./predictionService");

// Synchronization configuration

const SYNC_INTERVAL = 5 * 60 * 1000;

let running = false;

let inProgress = false;

let timer = null;

// Synchronize latest ML predictions

const runPredictionSync = async () => {
  if (!running || inProgress) {
    return;
  }

  inProgress = true;

  timer = null;

  try {
    console.log(
      "Checking for updated ML predictions..."
    );

    const result = await syncPredictions();

    console.log(
      `Prediction sync: ${result.insertedCount} new, ` +
      `${result.existingCount} existing records.`
    );

  } catch (error) {

    // Do not stop the Express backend
    // if the prediction service is unavailable

    const message =
      error instanceof MLServiceError
        ? error.message
        : "Prediction storage or validation failed.";

    console.error(
      "Prediction synchronization failed:",
      message
    );

    console.log(
      "Prediction synchronization will retry in 5 minutes."
    );

  } finally {

    inProgress = false;

    // Schedule the next synchronization only
    // after the current operation completes

    if (running) {

      timer = setTimeout(
        runPredictionSync,
        SYNC_INTERVAL
      );

    }
  }
};

// Start automatic synchronization

const startPredictionSync = () => {
  if (running) {
    return;
  }

  running = true;

  console.log(
    "Automatic prediction synchronization started."
  );

  console.log(
    "Synchronization interval: 5 minutes"
  );

  // Perform the first synchronization immediately

  if (!inProgress) {
    void runPredictionSync();
  }
};

// Stop automatic synchronization

const stopPredictionSync = () => {
  running = false;

  if (timer !== null) {

    clearTimeout(timer);

    timer = null;

  }

  console.log(
    "Automatic prediction synchronization stopped."
  );
};

module.exports = {
  startPredictionSync,
  stopPredictionSync,
};
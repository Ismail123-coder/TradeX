const REQUEST_TIMEOUT = 10000;

class MLServiceError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = "MLServiceError";
        this.statusCode = statusCode;
    }
}

const getServiceUrl = () => {
    const value = process.env.ML_SERVICE_URL;

    if (!value) {
        throw new MLServiceError(
            "ML service is not configured.",
            503
        );
    }

    let url;

    try {
        url = new URL(value);
    } catch {
        throw new MLServiceError(
            "Invalid ML service configuration.",
            503
        );
    }

    if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
    ) {
        throw new MLServiceError(
            "Invalid ML service configuration.",
            503
        );
    }

    return url.toString().replace(/\/+$/, "");
};

const requestMLService = async (path, validateResponse) => {
    const baseUrl = getServiceUrl();

    const signal = AbortSignal.timeout(REQUEST_TIMEOUT);

    try {
        const response = await fetch(`${baseUrl}${path}`, {
            method: "GET",
            headers: {
                Accept: "application/json",
            },
            signal,
            redirect: "error",
        });

        // Handle errors returned by FastAPI

        if (response.status === 404) {
            throw new MLServiceError(
                "Stock prediction not found.",
                404
            );
        }

        if (response.status === 503) {
            throw new MLServiceError(
                "ML prediction service is currently unavailable.",
                503
            );
        }

        if (!response.ok) {
            throw new MLServiceError(
                "ML service returned an unexpected response.",
                502
            );
        }

        let data;

        try {
            data = await response.json();
        } catch (error) {
            if (signal.aborted) {
                throw error;
            }

            throw new MLServiceError(
                "ML service returned invalid data.",
                502
            );
        }

        // Validate the response structure

        if (
            !data ||
            data.success !== true ||
            !validateResponse(data)
        ) {
            throw new MLServiceError(
                "Invalid prediction service response.",
                502
            );
        }

        return data;
    } catch (error) {
        if (error instanceof MLServiceError) {
            throw error;
        }

        if (
            signal.aborted ||
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        ) {
            throw new MLServiceError(
                "ML service request timed out.",
                504
            );
        }

        console.error(
            "ML service connection error:",
            error.message
        );

        throw new MLServiceError(
            "Unable to connect to the ML prediction service.",
            503
        );
    }
};

const getMLHealth = async () => {
    return requestMLService(
        "/api/health",
        (data) => data.modelReady === true
    );
};

const getModelInformation = async () => {
    return requestMLService(
        "/api/models",
        (data) =>
            typeof data.modelVersion === "string" &&
            Array.isArray(data.models)
    );
};

const getAllPredictions = async () => {
    return requestMLService(
        "/api/predictions",
        (data) =>
            Array.isArray(data.predictions) &&
            Array.isArray(data.unavailableSymbols) &&
            typeof data.modelVersion === "string"
    );
};

const getStockPrediction = async (symbol) => {
    const normalizedSymbol = symbol.trim().toUpperCase();

    if (!/^[A-Z0-9][A-Z0-9&.-]{0,24}$/.test(normalizedSymbol)) {
        throw new MLServiceError(
            "Invalid stock symbol.",
            400
        );
    }

    return requestMLService(
        `/api/predictions/${encodeURIComponent(normalizedSymbol)}`,
        (data) =>
            data.prediction?.symbol === normalizedSymbol &&
            Array.isArray(data.prediction.forecasts)
    );
};

module.exports = {
    MLServiceError,
    getMLHealth,
    getModelInformation,
    getAllPredictions,
    getStockPrediction,
};
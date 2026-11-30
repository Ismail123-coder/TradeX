const {
    MLServiceError,
    getMLHealth,
    getModelInformation,
    getAllPredictions,
    getStockPrediction,
} = require("../services/predictionService");

const handlePredictionError = (res, error) => {
    if (error instanceof MLServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }

    console.error("Prediction controller error:", error.message);

    return res.status(500).json({
        success: false,
        message: "Unable to process prediction request.",
    });
};

// Check Python ML service health

const GetMLHealth = async (req, res) => {
    try {
        const data = await getMLHealth();

        return res.status(200).json(data);
    } catch (error) {
        return handlePredictionError(res, error);
    }
};

// Retrieve trained model information

const GetModelInformation = async (req, res) => {
    try {
        const data = await getModelInformation();

        return res.status(200).json(data);
    } catch (error) {
        return handlePredictionError(res, error);
    }
};

// Retrieve predictions for all supported stocks

const GetAllPredictions = async (req, res) => {
    try {
        const data = await getAllPredictions();

        return res.status(200).json(data);
    } catch (error) {
        return handlePredictionError(res, error);
    }
};

// Retrieve individual stock prediction

const GetStockPrediction = async (req, res) => {
    try {
        const { symbol } = req.params;

        const data = await getStockPrediction(symbol);

        return res.status(200).json(data);
    } catch (error) {
        return handlePredictionError(res, error);
    }
};

module.exports = {
    GetMLHealth,
    GetModelInformation,
    GetAllPredictions,
    GetStockPrediction,
};
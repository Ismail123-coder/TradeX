import {
    useState,
    useEffect,
    useCallback
} from "react";

import { useNavigate } from "react-router-dom";

import api from "../services/api";

function usePredictions({ includeModels = false } = {}) {

    const navigate = useNavigate();

    const [data, setData] = useState(null);

    const [modelData, setModelData] = useState(null);

    const [loading, setLoading] = useState(true);

    const [modelsLoading, setModelsLoading] =
        useState(includeModels);

    const [error, setError] = useState("");

    const [modelsError, setModelsError] = useState("");

    const [refreshKey, setRefreshKey] = useState(0);

    const refresh = useCallback(() => {
        setRefreshKey((previous) => previous + 1);
    }, []);

    useEffect(() => {

        let active = true;

        const controller = new AbortController();

        setLoading(true);
        setError("");
        setData(null);

        setModelsLoading(includeModels);
        setModelsError("");
        setModelData(null);

        const handleSessionExpiry = (error) => {

            if (error.response?.status === 401) {

                navigate("/login", {
                    replace: true,
                    state: {
                        message:
                            "Your session has expired. Please log in."
                    }
                });

                return true;
            }

            return false;
        };

        // Fetch stock predictions

        const fetchPredictions = async () => {

            try {

                const { data: response } = await api.get(
                    "/api/predictions",
                    {
                        signal: controller.signal,
                        timeout: 15000
                    }
                );

                if (!active) return;

                if (
                    response.success !== true ||
                    !Array.isArray(response.predictions)
                ) {
                    throw new Error(
                        "Invalid prediction response."
                    );
                }

                setData(response);

            } catch (error) {

                if (!active) return;

                if (handleSessionExpiry(error)) return;

                setError(
                    error.response?.data?.message ||
                    "Unable to retrieve stock predictions."
                );

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        };

        // Fetch model performance information

        const fetchModels = async () => {

            try {

                const { data: response } = await api.get(
                    "/api/predictions/models",
                    {
                        signal: controller.signal,
                        timeout: 15000
                    }
                );

                if (!active) return;

                if (
                    response.success !== true ||
                    !Array.isArray(response.models)
                ) {
                    throw new Error(
                        "Invalid model information."
                    );
                }

                setModelData(response);

            } catch (error) {

                if (!active) return;

                if (handleSessionExpiry(error)) return;

                setModelsError(
                    error.response?.data?.message ||
                    "Unable to retrieve model performance."
                );

            } finally {

                if (active) {
                    setModelsLoading(false);
                }
            }
        };

        fetchPredictions();

        if (includeModels) {
            fetchModels();
        }

        return () => {

            active = false;

            controller.abort();
        };

    }, [navigate, refreshKey, includeModels]);

    return {

        predictions: data?.predictions || [],

        unavailableSymbols:
            data?.unavailableSymbols || [],

        modelVersion:
            data?.modelVersion || null,

        generatedAt:
            data?.generatedAt || null,

        dataStatus:
            data?.dataStatus || null,

        disclaimer:
            data?.disclaimer || "",

        models:
            modelData?.models || [],

        modelInformation: modelData,

        loading,

        modelsLoading,

        error,

        modelsError,

        refresh
    };
}

export default usePredictions;
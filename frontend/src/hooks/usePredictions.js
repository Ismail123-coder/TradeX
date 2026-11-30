import {
  useState,
  useEffect,
  useCallback,
} from "react";

import { useNavigate } from "react-router-dom";

import api from "../services/api";

const REFRESH_INTERVAL = 5 * 60 * 1000;

const REQUEST_TIMEOUT = 15000;

const initialState = {
  data: null,
  pending: true,
  error: "",
  fetchedAt: null,
};

function usePredictions({ includeModels = false } = {}) {
  const navigate = useNavigate();

  const [predictionState, setPredictionState] =
    useState(initialState);

  const [modelState, setModelState] = useState({
    ...initialState,
    pending: includeModels,
  });

  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let sessionExpired = false;
    let timerId = null;

    const controller = new AbortController();

    // Handle expired authentication session

    const handleSessionExpiry = (error) => {
      if (error.response?.status !== 401) {
        return false;
      }

      if (!sessionExpired) {
        sessionExpired = true;

        navigate("/login", {
          replace: true,
          state: {
            message:
              "Your session has expired. Please log in.",
          },
        });
      }

      return true;
    };

    // Reusable API request handler

    const fetchResource = async ({
      endpoint,
      setState,
      validate,
      errorMessage,
    }) => {
      if (!active || sessionExpired) return;

      setState((previous) => ({
        ...previous,
        pending: true,
      }));

      try {
        const { data: response } = await api.get(
          endpoint,
          {
            signal: controller.signal,
            timeout: REQUEST_TIMEOUT,
          }
        );

        if (!active || sessionExpired) return;

        if (
          response?.success !== true ||
          !validate(response)
        ) {
          throw new Error("Invalid API response.");
        }

        setState({
          data: response,
          pending: false,
          error: "",
          fetchedAt: new Date().toISOString(),
        });

      } catch (error) {
        if (!active) return;

        if (handleSessionExpiry(error)) return;

        // Preserve previous successful API data

        setState((previous) => ({
          ...previous,
          pending: false,
          error:
            error.response?.data?.message ||
            errorMessage,
        }));
      }
    };

    // Fetch predictions

    const fetchPredictions = () =>
      fetchResource({
        endpoint: "/api/predictions",

        setState: setPredictionState,

        validate: (response) =>
          Array.isArray(response.predictions) &&
          Array.isArray(response.unavailableSymbols),

        errorMessage:
          "Unable to retrieve stock predictions.",
      });

    // Fetch model performance

    const fetchModels = () =>
      fetchResource({
        endpoint: "/api/predictions/models",

        setState: setModelState,

        validate: (response) =>
          Array.isArray(response.models),

        errorMessage:
          "Unable to retrieve model performance.",
      });

    // Automatic polling

    const fetchAll = async () => {
      if (!active || sessionExpired) return;

      const requests = [fetchPredictions()];

      if (includeModels) {
        requests.push(fetchModels());
      }

      await Promise.all(requests);

      // Schedule only after current requests finish

      if (active && !sessionExpired) {
        timerId = setTimeout(
          fetchAll,
          REFRESH_INTERVAL
        );
      }
    };

    fetchAll();

    // Clean up when component unmounts

    return () => {
      active = false;

      controller.abort();

      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };

  }, [navigate, refreshKey, includeModels]);

  const data = predictionState.data;

  const modelData = includeModels
    ? modelState.data
    : null;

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

    // Initial loading

    loading:
      !data && predictionState.pending,

    modelsLoading:
      includeModels &&
      !modelData &&
      modelState.pending,

    // Background refresh

    refreshing:
      Boolean(data) &&
      predictionState.pending,

    modelsRefreshing:
      includeModels &&
      Boolean(modelData) &&
      modelState.pending,

    // Initial request errors

    error:
      !data ? predictionState.error : "",

    modelsError:
      includeModels && !modelData
        ? modelState.error
        : "",

    // Errors while previous data is available

    refreshError:
      data ? predictionState.error : "",

    modelsRefreshError:
      modelData ? modelState.error : "",

    // Successful API retrieval timestamps

    lastFetchedAt:
      predictionState.fetchedAt,

    modelsLastFetchedAt:
      includeModels
        ? modelState.fetchedAt
        : null,

    refresh,
  };
}

export default usePredictions;
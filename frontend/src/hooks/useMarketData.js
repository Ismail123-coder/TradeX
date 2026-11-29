import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

const REFRESH_INTERVAL = 60 * 1000;

export const formatMarketTime = (value) => {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return (
    date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
};

export const formatMarketState = (state) => {
  const states = {
    REGULAR: "Market open",
    CLOSED: "Market closed",
    PRE: "Pre-market",
    PREPRE: "Pre-market",
    POST: "Post-market",
    POSTPOST: "Post-market",
  };

  return states[state] || "Market status unknown";
};

function useMarketData() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let timer;

    const controller = new AbortController();

    const fetchMarketData = async () => {
      try {
        const { data: response } = await api.get(
          "/api/market/quotes",
          {
            signal: controller.signal,
            timeout: 20000,
          }
        );

        if (!active) return;

        if (
          !response.success ||
          !Array.isArray(response.stocks) ||
          !Array.isArray(response.indices)
        ) {
          throw new Error("Invalid market data response");
        }

        setData(response);
        setError("");

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          navigate("/login", {
            replace: true,
            state: {
              message: "Your session has expired. Please log in.",
            },
          });

          return;
        }

        setError(
          error.response?.data?.message ||
          "Unable to retrieve market data."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }

      if (active) {
        timer = setTimeout(
          fetchMarketData,
          REFRESH_INTERVAL
        );
      }
    };

    fetchMarketData();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };

  }, [navigate]);

  return {
    stocks: data?.stocks || [],
    indices: data?.indices || [],
    source: data?.source || "Yahoo Finance",
    fetchedAt: data?.fetchedAt || null,
    loading,
    error,
  };
}

export default useMarketData;
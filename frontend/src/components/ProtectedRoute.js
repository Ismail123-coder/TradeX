import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import api from "../services/api";

function ProtectedRoute() {
  const location = useLocation();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [retry, setRetry] = useState(0);

  const [watchlistBusy, setWatchlistBusy] =
    useState(false);

  const [watchlistError, setWatchlistError] =
    useState("");

  const pendingUpdate = useRef(null);
  const mounted = useRef(false);

  const checkKey = `${location.key}:${retry}`;

  // Track component lifecycle

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  // Verify session and load user's watchlist

  useEffect(() => {
    let active = true;

    const controller = new AbortController();

    const checkAuthentication = async () => {
      try {
        // Wait for any existing watchlist update

        if (pendingUpdate.current) {
          await pendingUpdate.current;
        }

        if (!active) return;

        // Verify authenticated user

        const { data: authData } = await api.get(
          "/api/auth/me",
          {
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (!active) return;

        if (!authData.success || !authData.user) {
          throw new Error("Unable to verify account");
        }

        // Load user's saved stocks

        const { data: watchlistData } =
          await api.get("/api/watchlist", {
            signal: controller.signal,
            timeout: 15000,
          });

        if (!active) return;

        if (
          !watchlistData.success ||
          !Array.isArray(watchlistData.symbols)
        ) {
          throw new Error("Unable to load watchlist");
        }

        setSession({
          key: checkKey,
          status: "authenticated",
          user: authData.user,
          symbols: watchlistData.symbols,
        });

        setWatchlistError("");

      } catch (error) {
        if (!active) return;

        if (error.response?.status === 401) {
          setSession({
            key: checkKey,
            status: "unauthorized",
          });

        } else {
          setSession({
            key: checkKey,
            status: "error",

            message:
              error.response?.data?.message ||
              "Unable to connect to TradeX. Please try again.",
          });
        }
      }
    };

    checkAuthentication();

    return () => {
      active = false;
      controller.abort();
    };

  }, [checkKey]);

  // Add or remove a stock

  const toggleWatchlist = (symbol) => {
    if (
      pendingUpdate.current ||
      session?.status !== "authenticated" ||
      session.key !== checkKey
    ) {
      return;
    }

    setWatchlistError("");
    setWatchlistBusy(true);

    const userId = session.user.id;

    const saved = !session.symbols.includes(symbol);

    const updateWatchlist = async () => {
      try {
        const { data } = await api.put(
          `/api/watchlist/${encodeURIComponent(symbol)}`,
          {
            saved,
          },
          {
            timeout: 15000,
          }
        );

        if (!mounted.current) return;

        if (
          !data.success ||
          !Array.isArray(data.symbols)
        ) {
          throw new Error("Invalid watchlist response");
        }

        // Update state using the server response

        setSession((previous) => {
          if (previous?.user?.id !== userId) {
            return previous;
          }

          return {
            ...previous,
            symbols: data.symbols,
          };
        });

      } catch (error) {
        if (!mounted.current) return;

        if (error.response?.status === 401) {
          navigate("/login", {
            replace: true,

            state: {
              message:
                "Your session has expired. Please log in.",
            },
          });

          return;
        }

        setWatchlistError(
          error.response?.data?.message ||
            "Unable to confirm watchlist update. Refresh the page and try again."
        );

      } finally {
        pendingUpdate.current = null;

        if (mounted.current) {
          setWatchlistBusy(false);
        }
      }
    };

    pendingUpdate.current = updateWatchlist();
  };

  // Loading state

  if (!session || session.key !== checkKey) {
    return (
      <div className="min-vh-100 d-flex flex-column justify-content-center align-items-center">

        <div
          className="spinner-border text-success"
          role="status"
        >
          <span className="visually-hidden">
            Loading...
          </span>
        </div>

        <p className="text-muted mt-3">
          Loading your TradeX account...
        </p>

      </div>
    );
  }

  // Unauthorized user

  if (session.status === "unauthorized") {
    return <Navigate to="/login" replace />;
  }

  // Connection error

  if (session.status === "error") {
    return (
      <div className="min-vh-100 d-flex flex-column justify-content-center align-items-center">

        <i
          className="fa-solid fa-circle-exclamation text-danger fs-2 mb-3"
          aria-hidden="true"
        />

        <h4>Connection unavailable</h4>

        <p className="text-muted">
          {session.message}
        </p>

        <button
          type="button"
          className="btn btn-success"
          onClick={() =>
            setRetry((previous) => previous + 1)
          }
        >
          Try again
        </button>

      </div>
    );
  }

  // Share authenticated account and watchlist

  return (
    <Outlet
      context={{
        user: session.user,

        watchlist: session.symbols,

        toggleWatchlist,

        watchlistBusy,

        watchlistError,
      }}
    />
  );
}

export default ProtectedRoute;
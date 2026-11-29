import React, { useEffect, useState } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import api from "../services/api";

function ProtectedRoute() {
  const location = useLocation();

  return <SessionCheck key={location.key} />;
}

function SessionCheck() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    const checkAuthentication = async () => {
      setLoading(true);
      setError("");
      setUnauthorized(false);

      try {
        const { data } = await api.get("/api/auth/me");

        if (!active) return;

        if (data.success && data.user) {
          setUser(data.user);
        } else {
          setError("Unable to verify your account.");
        }
      } catch (error) {
        if (!active) return;

        setUser(null);

        if (error.response?.status === 401) {
          setUnauthorized(true);
        } else {
          setError(
            "Unable to connect to TradeX. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    checkAuthentication();

    return () => {
      active = false;
    };
  }, [retry]);

  if (loading) {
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
          Verifying your session...
        </p>
      </div>
    );
  }

  if (unauthorized) {
    return <Navigate to="/login" replace />;
  }

  if (error) {
    return (
      <div className="min-vh-100 d-flex flex-column justify-content-center align-items-center">
        <i className="fa-solid fa-circle-exclamation text-danger fs-2 mb-3" />

        <h4>Connection unavailable</h4>

        <p className="text-muted">{error}</p>

        <button
          type="button"
          className="btn btn-success"
          onClick={() => setRetry((prev) => prev + 1)}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet context={{ user }} />;
}

export default ProtectedRoute;
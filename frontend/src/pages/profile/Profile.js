import React, { useState } from "react";
import {
  Link,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../services/api";

function Profile() {
  const { user } = useOutletContext();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const profileData = [
    {
      label: "Full name",
      value: user.username,
    },
    {
      label: "Email address",
      value: user.email,
    },
    {
      label: "Account type",
      value: "Paper trading",
    },
    {
      label: "Account status",
      value: "Active",
    },
  ];

  const securityData = [
    {
      label: "Email verification",
      value: user.isEmailVerified
        ? "Verified"
        : "Not verified",
      icon: "fa-envelope",
    },
    {
      label: "Email OTP",
      value: "Enabled",
      icon: "fa-shield-halved",
    },
  ];

  const handleLogout = async () => {
    setError("");
    setLoading(true);

    try {
      await api.post("/api/auth/logout");

      navigate("/login", {
        replace: true,
        state: {
          message: "Logged out successfully.",
        },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to log out. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <h2 className="dashboard-heading">
        Profile & security
      </h2>

      <p className="dashboard-subtitle">
        Manage your TradeX account.
      </p>

      {/* Profile Overview */}
      <section className="portfolio-card mb-4">
        <div className="d-flex align-items-center gap-3">
          <i
            className="fa-regular fa-circle-user fa-4x text-secondary"
            aria-hidden="true"
          />

          <div>
            <h3 className="mb-1">
              {user.username}
            </h3>

            <p className="portfolio-description">
              Paper trading account
            </p>
          </div>
        </div>
      </section>

      <div className="row g-3 mb-4">

        {/* Personal Information */}
        <div className="col-lg-6">
          <section className="dashboard-card">
            <h3 className="dashboard-card-heading">
              Personal information
            </h3>

            {profileData.map(({ label, value }) => (
              <div
                className="border-bottom py-3"
                key={label}
              >
                <p className="dashboard-card-subtitle mb-1">
                  {label}
                </p>

                <strong className="small">
                  {value}
                </strong>
              </div>
            ))}
          </section>
        </div>

        {/* Account Security */}
        <div className="col-lg-6">
          <section className="dashboard-card">
            <h3 className="dashboard-card-heading">
              Account security
            </h3>

            {securityData.map(({ label, value, icon }) => (
              <div
                className="d-flex align-items-center gap-3 border-bottom py-3"
                key={label}
              >
                <i
                  className={`fa-solid ${icon} text-secondary`}
                  aria-hidden="true"
                />

                <div>
                  <strong className="small">
                    {label}
                  </strong>

                  <p
                    className={`dashboard-card-subtitle mb-0 ${
                      value === "Verified" ||
                      value === "Enabled"
                        ? "text-success"
                        : ""
                    }`}
                  >
                    {value}
                  </p>
                </div>
              </div>
            ))}

            <div className="mt-3">
              <p className="small fw-semibold">
                <i
                  className="fa-solid fa-lock me-2"
                  aria-hidden="true"
                />
                Password
              </p>

              <Link
                to="/forgot-password"
                className="btn btn-dark w-100"
              >
                Reset password
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Account Session */}
      <section className="portfolio-card">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 className="dashboard-card-heading">
              Account session
            </h3>

            <p className="dashboard-card-subtitle mb-0">
              Securely end your current session.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={handleLogout}
            disabled={loading}
          >
            <i
              className="fa-solid fa-right-from-bracket me-2"
              aria-hidden="true"
            />

            {loading ? "Logging out..." : "Log out"}
          </button>
        </div>

        {error && (
          <div
            className="alert alert-danger mt-3 mb-0"
            role="alert"
          >
            {error}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}

export default Profile;
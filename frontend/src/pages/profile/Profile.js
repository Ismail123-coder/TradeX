import React from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";

const profileData = [
  { label: "Full name", value: "Demo User" },
  { label: "Email address", value: "demo@example.com" },
  { label: "Account type", value: "Paper trading" },
  { label: "Account status", value: "Demo account" },
];

const securityData = [
  {
    label: "Email verification",
    value: "Not connected",
    icon: "fa-envelope",
  },
  {
    label: "Email OTP",
    value: "Backend integration pending",
    icon: "fa-shield-halved",
  },
];

function Profile() {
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
            <h3 className="mb-1">Demo User</h3>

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

                <strong className="small">{value}</strong>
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
                  <strong className="small">{label}</strong>

                  <p className="dashboard-card-subtitle mb-0">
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
              Return to the login page.
            </p>
          </div>

          <Link
            to="/login"
            className="btn btn-outline-danger"
          >
            <i
              className="fa-solid fa-right-from-bracket me-2"
              aria-hidden="true"
            />
            Log out
          </Link>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default Profile;
import React from "react";

const metrics = [
  {
    title: "DIRECTIONAL ACCURACY",
    value: "—",
    description: "Correct price direction predictions",
  },
  {
    title: "MAE",
    value: "—",
    description: "Mean Absolute Error",
  },
  {
    title: "RMSE",
    value: "—",
    description: "Root Mean Squared Error",
  },
  {
    title: "MODEL VERSION",
    value: "Unavailable",
    description: "ML service not connected",
  },
];

function ModelPerformance() {
  return (
    <section className="mb-4">
      <h3 className="dashboard-card-heading">
        Model performance
      </h3>

      <p className="dashboard-card-subtitle">
        Evaluation results are not available yet.
      </p>

      <div className="row g-3">
        {metrics.map(({ title, value, description }) => (
          <div className="col-xl-3 col-md-6" key={title}>
            <div className="portfolio-card">
              <p className="portfolio-label">{title}</p>

              <h3>{value}</h3>

              <p className="portfolio-description">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default ModelPerformance;
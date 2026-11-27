import React from "react";

function Benefits() {
  return (
    <section className="tradex-benefits" id="how-it-works">
      <div className="container-fluid">

        <h2 className="benefits-heading">
          A clearer market workspace
        </h2>

        <div className="row g-3">

          {/* Discover Card */}
          <div className="col-lg-4 col-md-6">
            <div className="benefit-card">

              <span className="benefit-number">01</span>

              <h3>Discover</h3>

              <p>
                Search NSE/BSE stocks and monitor
                market indices.
              </p>

            </div>
          </div>

          {/* Analyze Card */}
          <div className="col-lg-4 col-md-6" id="ai-insights">
            <div className="benefit-card">

              <span className="benefit-number">02</span>

              <h3>Analyze</h3>

              <p>
                Explore charts, watchlists and
                AI-assisted estimates.
              </p>

            </div>
          </div>

          {/* Track Card */}
          <div className="col-lg-4 col-md-6">
            <div className="benefit-card">

              <span className="benefit-number">03</span>

              <h3>Track</h3>

              <p>
                Review holdings, simulated orders
                and portfolio P&L.
              </p>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

export default Benefits;
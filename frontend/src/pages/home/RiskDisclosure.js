import React from "react";

function RiskDisclosure() {
  return (
    <section
      className="tradex-risk-disclosure"
      id="risk-disclosure"
    >
      <div className="container-fluid">

        <h2 className="risk-heading">
          <i className="fa-solid fa-circle-info me-2"></i>
          Important information
        </h2>

        <p className="risk-description">
          AI forecasts are estimates, not guaranteed
          returns or personalized investment advice.
          TradeX is a paper-trading platform that uses
          virtual funds. No real-money trades are executed.
        </p>

      </div>
    </section>
  );
}

export default RiskDisclosure;
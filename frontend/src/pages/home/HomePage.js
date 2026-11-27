import React from "react";
import Navbar from "../../components/Navbar";

function HomePage() {
  return (
    <>
      <Navbar />

      <div className="container text-center mt-5">
        <h1>Welcome to TradeX</h1>

        <p>
          AI-powered stock market paper-trading platform
        </p>
      </div>
    </>
  );
}

export default HomePage;
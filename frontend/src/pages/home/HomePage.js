import React from "react";
import Navbar from "../../components/Navbar";
import Hero from "./Hero";
import Benefits from "./Benefits";
import RiskDisclosure from "./RiskDisclosure";

function HomePage() {
  return (
    <>
      <Navbar />
      <Hero />
      <Benefits />
      <RiskDisclosure />
    </>
  );
}

export default HomePage;
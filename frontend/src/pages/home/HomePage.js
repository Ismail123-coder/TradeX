import React from "react";
import Navbar from "../../components/Navbar";
import Hero from "./Hero";
import Benefits from "./Benefits";
import RiskDisclosure from "./RiskDisclosure";
import Footer from "../../components/Footer";

function HomePage() {
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <Benefits />
        <RiskDisclosure />
      </main>

      <Footer />
    </>
  );
}

export default HomePage;
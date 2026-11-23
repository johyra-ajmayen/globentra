import NavBar from "../components/NavBar";
import Footer from "../components/Footer";
import Reveal from "../components/Reveal";
import Banner from "../components/home/Banner";
import TrustIntro from "../components/home/TrustIntro";
import Opportunities from "../components/home/Opportunities";
import Destinations from "../components/home/Destinations";
import HowItWorks from "../components/home/HowItWorks";
import AiGuidance from "../components/home/AiGuidance";
import FinalCta from "../components/home/FinalCta";

// The landing page: sections from top to bottom.
// Backgrounds alternate (page / surface) so each section reads as its own band.
const Homepage = () => {
  return (
    <>
      <NavBar />
      <Banner />
      <Reveal>
        <TrustIntro />
      </Reveal>
      <Reveal>
        <Opportunities />
      </Reveal>
      <Destinations />
      <HowItWorks />
      <AiGuidance />
      <FinalCta />
      <Footer />
    </>
  );
};

export default Homepage;
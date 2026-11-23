import NavBar from "../components/NavBar";
import Banner from "../components/Banner";
import TrustIntro from "../components/TrustIntro";
import Opportunities from "../components/Opportunities";
import Destinations from "../components/Destinations";
import AiGuidance from "../components/AiGuidance";
import Footer from "../components/Footer";
import Reveal from "../components/Reveal";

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
      <AiGuidance />
      <Footer />
    </>
  );
};

export default Homepage;
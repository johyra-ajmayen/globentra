import NavBar from "../components/NavBar";
import Footer from "../components/Footer";
import SkipLink from "../components/SkipLink";
import Reveal from "../components/Reveal";
import Banner from "../components/home/Banner";
import GlobalOrbit from "../components/home/GlobalOrbit";
import TrustIntro from "../components/home/TrustIntro";
import Opportunities from "../components/home/Opportunities";
import Destinations from "../components/home/Destinations";
import HowItWorks from "../components/home/HowItWorks";
import AiGuidance from "../components/home/AiGuidance";
import DocumentAssistance from "../components/home/DocumentAssistance";
import Services from "../components/home/Services";
import FinalCta from "../components/home/FinalCta";
import { useHomepage } from "../context/HomepageContext";

// The landing page: sections from top to bottom.
// Backgrounds alternate (page / surface) so each section reads as its own band.
// Content for the hero, announcement, featured items and "How it works" comes from
// the published homepage CMS; each section falls back to its own defaults when the
// CMS is not configured or unreachable.
const Homepage = () => {
  const { content } = useHomepage();
  const announcement = content?.announcementVisible && content?.announcementText ? content.announcementText : "";

  return (
    <>
      <SkipLink />
      {announcement && (
        <div role="region" aria-label="Announcement" className="bg-brand px-4 py-2 text-center text-sm text-white">
          {announcement}
        </div>
      )}
      <NavBar />
      {/* The page content, as one landmark screen readers can jump to */}
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Banner />
        {/* All six services, equal, straight after the promise */}
        <Services />
        <GlobalOrbit />
        <Reveal>
          <TrustIntro />
        </Reveal>
        <Reveal>
          <Opportunities />
        </Reveal>
        <Destinations />
        <HowItWorks />
        <AiGuidance />
        <DocumentAssistance />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
};

export default Homepage;
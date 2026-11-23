import { Suspense } from "react";
import { Outlet } from "react-router";
import NavBar from "../components/NavBar";
import Footer from "../components/Footer";
import BrandLoader from "../components/BrandLoader";

export default function PublicLayout() {
  return (
    // flex + min-h-screen + flex-1 keeps the footer at the bottom, even on short pages
    <div className="flex min-h-screen flex-col">
      <NavBar />
      <main className="flex-1">
        {/* While a page inside the layout downloads, only THIS area shows the loader */}
        <Suspense fallback={<BrandLoader fullscreen />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
import { Link } from "react-router";
import NavBar from "../components/NavBar";

export default function ComingSoon() {
  return (
    <>
      <NavBar />
      <main className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-3xl font-semibold text-ink">This page is on its way</h1>
        <p className="mt-3 text-ink-muted">
          We are still building this part of GLOBENTRA. Please check back soon.
        </p>
        <Link to="/" className="mt-6 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          Back to home
        </Link>
      </main>
    </>
  );
}
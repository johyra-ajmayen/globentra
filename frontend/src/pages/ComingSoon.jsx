import { Link } from "react-router";
import NavBar from "../components/NavBar";
import { useLanguage } from "../context/LanguageContext";

// Shown for any address that does not exist (the tab title says "Page not found").
export default function ComingSoon() {
  const { t } = useLanguage();
  return (
    <>
      <NavBar />
      <main className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-3xl font-semibold text-ink">{t("notFound.title")}</h1>
        <p className="mt-3 text-ink-muted">
          {t("notFound.text")}
        </p>
        <Link to="/" className="mt-6 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          {t("notFound.home")}
        </Link>
        <Link to="/opportunities" className="ml-3 mt-6 inline-block rounded-full border border-brand-text px-6 py-2.5 text-sm font-medium text-brand-text hover:bg-brand-soft">
          {t("nav.explore")}
        </Link>
      </main>
    </>
  );
}
// The first thing keyboard and screen-reader users reach on every page: it jumps past the
// navigation to the page content. It stays hidden until it receives keyboard focus (Tab).
import { useLanguage } from "../context/LanguageContext";

export default function SkipLink() {
  const { t } = useLanguage();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
    >
      {t("a11y.skip")}
    </a>
  );
}

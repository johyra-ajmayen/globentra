import { Link } from "react-router";
import Logo from "./Logo";
import { useLanguage } from "../context/LanguageContext";

// Footer link groups as data. "title" and "label" are translation keys (i18n/en.js, bn.js).
const groups = [
  {
    title: "footer.explore",
    links: [
      { label: "footer.scholarships", to: "/opportunities?type=scholarship" },
      { label: "footer.universities", to: "/opportunities?type=university" },
      { label: "footer.destinations", to: "/opportunities?type=destination" },
    ],
  },
  {
    title: "footer.tools",
    links: [
      { label: "nav.ai", to: "/assistant" },
      { label: "nav.templates", to: "/document-templates" },
      { label: "footer.faqs", to: "/guidance" },
      { label: "footer.tracker", to: "/applications" },
    ],
  },
  {
    title: "footer.account",
    links: [
      { label: "nav.signIn", to: "/login" },
      { label: "footer.createAccount", to: "/register" },
      { label: "footer.pricing", to: "/pricing" },
    ],
  },
];

const Footer = () => {
  const { t } = useLanguage();
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-10">

        <div className="grid gap-8 md:grid-cols-4">
          {/* Brand column */}
          <div>
            <Link to="/" className="font-display text-2xl font-semibold text-brand-text">
              <Logo />
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-6 text-ink-muted">
              {t("footer.tagline")}
            </p>
          </div>

          {/* Link columns */}
          {groups.map((group) => (
            <div key={group.title}>
              {/* h2: the footer's sections sit directly under the page title in the outline */}
              <h2 className="font-sans text-sm font-semibold text-ink">{t(group.title)}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="text-ink-muted transition hover:text-brand-text">
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-5 text-xs text-ink-muted md:flex-row md:items-center md:justify-between">
          <p>{t("footer.rights", { year: new Date().getFullYear() })}</p>
          <p>{t("footer.confirm")}</p>
          <Link to="/photo-credits" className="transition hover:text-brand-text">{t("footer.photoCredits")}</Link>
        </div>

      </div>
    </footer>
  );
};

export default Footer;
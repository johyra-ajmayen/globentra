import { Link } from "react-router";
import { LEGAL, POLICY_UPDATED } from "../content/legal";
import { useSiteInfo } from "../lib/siteInfo";
import { useLanguage } from "../context/LanguageContext";

// Privacy Policy, Terms of Service and Refund Policy (Module 31). The text lives in
// content/legal.js; the business's details come from Admin -> Site & contact info.
// page: "privacy" | "terms" | "refund"

const PAGES = [
  { id: "privacy", to: "/privacy" },
  { id: "terms", to: "/terms" },
  { id: "refund", to: "/refund-policy" },
];

export default function LegalPage({ page }) {
  const { t, lang, date } = useLanguage();
  const { info, loading, complete } = useSiteInfo();
  const content = LEGAL[page][lang] || LEGAL[page].en;

  // Fills in the business's details; a detail that is not set yet points to the Contact page.
  const fill = (text) => text
    .replaceAll("{operator}", info?.operatorName || "GLOBENTRA")
    .replaceAll("{email}", info?.email || t("legal.viaContact"))
    .replaceAll("{phone}", info?.phone || t("legal.viaContact"))
    .replaceAll("{address}", info?.address || t("legal.addressSoon"));

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("legal.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{content.title}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t("legal.updated", { date: date(POLICY_UPDATED) })}</p>

      {!loading && !complete && (
        <p className="mt-5 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted">{t("legal.detailsSoon")}</p>
      )}

      <p className="mt-6 text-base leading-7 text-ink">{fill(content.intro)}</p>

      <div className="mt-8 space-y-8">
        {content.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-sans text-lg font-semibold text-ink">{section.heading}</h2>
            {(section.paragraphs || []).map((text) => (
              <p key={text} className="mt-2 leading-7 text-ink">{fill(text)}</p>
            ))}
            {section.list && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-7 text-ink marker:text-brand-text">
                {section.list.map((item) => <li key={item}>{fill(item)}</li>)}
              </ul>
            )}
          </section>
        ))}
      </div>

      <nav aria-label={t("legal.more")} className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
        {PAGES.filter((p) => p.id !== page).map((p) => (
          <Link key={p.id} to={p.to} className="font-medium text-brand-text hover:underline">{LEGAL[p.id][lang]?.title || LEGAL[p.id].en.title}</Link>
        ))}
        <Link to="/contact" className="font-medium text-brand-text hover:underline">{t("nav.contact")}</Link>
      </nav>
    </div>
  );
}

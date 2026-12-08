import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Check, FileSearch, FileText, PenLine, ShieldCheck, Zap } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";
import DemoPaymentsBanner from "../components/DemoPaymentsBanner";
import PaymentMethods from "../components/PaymentMethods";

// Public "Pricing" page (in the top bar): what each Document Studio service costs and includes.
// Prices come from the admin's price list (Admin -> Pricing); a service without a price is free.
// The server always calculates the real amount when a request is submitted.

const SERVICES = [
  { id: "check", icon: FileSearch },
  { id: "correction", icon: PenLine },
  { id: "make", icon: FileText },
];

export default function PricingPage() {
  const { t } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, prices: {}, testMode: false, checkout: "simulated", error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/pricing")
      .then((data) => {
        if (ignore) return;
        setResult({
          key: reloadKey,
          prices: Object.fromEntries((data.prices || []).map((p) => [p.serviceType, p])),
          testMode: data.testMode,
          checkout: data.checkout || "simulated",
          error: "",
        });
      })
      .catch((err) => { if (!ignore) setResult((r) => ({ ...r, key: reloadKey, error: err.message })); });
    return () => { ignore = true; };
  }, [reloadKey]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("pricing.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("pricing.heading")}</h1>
        <p className="mt-3 leading-7 text-ink-muted">{t("pricing.intro")}</p>
      </div>
      {!loading && !result.error && <DemoPaymentsBanner checkout={result.checkout} className="mx-auto mt-6 max-w-2xl" />}


      {result.error && !loading && (
        <div role="alert" className="mx-auto mt-8 flex max-w-xl items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {loading ? (
        <div className="mt-10 grid gap-5 md:grid-cols-3" aria-busy="true">
          {SERVICES.map((s) => <div key={s.id} className="h-96 animate-pulse rounded-2xl bg-line" />)}
        </div>
      ) : !result.error && (
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {SERVICES.map(({ id, icon: Icon }) => {
            const price = result.prices[id];
            const featured = id === "correction";
            return (
              <li key={id} className={`flex flex-col rounded-2xl border bg-surface p-6 ${featured ? "border-brand shadow-lg shadow-brand/10" : "border-line"}`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-semibold text-ink">{t(`service.${id}`)}</h2>
                </div>
                {featured && <p className="mt-3 w-fit rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-text">{t("pricing.popular")}</p>}

                <p className="mt-4">
                  <span className="text-3xl font-semibold tabular-nums text-ink">{price ? formatMoney(price.amount, price.currency) : t("pricing.free")}</span>
                  {price && <span className="ml-1 text-sm text-ink-muted">{t("pricing.perRequest")}</span>}
                </p>
                {price?.urgentSurcharge > 0 && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <Zap size={13} aria-hidden="true" /> {t("pricing.urgent", { amount: formatMoney(price.urgentSurcharge, price.currency) })}
                  </p>
                )}

                <p className="mt-4 text-sm leading-6 text-ink-muted">{price?.description || t(`form.desc.${id}`)}</p>
                <ul className="mt-4 flex-1 space-y-2">
                  {[1, 2, 3].map((i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-ink">
                      <Check size={16} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                      {t(`pricing.${id}.${i}`)}
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/document-studio?service=${id}`}
                  className={`mt-6 rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition ${
                    featured ? "bg-brand text-white hover:bg-brand-hover" : "border border-brand-text text-brand-text hover:bg-brand-soft"
                  }`}
                >
                  {t("pricing.request")}
                  <span className="sr-only">: {t(`service.${id}`)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={17} className="text-brand-text" aria-hidden="true" /> {t("pricing.payTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">{t(result.checkout === "sslcommerz" ? "pricing.payGateway" : "pricing.paySimple")}</p>
          {result.checkout === "sslcommerz" && <PaymentMethods className="mt-3" />}
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {t("pricing.refundNote")} <Link to="/refund-policy" className="font-semibold text-brand-text hover:underline">{t("footer.refund")}</Link>
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><FileText size={17} className="text-brand-text" aria-hidden="true" /> {t("pricing.templatesTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {t("pricing.templatesText")}{" "}
            <Link to="/document-templates" className="font-semibold text-brand-text hover:underline">{t("pricing.templatesLink")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

import { useLanguage } from "../context/LanguageContext";

// The ways to pay through SSLCommerz, as simple text badges (the brands' own logo images are
// trademarks, so we write their names instead). Shown on Pricing and Checkout when real
// payments are on. SSLCommerz's own page shows exactly which methods are available.
const METHODS = ["bKash", "Nagad", "Rocket", "Upay", "Visa", "Mastercard", "American Express"];

export default function PaymentMethods({ className = "" }) {
  const { t } = useLanguage();
  return (
    <div className={className}>
      <p className="text-xs font-semibold text-ink">{t("pay.methodsTitle")}</p>
      <ul aria-label={t("pay.methodsTitle")} className="mt-2 flex flex-wrap gap-1.5">
        {[...METHODS, t("pay.methodBank")].map((name) => (
          <li key={name} className="rounded-md border border-line bg-page px-2 py-0.5 text-xs font-medium text-ink">
            {name}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-5 text-ink-muted">{t("pay.methodsNote")}</p>
    </div>
  );
}

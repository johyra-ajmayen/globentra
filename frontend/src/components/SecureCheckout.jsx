import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Building2, CreditCard, Loader2, LockKeyhole, Smartphone } from "lucide-react";
import { formatMoney } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";

const REDIRECT_MS = 900; // a short "taking you to the payment page" step, like a payment gateway

// On the checkout page (PAYMENT_PROVIDER=sandbox): the ways to pay and the "Pay" button, which
// opens GLOBENTRA's payment page (pages/PaymentGatewayPage, /pay/:orderId).
export default function SecureCheckout({ order }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [redirecting, setRedirecting] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const amount = formatMoney(order.amount, order.currency);

  function go() {
    setRedirecting(true);
    timer.current = setTimeout(() => navigate(`/pay/${order._id}`), REDIRECT_MS);
  }

  return (
    <div className="mt-6 rounded-2xl border border-line bg-page p-5">
      <p className="text-sm font-semibold text-ink">{t("pay.methodsTitle")}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <li className="inline-flex items-center gap-1.5"><Smartphone size={15} aria-hidden="true" /> {t("pay.method.mobile")}</li>
        <li className="inline-flex items-center gap-1.5"><CreditCard size={15} aria-hidden="true" /> {t("pay.method.card")}</li>
        <li className="inline-flex items-center gap-1.5"><Building2 size={15} aria-hidden="true" /> {t("pay.method.bank")}</li>
      </ul>
      <button type="button" onClick={go} disabled={redirecting}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-80">
        {redirecting ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <LockKeyhole size={16} aria-hidden="true" />}
        {redirecting ? t("secure.redirecting") : t("secure.pay", { amount })}
      </button>
      <p className="mt-3 text-center text-xs text-ink-muted" role={redirecting ? "status" : undefined}>{t("secure.note")}</p>
    </div>
  );
}

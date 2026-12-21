import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Building2, CheckCircle2, ChevronDown, Clock, CreditCard, Loader2, LockKeyhole, ShieldCheck, Smartphone } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney, methodName, PAYABLE_ORDER_STATUSES } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";

// GLOBENTRA's own payment page (PAYMENT_PROVIDER=sandbox), opened from the checkout page like a
// hosted payment gateway: a full page with a session timer, the order, a choice of method, the
// payer's details, a confirmation, a processing step and a receipt-style success screen.
// It never asks for a card number, PIN, OTP or password: the only details are a mobile wallet
// number (the server keeps it masked) or the name on the card / bank account.

const METHODS = [
  { key: "mobile", Icon: Smartphone },
  { key: "card", Icon: CreditCard },
  { key: "bank", Icon: Building2 },
];
const SESSION_SECONDS = 10 * 60;
const STAGES = ["gateway.stage.connect", "gateway.stage.authorise", "gateway.stage.confirm"];
const STAGE_MS = 1000;
const RETURN_SECONDS = 6;

// Same rule as the server (backend validators/paymentValidators.js): 01XXXXXXXXX, optional +880.
function bdMobile(value) {
  const digits = String(value || "").replace(/[\s-]/g, "").replace(/^\+?880/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : "";
}
const maskMobile = (d) => `${d.slice(0, 3)}•••••${d.slice(-3)}`;
const receiptNo = (id) => `GLB-${String(id).slice(-8).toUpperCase()}`;
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const dhakaTime = (iso, lang) =>
  new Date(iso).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", {
    timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className={strong ? "font-semibold text-ink" : "text-ink-muted"}>{label}</dt>
      <dd className={`text-right tabular-nums ${strong ? "font-semibold text-ink" : "text-ink"}`}>{value}</dd>
    </div>
  );
}

export default function PaymentGatewayPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState("details"); // details | confirm | processing | done | expired
  const [method, setMethod] = useState("mobile");
  const [account, setAccount] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [stage, setStage] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS);
  const [returnIn, setReturnIn] = useState(RETURN_SECONDS);
  const [paid, setPaid] = useState(null);
  const [deadline, setDeadline] = useState(() => Date.now() + SESSION_SECONDS * 1000);

  const checkoutUrl = `/checkout/${orderId}`;

  useEffect(() => {
    let ignore = false;
    api(`/orders/${orderId}`)
      .then((data) => {
        if (ignore) return;
        // Already paid, refunded or cancelled, or online payment is off: back to the checkout page.
        if (!PAYABLE_ORDER_STATUSES.includes(data.order.status) || data.checkout === "sslcommerz" || !data.testMode) {
          navigate(checkoutUrl, { replace: true });
          return;
        }
        setOrder(data.order);
      })
      .catch((err) => { if (!ignore) setLoadError(err.message); });
    return () => { ignore = true; };
  }, [orderId, navigate, checkoutUrl]);

  // The session timer, like a payment gateway's: the page expires after 10 minutes.
  useEffect(() => {
    if (step === "done" || step === "expired" || step === "processing") return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) setStep("expired");
    }, 1000);
    return () => clearInterval(id);
  }, [step, deadline]);

  // After paying: back to GLOBENTRA by itself after a few seconds.
  useEffect(() => {
    if (step !== "done") return;
    const id = setInterval(() => setReturnIn((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [step]);
  useEffect(() => {
    if (step === "done" && returnIn <= 0) navigate(`${checkoutUrl}?payment=success`, { replace: true });
  }, [step, returnIn, navigate, checkoutUrl]);

  function restart() {
    setDeadline(Date.now() + SESSION_SECONDS * 1000);
    setSecondsLeft(SESSION_SECONDS);
    setError("");
    setStep("details");
  }

  function chooseMethod(key) {
    setMethod(key);
    setAccount("");
    setFieldError("");
  }

  function toConfirm(e) {
    e.preventDefault();
    setError("");
    const value = account.trim();
    if (method === "mobile" && !bdMobile(value)) return setFieldError(t("gateway.error.mobile"));
    if (method !== "mobile" && value.length < 2) return setFieldError(t("gateway.error.name"));
    setFieldError("");
    setStep("confirm");
  }

  async function pay() {
    setError("");
    setStage(0);
    setStep("processing");
    const timer = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), STAGE_MS);
    try {
      const body = { outcome: "success", method, account: method === "mobile" ? bdMobile(account) : account.trim() };
      const [data] = await Promise.all([
        api(`/orders/${orderId}/pay`, { method: "POST", body }),
        new Promise((resolve) => setTimeout(resolve, STAGE_MS * STAGES.length)),
      ]);
      setPaid(data.order);
      setStep("done");
    } catch (err) {
      setError(err.message);
      setStep("confirm");
    }
    clearInterval(timer);
  }

  const amount = order ? formatMoney(order.amount, order.currency) : "";
  const payer = method === "mobile" ? (bdMobile(account) ? maskMobile(bdMobile(account)) : "") : account.trim();
  const urgent = secondsLeft <= 60;

  return (
    <div className="min-h-screen bg-page px-4 py-6 sm:py-10">
      <main className="mx-auto max-w-md" aria-labelledby="gateway-title">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
          {/* Gateway bar */}
          <div className="flex items-center justify-between gap-3 bg-brand px-5 py-3 text-white">
            <h1 id="gateway-title" className="inline-flex items-center gap-2 text-sm font-semibold">
              <LockKeyhole size={16} aria-hidden="true" /> {t("gateway.title")}
            </h1>
            {order && step !== "done" && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${urgent ? "bg-white text-danger-text" : "bg-white/15"}`}
                aria-label={t("gateway.timeLeft", { time: clock(secondsLeft) })}>
                <Clock size={13} aria-hidden="true" /> {clock(secondsLeft)}
              </span>
            )}
          </div>

          {!order && !loadError && <div className="m-5 h-64 animate-pulse rounded-xl bg-line" aria-busy="true" />}
          {loadError && (
            <div className="p-5">
              <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{loadError}</p>
              <Link to="/orders" className="mt-4 inline-block text-sm font-semibold text-brand-text underline">{t("checkout.allOrders")}</Link>
            </div>
          )}

          {order && (
            <>
              {/* Merchant and amount */}
              <div className="border-b border-line px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-text" aria-hidden="true">G</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">GLOBENTRA</p>
                      <p className="text-xs text-ink-muted">{t("gateway.invoice")}: <span className="font-mono">{receiptNo(order._id)}</span></p>
                    </div>
                  </div>
                  <p className="text-right">
                    <span className="block text-xs text-ink-muted">{t("gateway.amount")}</span>
                    <span className="text-xl font-semibold tabular-nums text-ink">{amount}</span>
                  </p>
                </div>
                <details className="group mt-3 text-sm">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-brand-text">
                    {t("gateway.orderDetails")} <ChevronDown size={14} className="transition group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <dl className="mt-2 divide-y divide-line text-sm">
                    <Row label={t("gateway.item")} value={order.itemTitle} />
                    <Row label={t("checkout.service")} value={formatMoney(order.baseAmount, order.currency)} />
                    {order.surchargeAmount > 0 && <Row label={t("checkout.urgent")} value={formatMoney(order.surchargeAmount, order.currency)} />}
                    {order.discountAmount > 0 && <Row label={order.offerTitle} value={`− ${formatMoney(order.discountAmount, order.currency)}`} />}
                    <Row label={t("checkout.total")} value={amount} strong />
                  </dl>
                </details>
              </div>

              {/* 1. Method and payer details */}
              {step === "details" && (
                <form onSubmit={toConfirm} className="p-5" noValidate>
                  <fieldset>
                    <legend className="text-sm font-semibold text-ink">{t("secure.choose")}</legend>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {METHODS.map(({ key, Icon }) => (
                        <label key={key}
                          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center text-xs font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lavender/60 ${
                            method === key ? "border-brand-text bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text"
                          }`}>
                          <input type="radio" name="method" value={key} checked={method === key} onChange={() => chooseMethod(key)} className="sr-only" />
                          <Icon size={22} aria-hidden="true" />
                          {t(`pay.method.${key}`)}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="mt-5">
                    <label htmlFor="gateway-account" className="block text-sm font-semibold text-ink">{t(`gateway.field.${method}`)}</label>
                    <input
                      id="gateway-account"
                      key={method}
                      type={method === "mobile" ? "tel" : "text"}
                      inputMode={method === "mobile" ? "tel" : "text"}
                      autoComplete={method === "mobile" ? "tel-national" : method === "card" ? "cc-name" : "name"}
                      placeholder={method === "mobile" ? "01XXXXXXXXX" : ""}
                      maxLength={method === "mobile" ? 16 : 60}
                      value={account}
                      onChange={(e) => { setAccount(e.target.value); setFieldError(""); }}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby="gateway-account-hint"
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/60"
                    />
                    <p id="gateway-account-hint" className={`mt-1.5 text-xs ${fieldError ? "font-medium text-danger-text" : "text-ink-muted"}`} role={fieldError ? "alert" : undefined}>
                      {fieldError || t(`gateway.hint.${method}`)}
                    </p>
                  </div>

                  <button type="submit" className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover">
                    {t("gateway.continue")}
                  </button>
                </form>
              )}

              {/* 2. Confirm */}
              {step === "confirm" && (
                <div className="p-5">
                  <h2 className="text-base font-semibold text-ink">{t("gateway.confirmTitle")}</h2>
                  <dl className="mt-3 divide-y divide-line rounded-xl border border-line px-4 text-sm">
                    <Row label={t("gateway.payTo")} value="GLOBENTRA" />
                    <Row label={t("receipt.method")} value={methodName(t, method)} />
                    <Row label={t(`gateway.field.${method}`)} value={payer} />
                    <Row label={t("gateway.amount")} value={amount} />
                    <Row label={t("gateway.fee")} value={formatMoney(0, order.currency)} />
                    <Row label={t("checkout.total")} value={amount} strong />
                  </dl>
                  {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
                  <button type="button" onClick={pay} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover">
                    <LockKeyhole size={16} aria-hidden="true" /> {t("secure.pay", { amount })}
                  </button>
                  <button type="button" onClick={() => { setError(""); setStep("details"); }}
                    className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl text-sm font-semibold text-ink-muted hover:text-ink">
                    <ArrowLeft size={15} aria-hidden="true" /> {t("gateway.back")}
                  </button>
                </div>
              )}

              {/* 3. Processing */}
              {step === "processing" && (
                <div role="status" aria-live="polite" className="flex min-h-72 flex-col items-center justify-center gap-4 p-8 text-center">
                  <Loader2 size={40} className="animate-spin text-brand-text" aria-hidden="true" />
                  <p className="font-semibold text-ink">{t(STAGES[stage])}</p>
                  <ol className="flex gap-1.5" aria-hidden="true">
                    {STAGES.map((s, i) => <li key={s} className={`h-1.5 w-8 rounded-full ${i <= stage ? "bg-brand" : "bg-line"}`} />)}
                  </ol>
                  <p className="text-xs text-ink-muted">{t("secure.dontClose")}</p>
                </div>
              )}

              {/* 4. Paid */}
              {step === "done" && paid && (
                <div role="status" className="p-5 text-center">
                  <CheckCircle2 size={52} className="mx-auto text-brand-text" aria-hidden="true" />
                  <p className="mt-3 text-lg font-semibold text-ink">{t("secure.successTitle")}</p>
                  <p className="mt-1 text-sm text-ink-muted">{t("gateway.successText")}</p>
                  <dl className="mt-4 divide-y divide-line rounded-xl border border-line px-4 text-left text-sm">
                    <Row label={t("gateway.transactionId")} value={<span className="font-mono">{paid.paymentRef}</span>} />
                    <Row label={t("gateway.invoice")} value={<span className="font-mono">{receiptNo(paid._id)}</span>} />
                    <Row label={t("gateway.dateTime")} value={dhakaTime(paid.paidAt || new Date().toISOString(), lang)} />
                    <Row label={t("receipt.method")} value={methodName(t, paid.paymentMethod)} />
                    {paid.paymentAccount && <Row label={t("gateway.paidFrom")} value={paid.paymentAccount} />}
                    <Row label={t("gateway.amountPaid")} value={formatMoney(paid.amount, paid.currency)} strong />
                  </dl>
                  <Link to={`${checkoutUrl}?payment=success`} replace className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                    {t("gateway.return")}
                  </Link>
                  <Link to={`/orders/${paid._id}/receipt`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand-text underline">
                    {t("secure.viewReceipt")}
                  </Link>
                  <p className="mt-1 text-xs text-ink-muted" aria-live="off">{t("gateway.returning", { seconds: Math.max(returnIn, 0) })}</p>
                </div>
              )}

              {/* Session expired */}
              {step === "expired" && (
                <div role="alert" className="p-6 text-center">
                  <Clock size={40} className="mx-auto text-ink-muted" aria-hidden="true" />
                  <p className="mt-3 font-semibold text-ink">{t("gateway.expiredTitle")}</p>
                  <p className="mt-1 text-sm text-ink-muted">{t("gateway.expiredText")}</p>
                  <button type="button" onClick={restart} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                    {t("gateway.startAgain")}
                  </button>
                </div>
              )}

              {step !== "done" && step !== "processing" && (
                <p className="border-t border-line px-5 py-3 text-center text-sm">
                  <Link to={`${checkoutUrl}?payment=cancelled`} replace className="font-medium text-ink-muted underline hover:text-ink">{t("gateway.cancel")}</Link>
                </p>
              )}
            </>
          )}
        </div>

        <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs text-ink-muted">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {t("gateway.footer")}
        </p>
      </main>
    </div>
  );
}

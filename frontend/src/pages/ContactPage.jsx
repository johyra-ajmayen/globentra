import { useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, Clock, Loader2, Mail, MapPin, Phone, Send } from "lucide-react";
import { api } from "../lib/api";
import { useSiteInfo } from "../lib/siteInfo";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// The Contact page (Module 31): the business's real details (Admin -> Site & contact info) and a
// message form. Messages go to Admin -> Messages; the team answers by email.

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40";
const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

function Detail({ icon: Icon, label, children }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
        <Icon size={17} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
        <span className="mt-0.5 block break-words text-sm text-ink">{children}</span>
      </span>
    </li>
  );
}

export default function ContactPage() {
  const { t, lang } = useLanguage();
  const user = useAuth()?.user; // filled in for signed-in people (the page is public)
  const { info, loading } = useSiteInfo();
  const [form, setForm] = useState({ name: user?.fullName || "", email: user?.email || "", subject: "", message: "", website: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const data = await api("/contact", { method: "POST", body: { ...form, language: lang } });
      setSent(data.message);
      setForm((f) => ({ ...f, subject: "", message: "" }));
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  }

  const hasDetails = info && (info.email || info.phone || info.address);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("contact.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("contact.heading")}</h1>
        <p className="mt-3 leading-7 text-ink-muted">
          {t("contact.intro")} <Link to="/guidance" className="font-semibold text-brand-text hover:underline">{t("contact.faqLink")}</Link>
        </p>
        {/* Signed-in students can follow a question on the site instead (support tickets, Phase 5) */}
        {user && (
          <p className="mt-3 text-sm">
            <Link to="/support/new" className="font-semibold text-brand-text hover:underline">{t("contact.haveAccount")}</Link>
          </p>
        )}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        {/* The business's details */}
        <section aria-labelledby="contact-details" className="rounded-2xl border border-line bg-surface p-6">
          <h2 id="contact-details" className="font-sans text-base font-semibold text-ink">{info?.operatorName || "GLOBENTRA"}</h2>
          {loading ? (
            <div className="mt-4 h-40 animate-pulse rounded-xl bg-line" aria-busy="true" />
          ) : hasDetails ? (
            <ul className="mt-5 space-y-4">
              {info.email && <Detail icon={Mail} label={t("contact.email")}><a href={`mailto:${info.email}`} className="text-brand-text hover:underline">{info.email}</a></Detail>}
              {info.phone && <Detail icon={Phone} label={t("contact.phone")}><a href={`tel:${info.phone.replace(/[^\d+]/g, "")}`} className="text-brand-text hover:underline">{info.phone}</a></Detail>}
              {info.address && <Detail icon={MapPin} label={t("contact.address")}><span className="whitespace-pre-line">{info.address}</span></Detail>}
              {info.officeHours && <Detail icon={Clock} label={t("contact.hours")}>{info.officeHours}</Detail>}
            </ul>
          ) : (
            <p className="mt-4 text-sm leading-6 text-ink-muted">{t("contact.detailsSoon")}</p>
          )}
          {(info?.facebookUrl || info?.linkedinUrl) && (
            <p className="mt-5 flex flex-wrap gap-4 border-t border-line pt-4 text-sm">
              {info.facebookUrl && <a href={info.facebookUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-text hover:underline">Facebook</a>}
              {info.linkedinUrl && <a href={info.linkedinUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-text hover:underline">LinkedIn</a>}
            </p>
          )}
          {info?.tradeLicense && <p className="mt-4 text-xs text-ink-muted">{t("contact.license", { number: info.tradeLicense })}</p>}
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-ink-muted">
            <Link to="/privacy" className="hover:text-brand-text hover:underline">{t("footer.privacy")}</Link>
            {" · "}<Link to="/terms" className="hover:text-brand-text hover:underline">{t("footer.terms")}</Link>
            {" · "}<Link to="/refund-policy" className="hover:text-brand-text hover:underline">{t("footer.refund")}</Link>
          </p>
        </section>

        {/* The message form */}
        <section aria-labelledby="contact-form-title" className="rounded-2xl border border-line bg-surface p-6">
          <h2 id="contact-form-title" className="font-sans text-base font-semibold text-ink">{t("contact.formTitle")}</h2>
          {sent ? (
            <div role="status" className="mt-5 rounded-xl bg-brand-soft p-5 text-sm text-brand-text">
              <p className="flex items-start gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> {sent}</p>
              <button type="button" onClick={() => setSent("")} className="mt-3 font-semibold underline">{t("contact.another")}</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className={labelCls}>{t("contact.name")}</label>
                  <input id="contact-name" value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="contact-email" className={labelCls}>{t("contact.yourEmail")}</label>
                  <input id="contact-email" type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" className={inputCls} />
                </div>
              </div>
              <div>
                <label htmlFor="contact-subject" className={labelCls}>{t("contact.subject")}</label>
                <input id="contact-subject" value={form.subject} onChange={set("subject")} required maxLength={150} className={inputCls} />
              </div>
              <div>
                <label htmlFor="contact-message" className={labelCls}>{t("contact.message")}</label>
                <textarea id="contact-message" rows={6} value={form.message} onChange={set("message")} required maxLength={5000} className={`${inputCls} resize-y`} />
              </div>
              {/* A trap for spam robots: hidden from people (and screen readers), so only bots fill it in. */}
              <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input id="contact-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
              </div>
              {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-ink-muted">
                  {t("contact.privacyNote")} <Link to="/privacy" className="font-medium text-brand-text hover:underline">{t("footer.privacy")}</Link>
                </p>
                <button type="submit" disabled={sending} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                  {sending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                  {sending ? t("contact.sending") : t("contact.send")}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

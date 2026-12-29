import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, CreditCard, FileText, Loader2, Paperclip, ReceiptText, X } from "lucide-react";
import { api } from "../lib/api";
import { ATTACHMENT_ACCEPT, attachmentProblem, fileSizeLabel, sendForm } from "../lib/support";
import { formatTaka, localPackage } from "../lib/services";
import { isTeam } from "../lib/roles";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// "Apply and pay" (/packages/:packageId/apply, from the Pricing page): the customer buys one fixed-price
// package. The page shows the package (price, time, what it includes and leaves out, the documents
// needed), asks for the person's details, studies and goal, takes up to 5 documents and the
// agreement to the Terms and Refund Policy, then:
//   1. POST /api/services/apply: the server makes the request (a tracking number such as
//      STU-1001), accepts the package at ITS price (never a price from the browser) and makes the
//      order. A second open request for the same service is refused (409, with its reference).
//   2. Each file: POST /api/services/enquiries/:reference/documents (private storage).
//   3. On to /checkout/:order, where SSLCommerz takes the payment. The server confirms it with
//      SSLCommerz's validation API before anything counts as paid.
// ?opportunity=<id> links the request to an opportunity (from its page, via Pricing).

const MAX_FILES = 5;
const PASSPORT = ["valid", "applied", "none"];
const inputCls = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40";
const labelCls = "block text-sm font-medium text-ink";
const card = "rounded-2xl border border-line bg-surface p-5";

export default function ApplyPage() {
  const { packageId } = useParams();
  const [params] = useSearchParams();
  const opportunityId = /^[a-f\d]{24}$/i.test(params.get("opportunity") || "") ? params.get("opportunity") : "";
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [load, setLoad] = useState({ key: -1, pkg: null, error: "" });
  const [reload, setReload] = useState(0);
  const [opportunity, setOpportunity] = useState(null);
  const [form, setForm] = useState({
    phone: user?.phone || "", contactBy: "email", country: "", dateOfBirth: "", address: "", passportStatus: "",
    education: "", institution: "", result: "", englishTest: "", target: "", deadline: "", notes: "",
  });
  const [files, setFiles] = useState([]); // [{ file, label }]
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState({ busy: false, step: "", error: "", reference: "", failed: [], order: "" });

  useEffect(() => {
    let ignore = false;
    api("/services/packages")
      .then((d) => {
        if (ignore) return;
        const pkg = (d.packages || []).find((p) => p._id === packageId) || null;
        setLoad({ key: reload, pkg, error: pkg ? "" : t("apply.loadError") });
      })
      .catch(() => { if (!ignore) setLoad({ key: reload, pkg: null, error: t("apply.loadError") }); });
    return () => { ignore = true; };
  }, [packageId, reload, t]);

  useEffect(() => {
    if (!opportunityId) return undefined;
    let ignore = false;
    api(`/opportunities/${opportunityId}`)
      .then((d) => {
        if (ignore || !d.opportunity) return;
        setOpportunity(d.opportunity);
        // Start the "what are you applying for" box with the opportunity's name; the person can change it.
        setForm((f) => (f.target ? f : { ...f, target: d.opportunity.title, country: f.country || d.opportunity.country || "" }));
      })
      .catch(() => {});
    return () => { ignore = true; };
  }, [opportunityId]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const loading = load.key !== reload;
  const pkg = load.pkg ? localPackage(load.pkg, lang) : null;

  function addFiles(list) {
    const chosen = [...list].slice(0, MAX_FILES - files.length);
    const problem = chosen.map(attachmentProblem).find(Boolean);
    if (problem) return setState((s) => ({ ...s, error: t(problem) }));
    setState((s) => ({ ...s, error: "" }));
    setFiles((current) => [...current, ...chosen.map((file) => ({ file, label: "" }))]);
  }

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, step: t("apply.sending"), error: "", reference: "", failed: [], order: "" });
    let created;
    try {
      created = await api("/services/apply", {
        method: "POST",
        body: { package: packageId, ...form, ...(opportunityId ? { opportunity: opportunityId } : {}), acceptTerms: agreed, language: lang },
      });
    } catch (err) {
      return setState({ busy: false, step: "", error: err.status === 409 ? t("apply.duplicate") : err.message, reference: err.reference || "", failed: [], order: "" });
    }
    // The documents, one by one. A file that fails doesn't stop the application: it can be added later.
    const failed = [];
    for (const { file, label } of files) {
      setState((s) => ({ ...s, step: t("apply.uploading", { name: file.name }) }));
      try {
        await sendForm(`/services/enquiries/${created.reference}/documents`, { label: label.trim() || file.name }, file);
      } catch (err) {
        failed.push(t("apply.uploadFailed", { name: file.name, error: err.message }));
      }
    }
    if (!failed.length) return navigate(`/checkout/${created.order}`);
    setState({ busy: false, step: "", error: "", reference: created.reference, failed, order: created.order });
  }

  const back = (
    <Link to="/pricing#packages" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
      <ArrowLeft size={15} aria-hidden="true" /> {t("apply.back")}
    </Link>
  );

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6"><div aria-busy="true" className="h-96 animate-pulse rounded-2xl bg-line/60" /></div>;
  }
  if (!pkg) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {back}
        <h1 className="mt-4 text-3xl font-bold text-ink">{t("apply.title")}</h1>
        <div role="alert" className="mt-6 rounded-2xl bg-danger-bg p-5 text-sm text-danger-text">
          <p>{load.error}</p>
          <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-3 min-h-10 rounded-lg border border-current px-3 font-semibold">{t("apply.retry")}</button>
        </div>
      </div>
    );
  }

  // Saved, but a file could not be uploaded: say which, then go on to the payment.
  if (state.order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-ink">{t("apply.title")}</h1>
        <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-text">
          <CheckCircle2 size={17} aria-hidden="true" className="mt-0.5 shrink-0" /> {state.reference}
        </p>
        <ul className="mt-3 space-y-2">
          {state.failed.map((m) => <li key={m} role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{m}</li>)}
        </ul>
        <Link to={`/checkout/${state.order}`} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
          <CreditCard size={16} aria-hidden="true" /> {t("apply.submit")}
        </Link>
      </div>
    );
  }

  const optional = <span className="font-normal text-ink-muted"> {t("apply.optional")}</span>;
  const team = isTeam(user);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {back}
      <h1 className="mt-4 text-3xl font-bold text-ink">{t("apply.title")}</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">{t("apply.intro")}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <form onSubmit={submit} className="space-y-5" noValidate={false}>
          <fieldset className={card}>
            <legend className="px-1 text-base font-semibold text-ink">1. {t("apply.step1")}</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ap-phone" className={labelCls}>{t("apply.phone")}</label>
                <input id="ap-phone" type="tel" value={form.phone} onChange={set("phone")} required minLength={6} maxLength={30} autoComplete="tel" inputMode="tel" placeholder="01XXXXXXXXX" className={inputCls} />
              </div>
              <div>
                <label htmlFor="ap-contact" className={labelCls}>{t("services.contactBy")}</label>
                <select id="ap-contact" value={form.contactBy} onChange={set("contactBy")} className={inputCls}>
                  <option value="email">{t("services.byEmail")}</option>
                  <option value="phone">{t("services.byPhone")}</option>
                  <option value="whatsapp">{t("services.byWhatsapp")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="ap-dob" className={labelCls}>{t("apply.dateOfBirth")}{optional}</label>
                <input id="ap-dob" type="date" value={form.dateOfBirth} onChange={set("dateOfBirth")} max={new Date().toISOString().slice(0, 10)} className={inputCls} />
              </div>
              <div>
                <label htmlFor="ap-passport" className={labelCls}>{t("apply.passport")}{optional}</label>
                <select id="ap-passport" value={form.passportStatus} onChange={set("passportStatus")} className={inputCls}>
                  <option value="">—</option>
                  {PASSPORT.map((p) => <option key={p} value={t(`apply.passport.${p}`)}>{t(`apply.passport.${p}`)}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ap-address" className={labelCls}>{t("apply.address")}{optional}</label>
                <input id="ap-address" value={form.address} onChange={set("address")} maxLength={200} autoComplete="street-address" className={inputCls} />
              </div>
            </div>
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-base font-semibold text-ink">2. {t("apply.step2")}</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ap-education" className={labelCls}>{t("apply.education")}{optional}</label>
                <input id="ap-education" value={form.education} onChange={set("education")} maxLength={150} placeholder={t("apply.educationHint")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="ap-institution" className={labelCls}>{t("apply.institution")}{optional}</label>
                <input id="ap-institution" value={form.institution} onChange={set("institution")} maxLength={150} className={inputCls} />
              </div>
              <div>
                <label htmlFor="ap-result" className={labelCls}>{t("apply.result")}{optional}</label>
                <input id="ap-result" value={form.result} onChange={set("result")} maxLength={60} placeholder={t("apply.resultHint")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="ap-english" className={labelCls}>{t("apply.englishTest")}{optional}</label>
                <input id="ap-english" value={form.englishTest} onChange={set("englishTest")} maxLength={60} placeholder={t("apply.englishTestHint")} className={inputCls} />
              </div>
            </div>
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-base font-semibold text-ink">3. {t("apply.step3")}</legend>
            {opportunity && <p className="mt-1 text-sm font-medium text-brand-text">{t("apply.opportunity", { title: opportunity.title })}</p>}
            <div className="mt-2 space-y-4">
              <div>
                <label htmlFor="ap-target" className={labelCls}>{t("apply.target")}</label>
                <textarea id="ap-target" value={form.target} onChange={set("target")} required minLength={3} maxLength={300} rows={2} aria-describedby="ap-target-hint" className={inputCls} />
                <p id="ap-target-hint" className="mt-1 text-xs text-ink-muted">{t("apply.targetHint")}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ap-country" className={labelCls}>{t("apply.country")}{optional}</label>
                  <input id="ap-country" value={form.country} onChange={set("country")} maxLength={60} autoComplete="off" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="ap-deadline" className={labelCls}>{t("apply.deadline")}{optional}</label>
                  <input id="ap-deadline" type="date" value={form.deadline} onChange={set("deadline")} className={inputCls} />
                </div>
              </div>
              <div>
                <label htmlFor="ap-notes" className={labelCls}>{t("apply.notes")}{optional}</label>
                <textarea id="ap-notes" value={form.notes} onChange={set("notes")} maxLength={2000} rows={3} className={inputCls} />
              </div>
            </div>
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-base font-semibold text-ink">4. {t("apply.step4")}{optional}</legend>
            <p id="ap-files-hint" className="mt-1 text-xs text-ink-muted">{t("apply.filesHint")}</p>
            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map(({ file, label }, i) => (
                  <li key={`${file.name}-${i}`} className="rounded-xl border border-line bg-page p-3">
                    <div className="flex items-center gap-2 text-sm text-ink">
                      <Paperclip size={15} aria-hidden="true" className="shrink-0 text-ink-muted" />
                      <span className="min-w-0 flex-1 truncate">{file.name} <span className="text-ink-muted">({fileSizeLabel(file.size)})</span></span>
                      <button type="button" onClick={() => setFiles((list) => list.filter((_, j) => j !== i))} aria-label={t("apply.removeFile", { name: file.name })}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-danger-text">
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <label htmlFor={`ap-file-label-${i}`} className="mt-2 block text-xs font-medium text-ink-muted">{t("apply.fileLabel")}</label>
                    <input id={`ap-file-label-${i}`} value={label} maxLength={80} placeholder={t("apply.passport")}
                      onChange={(e) => setFiles((list) => list.map((f, j) => (j === i ? { ...f, label: e.target.value } : f)))}
                      className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-text focus:outline-none" />
                  </li>
                ))}
              </ul>
            )}
            {files.length < MAX_FILES && (
              <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text has-focus-visible:ring-2 has-focus-visible:ring-brand/40">
                <Paperclip size={15} aria-hidden="true" /> {t("apply.addFile")}
                <input type="file" multiple accept={ATTACHMENT_ACCEPT} aria-describedby="ap-files-hint" className="sr-only"
                  onChange={(e) => { addFiles(e.target.files || []); e.target.value = ""; }} />
              </label>
            )}
          </fieldset>

          <fieldset className={card}>
            <legend className="px-1 text-base font-semibold text-ink">5. {t("apply.step5")}</legend>
            <section aria-labelledby="ap-refund" className="mt-2 rounded-xl border border-line bg-page p-4 text-sm">
              <h2 id="ap-refund" className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ReceiptText size={16} aria-hidden="true" className="text-brand-text" /> {t("pay.policy.title")}
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
                <li>{t("pay.policy.before")}</li>
                <li>{t("pay.policy.after")}</li>
                <li>{t("pay.policy.ours")}</li>
                <li>{t("apply.refundSummary")}</li>
              </ul>
              <label className="mt-3 flex items-start gap-2 text-ink">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required className="mt-1 size-4 shrink-0 accent-brand" />
                <span>
                  {t("pay.policy.agree")}{" "}
                  <Link to="/refund-policy" target="_blank" rel="noopener" className="font-medium text-brand-text underline">{t("footer.refund")}</Link>{" "}
                  {t("legal.and")}{" "}
                  <Link to="/terms" target="_blank" rel="noopener" className="font-medium text-brand-text underline">{t("footer.terms")}</Link>.
                </span>
              </label>
            </section>

            {team && <p role="alert" className="mt-3 rounded-lg bg-warm/30 px-3 py-2 text-sm text-ink">{t("apply.teamAccount")}</p>}
            {state.error && (
              <div role="alert" className="mt-3 flex flex-wrap items-start gap-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
                <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0 flex-1">{state.error}</span>
                {state.reference && <Link to={`/enquiries/${state.reference}`} className="font-semibold underline">{t("apply.openIt", { reference: state.reference })}</Link>}
              </div>
            )}
            {state.busy && <p role="status" className="mt-3 text-sm text-ink-muted">{state.step}</p>}
            <button type="submit" disabled={state.busy || !agreed || team || form.target.trim().length < 3 || form.phone.trim().length < 6}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {state.busy ? <Loader2 size={16} aria-hidden="true" className="animate-spin" /> : <CreditCard size={16} aria-hidden="true" />}
              {t("apply.submit")} · {formatTaka(lang, pkg.price)}
            </button>
          </fieldset>
        </form>

        <aside aria-labelledby="ap-package" className="lg:sticky lg:top-24 lg:self-start">
          <div className={card}>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("apply.package")} · {t(`services.${pkg.service}.title`)}</p>
            <h2 id="ap-package" className="mt-1 text-xl font-semibold text-ink">{pkg.title}</h2>
            {pkg.summary && <p className="mt-2 text-sm leading-6 text-ink-muted">{pkg.summary}</p>}
            <p className="mt-4 rounded-xl bg-page px-4 py-3">
              <span className="text-2xl font-bold text-ink">{formatTaka(lang, pkg.price)}</span>{" "}
              <span className="text-sm text-ink-muted">{t("services.packageFixed")}</span>
            </p>
            {pkg.duration && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-ink"><Clock size={15} aria-hidden="true" className="text-ink-muted" /> {t("apply.duration")}: {pkg.duration}</p>
            )}
            <h3 className="mt-4 text-sm font-semibold text-ink">{t("services.packageIncludes")}</h3>
            <ul className="mt-1.5 space-y-1 text-sm text-ink">
              {pkg.partNames.map((name) => (
                <li key={name} className="flex items-start gap-2"><CheckCircle2 size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-success-text" /> {name}</li>
              ))}
            </ul>
            {pkg.requirements?.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold text-ink">{t("apply.requirements")}</h3>
                <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
                  {pkg.requirements.map((x) => <li key={x} className="flex items-start gap-2"><FileText size={14} aria-hidden="true" className="mt-0.5 shrink-0" /> {x}</li>)}
                </ul>
              </>
            )}
            {pkg.excludes?.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold text-ink">{t("services.packageExcludes")}</h3>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs leading-5 text-ink-muted">
                  {pkg.excludes.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

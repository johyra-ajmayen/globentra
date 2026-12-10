import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { CheckCircle2, FileText, Info, Loader2, Upload } from "lucide-react";
import { COUNTRIES, DEMO_PORTALS, SUBJECTS, demoReference } from "../lib/demoPortals";
import { markApplied, tickChecklist } from "../lib/markApplied";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// A pretend university application portal for the fictional demo listings (lib/demoPortals.js).
// It looks like a separate university website on purpose, so a presentation can show the whole
// journey: Apply on GLOBENTRA -> fill in the university's form -> "Applied" in My Applications.
//
// The form's details and files are NEVER sent: the form never posts them and chosen files stay in
// the browser. The only thing saved is, for a signed-in student, the status "Submitted" of their
// GLOBENTRA application for this listing (exactly what "Did you apply?" -> Yes does). The banner
// says so. The portal itself is in English, like a real foreign university's.
const STEPS = ["Personal details", "Academic background", "Documents and declaration"];

const field = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-300";
const label = "block text-sm font-medium text-slate-700";

function Input({ id, text, ...props }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text}</label>
      <input id={id} name={id} className={field} required {...props} />
    </div>
  );
}

function Select({ id, text, options, ...props }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text}</label>
      <select id={id} name={id} className={field} required defaultValue="" {...props}>
        <option value="" disabled>Please choose</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

export default function DemoApplyPage() {
  const { key } = useParams();
  const { t } = useLanguage();
  const portal = DEMO_PORTALS[key];
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState({}); // document name -> chosen file name (the file stays here)
  const [reference, setReference] = useState(null);
  const [values, setValues] = useState({}); // what was typed, so "Back" shows it again
  const [tracking, setTracking] = useState(null); // null | "saving" | {status} | {error} | "signed-out" | "no-link"
  const { user } = useAuth();
  // The listing's id, added to the Apply link by lib/demoPortals.js (applyHref).
  const [params] = useSearchParams();
  const opportunityId = /^[a-f\d]{24}$/i.test(params.get("opportunity") || "") ? params.get("opportunity") : null;

  // The GLOBENTRA banner: always visible, in the student's language.
  const banner = (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950" role="note">
      <Info size={14} className="mr-1 inline align-[-2px]" aria-hidden="true" />
      {t("demoPortal.banner")}
    </div>
  );

  if (!portal) {
    return (
      <div className="min-h-screen bg-slate-50">
        {banner}
        <main id="main" className="mx-auto max-w-xl px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">{t("demoPortal.notFound")}</h1>
          <Link to="/opportunities" className="mt-6 inline-block font-medium text-slate-900 underline">{t("demoPortal.back")}</Link>
        </main>
      </div>
    );
  }

  // Keeps the typed text of a step (not files: those stay in their inputs only).
  const remember = (form) => {
    const typed = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === "string"));
    setValues((old) => ({ ...old, ...typed }));
  };

  // Each step is its own <form>, so the browser checks the required fields before moving on.
  const next = (event) => {
    event.preventDefault();
    remember(event.currentTarget);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      setReference(demoReference(portal.code));
      track();
    }
    window.scrollTo?.({ top: 0 });
  };

  // After "Submit": the one thing that IS saved. A signed-in student's GLOBENTRA application
  // for this listing becomes Submitted, so My Applications shows it as applied. The form's
  // details and files are still not sent.
  async function track() {
    if (!opportunityId) return setTracking("no-link"); // opened directly, not from a listing
    if (!user) return setTracking("signed-out");
    setTracking("saving");
    try {
      const { status, application } = await markApplied(opportunityId);
      // The documents were "uploaded" here, so tick them in the application's checklist too.
      await tickChecklist(application, portal.documents);
      setTracking({ status });
    } catch (err) {
      setTracking({ error: err.message });
    }
  }

  const name = [values.firstName, values.lastName].filter(Boolean).join(" ");
  const pick = (id) => ({ id, defaultValue: values[id] ?? "" }); // an input's id and earlier value

  const backToGlobentra = () => {
    window.close(); // works when this tab was opened from GLOBENTRA's Apply button
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" style={{ "--portal": portal.colour }}>
      {banner}
      <header className="bg-[var(--portal)] text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-6 py-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-white/15 text-sm font-bold tracking-wider" aria-hidden="true">{portal.code}</span>
          <div>
            <p className="font-serif text-lg font-semibold leading-tight">{portal.university}</p>
            <p className="text-sm text-white/80">Online application · {portal.country}</p>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-4xl px-6 py-8">
        {reference ? (
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8" aria-live="polite">
            <div className="flex flex-wrap items-center gap-3">
              <CheckCircle2 size={40} className="text-green-700" aria-hidden="true" />
              <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">✓ Applied</span>
            </div>
            <h1 className="mt-3 text-2xl font-semibold">Application done</h1>
            <p className="mt-2 text-slate-700">
              Thank you{name ? `, ${name}` : ""}. Your application for the <strong>{portal.scheme}</strong>
              {values.programme ? <> ({values.programme}, {portal.intake})</> : null} has been received.
            </p>
            <dl className="mt-5 grid gap-3 rounded-md bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Application reference</dt><dd className="font-mono text-base font-semibold">{reference}</dd></div>
              <div><dt className="text-slate-500">Status</dt><dd className="font-semibold">Applied, under review</dd></div>
            </dl>
            <h2 className="mt-6 font-semibold">What happens next</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
              <li>The admissions team checks your documents (usually 2 to 4 weeks).</li>
              <li>Shortlisted applicants are invited to a short online interview.</li>
              <li>You receive the decision by email{values.email ? ` at ${values.email}` : ""}.</li>
            </ol>
            {/* GLOBENTRA's part (in the student's language): is it now in My Applications? */}
            <div className="mt-8 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-live="polite">
              {tracking === "saving" && (
                <p className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" aria-hidden="true" />{t("demoPortal.saving")}</p>
              )}
              {tracking?.status && (
                <p className="font-semibold">
                  ✓ {tracking.status === "submitted" ? t("demoPortal.saved") : t("applied.already", { status: t(`appStatus.${tracking.status}`) })}
                </p>
              )}
              {tracking === "signed-out" && <p>{t("demoPortal.signedOut")}</p>}
              {tracking === "no-link" && <p>{t("demoPortal.nextStep")}</p>}
              {tracking?.error && (
                <div role="alert">
                  <p>{tracking.error}</p>
                  <button type="button" onClick={track} className="mt-2 font-medium underline">{t("demoPortal.retry")}</button>
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={backToGlobentra} className="rounded-md bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700">
                  {t("demoPortal.back")}
                </button>
                <Link to="/applications" className="font-medium underline">{t("applied.open")}</Link>
              </div>
            </div>
          </section>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{portal.scheme}</h1>
            <p className="mt-1 text-sm text-slate-600">Intake: {portal.intake}. Fields marked * are required.</p>

            {/* Progress */}
            <ol className="mt-6 grid gap-2 sm:grid-cols-3" aria-label="Application steps">
              {STEPS.map((name, i) => (
                <li
                  key={name}
                  aria-current={i === step ? "step" : undefined}
                  className={`rounded-md border px-3 py-2 text-sm ${i === step ? "border-[var(--portal)] bg-white font-semibold" : i < step ? "border-slate-200 bg-white text-slate-600" : "border-slate-200 text-slate-500"}`}
                >
                  <span className="mr-1">{i < step ? "✓" : `${i + 1}.`}</span>{name}
                </li>
              ))}
            </ol>

            <form key={step} onSubmit={next} className="mt-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold">Step {step + 1} of {STEPS.length}: {STEPS[step]}</h2>

              {step === 0 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Input {...pick("firstName")} text="First name *" autoComplete="off" />
                  <Input {...pick("lastName")} text="Last name *" autoComplete="off" />
                  <Input {...pick("email")} text="Email address *" type="email" autoComplete="off" />
                  <Input {...pick("phone")} text="Phone number *" type="tel" autoComplete="off" />
                  <Input {...pick("dob")} text="Date of birth *" type="date" />
                  <Select {...pick("nationality")} text="Nationality *" options={COUNTRIES} />
                  <Select {...pick("residence")} text="Country of residence *" options={COUNTRIES} />
                  <Input {...pick("passport")} text="Passport number *" autoComplete="off" />
                  <Select {...pick("programme")} text="Programme *" options={portal.programmes} />
                </div>
              )}

              {step === 1 && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Select {...pick("qualification")} text="Highest qualification *" options={["HSC / A levels", "Diploma", "Bachelor's degree", "Master's degree"]} />
                  <Select {...pick("subject")} text="Subject of previous study *" options={SUBJECTS} />
                  <Input {...pick("institution")} text="Institution *" autoComplete="off" />
                  <Select {...pick("studyCountry")} text="Country of previous study *" options={COUNTRIES} />
                  <Input {...pick("cgpa")} text="CGPA or grade *" type="number" step="0.01" min="0" max="100" />
                  <Select {...pick("scale")} text="Grading scale *" options={["Out of 4.00", "Out of 5.00", "Percentage"]} />
                  <Input {...pick("year")} text="Year of completion *" type="number" min="1990" max="2030" />
                  <Select {...pick("englishTest")} text="English test *" options={["IELTS Academic", "TOEFL iBT", "PTE Academic", "Duolingo English Test"]} />
                  <Input {...pick("englishScore")} text="Overall English score *" type="number" step="0.5" min="0" max="160" />
                </div>
              )}

              {step === 2 && (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-slate-600">Upload each document as a PDF. {t("demoPortal.filesStay")}</p>
                  <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
                    {portal.documents.map((doc, i) => (
                      <li key={doc} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <span className="flex items-center gap-2 text-sm">
                          <FileText size={16} className="text-slate-500" aria-hidden="true" />
                          {doc} *
                          {files[doc] ? <span className="text-green-700">· {files[doc]}</span> : null}
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 focus-within:ring-2 focus-within:ring-slate-400">
                          <Upload size={14} aria-hidden="true" /> {files[doc] ? "Replace" : "Choose file"}
                          <input
                            type="file"
                            accept=".pdf,application/pdf,image/*"
                            className="sr-only"
                            name={`doc${i}`}
                            aria-label={`Upload: ${doc}`}
                            required={!files[doc]}
                            onChange={(e) => setFiles((f) => ({ ...f, [doc]: e.target.files?.[0]?.name || f[doc] }))}
                          />
                        </label>
                      </li>
                    ))}
                  </ul>
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="declaration" required className="mt-1" />
                    I confirm that the information I have given is true and complete, and I understand that false information may lead to my application being cancelled. *
                  </label>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-3">
                {step > 0 ? (
                  <button type="button" onClick={(e) => { remember(e.currentTarget.form); setStep(step - 1); }} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
                    Back
                  </button>
                ) : <span />}
                <button type="submit" className="rounded-md bg-[var(--portal)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90">
                  {step < STEPS.length - 1 ? "Save and continue" : "Submit application"}
                </button>
              </div>
            </form>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        {portal.university} is a fictional university used to demonstrate GLOBENTRA.
      </footer>
    </div>
  );
}

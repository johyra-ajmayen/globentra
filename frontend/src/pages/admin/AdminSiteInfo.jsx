import { useEffect, useState } from "react";
import { Link } from "react-router";
import { AlertTriangle, CheckCircle2, Loader2, Save } from "lucide-react";
import { api } from "../../lib/api";
import { clearSiteInfoCache } from "../../lib/siteInfo";

// Admin -> Site & contact info (Module 31): who runs GLOBENTRA and how to reach them.
// Shown on the Contact page, in the footer and inside the Privacy Policy, Terms and Refund Policy.
// SSLCommerz checks for these details before approving a live store.

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const FIELDS = [
  { key: "operatorName", label: "Business or owner name", hint: "The person or company that runs GLOBENTRA, as on your trade licence or bank account.", required: true, max: 150 },
  { key: "email", label: "Contact email", type: "email", required: true, max: 254, placeholder: "support@yourdomain.com" },
  { key: "phone", label: "Phone number", type: "tel", required: true, max: 30, placeholder: "+880 1XXX-XXXXXX" },
  { key: "address", label: "Postal address", required: true, max: 300, multiline: true, placeholder: "House, road, area, city, postcode, country" },
  { key: "officeHours", label: "Office hours", max: 120, placeholder: "Sun–Thu, 10am–6pm (Bangladesh time)" },
  { key: "tradeLicense", label: "Trade licence / registration number", hint: "Optional. Shown on the Contact page if filled in.", max: 80 },
  { key: "facebookUrl", label: "Facebook page", type: "url", max: 300, placeholder: "https://facebook.com/…" },
  { key: "linkedinUrl", label: "LinkedIn page", type: "url", max: 300, placeholder: "https://linkedin.com/company/…" },
];
const EMPTY = Object.fromEntries(FIELDS.map((f) => [f.key, ""]));

export default function AdminSiteInfo() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ loading: true, complete: false, error: "" });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/admin/site-info")
      .then((data) => { if (!ignore) { setForm({ ...EMPTY, ...data.info }); setStatus({ loading: false, complete: data.complete, error: "" }); } })
      .catch((err) => { if (!ignore) setStatus({ loading: false, complete: false, error: err.message }); });
    return () => { ignore = true; };
  }, []);

  const missing = FIELDS.filter((f) => f.required && !String(form[f.key]).trim()).map((f) => f.label.toLowerCase());

  async function save(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const data = await api("/admin/site-info", { method: "PUT", body: form });
      setForm({ ...EMPTY, ...data.info });
      setStatus((s) => ({ ...s, complete: data.complete }));
      clearSiteInfoCache(); // the footer and pages show the new details straight away
      setNotice(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold text-ink">Site &amp; contact info</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Shown on the <Link to="/contact" className="text-brand-text hover:underline">Contact page</Link>, in the footer, and in the{" "}
        <Link to="/privacy" className="text-brand-text hover:underline">Privacy Policy</Link>,{" "}
        <Link to="/terms" className="text-brand-text hover:underline">Terms</Link> and{" "}
        <Link to="/refund-policy" className="text-brand-text hover:underline">Refund Policy</Link>. Use your real details: SSLCommerz checks them before approving a live store.
      </p>

      {status.loading ? (
        <div className="mt-6 h-96 animate-pulse rounded-xl bg-line" aria-busy="true" />
      ) : status.error ? (
        <p role="alert" className="mt-6 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{status.error}</p>
      ) : (
        <form onSubmit={save} className="mt-6 space-y-5 rounded-xl border border-line bg-surface p-5" noValidate>
          {missing.length > 0 ? (
            <p className="flex items-start gap-2 rounded-lg bg-warm/40 px-3 py-2 text-sm text-ink">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              Still missing: {missing.join(", ")}. Until then, the pages say the details are coming soon.
            </p>
          ) : (
            <p className="flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
              <CheckCircle2 size={16} aria-hidden="true" /> {status.complete ? "Complete: these details are live on the site." : "All required details are filled in. Save to publish them."}
            </p>
          )}

          {FIELDS.map((f) => (
            <div key={f.key}>
              <label htmlFor={`site-${f.key}`} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {f.label} {f.required && <span className="normal-case text-danger-text">(required)</span>}
              </label>
              {f.multiline ? (
                <textarea id={`site-${f.key}`} rows={3} value={form[f.key]} maxLength={f.max} placeholder={f.placeholder}
                  onChange={(e) => setForm((cur) => ({ ...cur, [f.key]: e.target.value }))} className={`${inputClass} resize-y`} />
              ) : (
                <input id={`site-${f.key}`} type={f.type || "text"} value={form[f.key]} maxLength={f.max} placeholder={f.placeholder}
                  onChange={(e) => setForm((cur) => ({ ...cur, [f.key]: e.target.value }))} className={inputClass} />
              )}
              {f.hint && <p className="mt-1 text-xs text-ink-muted">{f.hint}</p>}
            </div>
          ))}

          {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}
          <div className="flex justify-end border-t border-line pt-4">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save details
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney } from "../lib/money";
import DraftUploadField from "./DraftUploadField";
import {
  documentTypeOptions,
  purposeOptions,
  serviceTypeOptions,
} from "../lib/documentOptions";

// Service type descriptions shown beneath each radio to help users choose.
const SERVICE_DESCRIPTIONS = {
  check:
    "We will review your draft and return a detailed feedback report with our standard checklist.",
  correction:
    "We will edit and polish your existing draft and return a corrected file.",
  make: "We will write a tailored draft from scratch based on your brief and target purpose.",
};

const inputCls =
  "w-full rounded-xl border border-line bg-page px-4 py-2.5 text-sm text-ink " +
  "placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40";

const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

export default function DocumentRequestForm({ onSuccess, onCancel, prefilledTemplateId = null, prefilledDocType = "", prefilledPurpose = "" }) {
  const [serviceType, setServiceType] = useState("check");
  const [documentType, setDocumentType] = useState(prefilledDocType || "cv");
  const [purpose, setPurpose] = useState(prefilledPurpose || "scholarship");
  const [title, setTitle] = useState("");
  const [targetOpportunity, setTargetOpportunity] = useState("");
  const [userNotes, setUserNotes] = useState("");
  const [targetDeadline, setTargetDeadline] = useState("");

  // File upload state (the upload itself is handled by DraftUploadField)
  const [uploadedFile, setUploadedFile] = useState(null); // { fileUrl, fileName, fileSize, fileType }
  const [uploading, setUploading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const navigate = useNavigate();

  // Prices set by admins (a service without a price is free). Shown for information only:
  // the server calculates the real amount when the request is submitted.
  const [prices, setPrices] = useState({});
  const [priority, setPriority] = useState("normal");
  useEffect(() => {
    let ignore = false;
    api("/pricing")
      .then((data) => { if (!ignore) setPrices(Object.fromEntries(data.prices.map((p) => [p.serviceType, p]))); })
      .catch(() => {}); // if prices cannot load, the server still calculates the correct amount
    return () => { ignore = true; };
  }, []);
  const price = prices[serviceType] || null;
  const surcharge = price?.urgentSurcharge || 0;
  const total = price ? price.amount + (priority === "urgent" ? surcharge : 0) : 0;

  // "check" and "correction" need a user file; "make" does not.
  const fileRequired = serviceType === "check" || serviceType === "correction";

  // When the user switches service type, clear any uploaded file if it's no longer needed.
  // Reset is done directly in the event handler rather than in an effect to avoid cascading renders.
  function changeServiceType(value) {
    setServiceType(value);
    const needsFile = value === "check" || value === "correction";
    if (!needsFile) setUploadedFile(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");

    if (!title.trim()) {
      setSubmitError("Please give your request a title.");
      return;
    }
    if (fileRequired && !uploadedFile) {
      setSubmitError("Please upload your document draft.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api("/document-requests", {
        method: "POST",
        body: {
          serviceType,
          documentType,
          purpose,
          title: title.trim(),
          targetOpportunity: targetOpportunity.trim(),
          templateId: prefilledTemplateId || null,
          userNotes: userNotes.trim(),
          userFile: uploadedFile || null,
          priority: surcharge > 0 ? priority : "normal",
          targetDeadline: targetDeadline
            ? new Date(targetDeadline).toISOString()
            : null,
        },
      });
      // A paid service goes straight to checkout; a free one just closes the form.
      if (data.order) navigate(`/checkout/${data.order._id}`);
      else onSuccess?.();
    } catch (err) {
      setSubmitError(err.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Service type picker */}
      <fieldset>
        <legend className={labelCls}>What do you need?</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {serviceTypeOptions.map((opt) => (
            <label
              key={opt.value}
              className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition ${
                serviceType === opt.value
                  ? "border-brand bg-brand-soft"
                  : "border-line bg-surface hover:border-brand/40"
              }`}
            >
              <input
                type="radio"
                name="serviceType"
                value={opt.value}
                checked={serviceType === opt.value}
                onChange={() => changeServiceType(opt.value)}
                className="sr-only"
              />
              <span className="text-sm font-semibold text-ink">{opt.label}</span>
              <span className="text-xs leading-5 text-ink-muted">
                {SERVICE_DESCRIPTIONS[opt.value]}
              </span>
              <span className="mt-1 text-xs font-semibold text-brand-text">
                {prices[opt.value] ? formatMoney(prices[opt.value].amount, prices[opt.value].currency) : "Free"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Document type + purpose */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dr-docType" className={labelCls}>Document type</label>
          <select
            id="dr-docType"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            className={inputCls}
          >
            {documentTypeOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dr-purpose" className={labelCls}>Purpose / Goal</label>
          <select
            id="dr-purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className={inputCls}
          >
            {purposeOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Title */}
      <div>
        <label htmlFor="dr-title" className={labelCls}>Request title <span aria-hidden>*</span></label>
        <input
          id="dr-title"
          type="text"
          required
          placeholder='e.g. "My Harvard SOP – Fall 2026"'
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          className={inputCls}
        />
      </div>

      {/* Target opportunity */}
      <div>
        <label htmlFor="dr-opp" className={labelCls}>
          Target opportunity <span className="text-ink-muted font-normal normal-case">(optional)</span>
        </label>
        <input
          id="dr-opp"
          type="text"
          placeholder="e.g. Chevening Scholarship 2026, Google SWE Internship…"
          value={targetOpportunity}
          onChange={(e) => setTargetOpportunity(e.target.value)}
          maxLength={200}
          className={inputCls}
        />
      </div>

      {/* File upload – only for check / correction */}
      {fileRequired && (
        <DraftUploadField
          label="Upload your draft"
          required
          value={uploadedFile}
          onChange={setUploadedFile}
          onUploadingChange={setUploading}
        />
      )}

      {/* Brief / instructions */}
      <div>
        <label htmlFor="dr-notes" className={labelCls}>
          {serviceType === "make"
            ? "Brief & background information"
            : "Additional notes for the reviewer"}{" "}
          <span className="text-ink-muted font-normal normal-case">(optional)</span>
        </label>
        <textarea
          id="dr-notes"
          rows={4}
          placeholder={
            serviceType === "make"
              ? "Tell us about your background, the programme you are applying to, your goals, word limit, tone, etc."
              : "Any specific concerns you have or areas you want us to focus on…"
          }
          value={userNotes}
          onChange={(e) => setUserNotes(e.target.value)}
          maxLength={2000}
          className={`${inputCls} resize-y`}
        />
        <p className="mt-1 text-right text-xs text-ink-muted">
          {userNotes.length} / 2 000
        </p>
      </div>

      {/* Deadline */}
      <div>
        <label htmlFor="dr-deadline" className={labelCls}>
          Your application deadline{" "}
          <span className="text-ink-muted font-normal normal-case">(optional — helps us prioritise)</span>
        </label>
        <input
          id="dr-deadline"
          type="date"
          value={targetDeadline}
          onChange={(e) => setTargetDeadline(e.target.value)}
          min={new Date().toISOString().slice(0, 10)}
          className={inputCls}
        />
      </div>

      {/* Urgent handling: only offered when an admin set a surcharge for this service */}
      {surcharge > 0 && (
        <fieldset>
          <legend className={labelCls}>Turnaround</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { value: "normal", label: "Standard", extra: "Included" },
              { value: "urgent", label: "Urgent", extra: `+ ${formatMoney(surcharge, price.currency)}` },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition ${
                  priority === opt.value ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-brand/40"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input type="radio" name="priority" value={opt.value} checked={priority === opt.value} onChange={() => setPriority(opt.value)} className="accent-brand" />
                  <span className="font-medium text-ink">{opt.label}</span>
                </span>
                <span className="text-xs text-ink-muted">{opt.extra}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* Cost summary for paid services */}
      {price && (
        <div className="flex items-center justify-between rounded-xl border border-line bg-page px-4 py-3 text-sm">
          <span className="text-ink-muted">Total to pay after submitting</span>
          <span className="text-base font-semibold tabular-nums text-ink">{formatMoney(total, price.currency)}</span>
        </div>
      )}

      {/* Error */}
      {submitError && (
        <p className="flex items-center gap-1.5 rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text" role="alert">
          <AlertCircle size={15} aria-hidden /> {submitError}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-xl border border-line px-5 py-2.5 text-sm font-medium text-ink hover:bg-line disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {submitting && <Loader2 size={15} className="animate-spin" aria-hidden />}
          {submitting ? "Submitting…" : price ? "Submit & continue to payment" : "Submit request"}
        </button>
      </div>
    </form>
  );
}

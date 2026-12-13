import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AlertCircle, BadgePercent, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney } from "../lib/money";
import { bestOffer, discountFor } from "../lib/offers";
import DraftUploadField from "./DraftUploadField";
import {
  documentTypeOptions,
  purposeOptions,
  serviceTypeOptions,
} from "../lib/documentOptions";
import { useLanguage } from "../context/LanguageContext";

// Each service's label and description (shown beneath each radio to help users choose)
// come from the dictionaries: service.check / form.desc.check, and so on.

const inputCls =
  "w-full rounded-xl border border-line bg-page px-4 py-2.5 text-sm text-ink " +
  "placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40";

const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

export default function DocumentRequestForm({ onSuccess, onCancel, prefilledTemplateId = null, prefilledDocType = "", prefilledPurpose = "", prefilledService = "" }) {
  const { t, n } = useLanguage();
  const [serviceType, setServiceType] = useState(serviceTypeOptions.some((o) => o.value === prefilledService) ? prefilledService : "check");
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
  const [offers, setOffers] = useState([]);
  const [priority, setPriority] = useState("normal");
  useEffect(() => {
    let ignore = false;
    api("/pricing")
      .then((data) => {
        if (ignore) return;
        setPrices(Object.fromEntries(data.prices.map((p) => [p.serviceType, p])));
        setOffers(data.offers || []);
      })
      .catch(() => {}); // if prices cannot load, the server still calculates the correct amount
    return () => { ignore = true; };
  }, []);
  const price = prices[serviceType] || null;
  const surcharge = price?.urgentSurcharge || 0;
  const fullTotal = price ? price.amount + (priority === "urgent" ? surcharge : 0) : 0;
  const offer = price ? bestOffer(offers, serviceType) : null;
  const discount = discountFor(fullTotal, offer);
  const total = fullTotal - discount;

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
      setSubmitError(t("form.titleRequired"));
      return;
    }
    if (fileRequired && !uploadedFile) {
      setSubmitError(t("form.fileRequired"));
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
      setSubmitError(err.message || t("form.failed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Service type picker */}
      <fieldset>
        <legend className={labelCls}>{t("form.need")}</legend>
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
              <span className="text-sm font-semibold text-ink">{t(`service.${opt.value}`)}</span>
              <span className="text-xs leading-5 text-ink-muted">
                {t(`form.desc.${opt.value}`)}
              </span>
              <span className="mt-1 text-xs font-semibold text-brand-text">
                {prices[opt.value] ? (() => {
                  const p = prices[opt.value];
                  const off = discountFor(p.amount, bestOffer(offers, opt.value));
                  return off > 0 ? (
                    <>
                      <span className="mr-1.5 font-normal text-ink-muted line-through"><span className="sr-only">{t("offers.was")} </span>{formatMoney(p.amount, p.currency)}</span>
                      {formatMoney(p.amount - off, p.currency)}
                    </>
                  ) : formatMoney(p.amount, p.currency);
                })() : t("form.free")}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Document type + purpose */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dr-docType" className={labelCls}>{t("form.docType")}</label>
          <select
            id="dr-docType"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            className={inputCls}
          >
            {documentTypeOptions.map((o) => (
              <option key={o.value} value={o.value}>{t(`docType.${o.value}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dr-purpose" className={labelCls}>{t("form.purpose")}</label>
          <select
            id="dr-purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className={inputCls}
          >
            {purposeOptions.map((o) => (
              <option key={o.value} value={o.value}>{t(`purpose.${o.value}`)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Title */}
      <div>
        <label htmlFor="dr-title" className={labelCls}>{t("form.title")} <span aria-hidden>*</span></label>
        <input
          id="dr-title"
          type="text"
          required
          placeholder={t("form.titlePlaceholder")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          className={inputCls}
        />
      </div>

      {/* Target opportunity */}
      <div>
        <label htmlFor="dr-opp" className={labelCls}>
          {t("form.target")} <span className="text-ink-muted font-normal normal-case">{t("form.optional")}</span>
        </label>
        <input
          id="dr-opp"
          type="text"
          placeholder={t("form.targetPlaceholder")}
          value={targetOpportunity}
          onChange={(e) => setTargetOpportunity(e.target.value)}
          maxLength={200}
          className={inputCls}
        />
      </div>

      {/* File upload – only for check / correction */}
      {fileRequired && (
        <DraftUploadField
          label={t("form.upload")}
          required
          value={uploadedFile}
          onChange={setUploadedFile}
          onUploadingChange={setUploading}
        />
      )}

      {/* Brief / instructions */}
      <div>
        <label htmlFor="dr-notes" className={labelCls}>
          {serviceType === "make" ? t("form.brief") : t("form.notes")}{" "}
          <span className="text-ink-muted font-normal normal-case">{t("form.optional")}</span>
        </label>
        <textarea
          id="dr-notes"
          rows={4}
          placeholder={
            serviceType === "make" ? t("form.briefPlaceholder") : t("form.notesPlaceholder")
          }
          value={userNotes}
          onChange={(e) => setUserNotes(e.target.value)}
          maxLength={2000}
          className={`${inputCls} resize-y`}
        />
        <p className="mt-1 text-right text-xs text-ink-muted">
          {n(userNotes.length)} / {n(2000)}
        </p>
      </div>

      {/* Deadline */}
      <div>
        <label htmlFor="dr-deadline" className={labelCls}>
          {t("form.deadline")}{" "}
          <span className="text-ink-muted font-normal normal-case">{t("form.deadlineHint")}</span>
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
          <legend className={labelCls}>{t("form.turnaround")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { value: "normal", label: t("form.standard"), extra: t("form.included") },
              { value: "urgent", label: t("form.urgent"), extra: `+ ${formatMoney(surcharge, price.currency)}` },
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
          <span className="text-ink-muted">
            {t("form.total")}
            {discount > 0 && (
              <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-brand-text">
                <BadgePercent size={13} aria-hidden="true" /> {t("offers.formNote", { title: offer.title, percent: n(offer.percentOff) })}
              </span>
            )}
          </span>
          <span className="text-right">
            {discount > 0 && (
              <span className="block text-xs tabular-nums text-ink-muted line-through">
                <span className="sr-only">{t("offers.was")} </span>{formatMoney(fullTotal, price.currency)}
              </span>
            )}
            <span className="text-base font-semibold tabular-nums text-ink">{formatMoney(total, price.currency)}</span>
          </span>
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
            {t("common.cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {submitting && <Loader2 size={15} className="animate-spin" aria-hidden />}
          {submitting ? t("form.submitting") : price ? t("form.submitPay") : t("form.submit")}
        </button>
      </div>
    </form>
  );
}

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Download, FilePlus2, FileSearch, FileText, Hourglass, Inbox, Loader2, Lock,
  MessageSquare, PenLine, Plus, Send, Tag, Trash2, X,
} from "lucide-react";
import { api } from "../lib/api";
import { requestFilePath } from "../lib/downloadFile";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import DraftUploadField from "../components/DraftUploadField";
import ProtectedDownload from "../components/ProtectedDownload";
import ViewFileButton from "../components/FileViewer";
import TemplateLibrary from "../components/TemplateLibrary";
import { requestStatusTone, serviceTypeTone } from "../lib/documentOptions";
import { useLanguage } from "../context/LanguageContext";

// The request form is loaded only when someone opens it.
const DocumentRequestForm = lazy(() => import("../components/DocumentRequestForm"));

const PAGE_SIZE = 10;

// ─── tiny helpers ───────────────────────────────────────────────────────────

// The target deadline with a short warning, in the chosen language: "12 Dec (in 3d ⚠)".
const fmtDeadline = (iso, { t, n, lang }) => {
  if (!iso) return null;
  const d = new Date(iso);
  const diff = Math.ceil((d - Date.now()) / 86_400_000);
  const label = d.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });
  if (diff < 0) return t("studio.past", { date: label });
  if (diff === 0) return t("studio.today", { date: label });
  if (diff <= 7) return t("studio.inDays", { date: label, n: n(diff) });
  return label;
};

const sectionLabel = "text-xs font-semibold uppercase tracking-wide text-ink-muted";

// Payment state of a paid service ("not-required" = free, so no badge).
const PAYMENT_BADGES = {
  unpaid: { label: "studio.awaitingPayment", tone: "warm" },
  paid: { label: "studio.paid", tone: "brand" },
  refunded: { label: "studio.refunded", tone: "muted" },
};

// ─── Reply form (shown when the team asks for more information) ─────────────

function ReplyForm({ requestId, onSent }) {
  const { t, n } = useLanguage();
  const [message, setMessage] = useState("");
  const [newFile, setNewFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (message.trim().length < 2) {
      setError(t("studio.replyRequired"));
      return;
    }
    setSending(true);
    try {
      await api(`/document-requests/${requestId}/reply`, {
        method: "POST",
        body: { message: message.trim(), userFile: newFile },
      });
      onSent();
    } catch (err) {
      setError(err.message || t("studio.replyFailed"));
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-danger/30 bg-danger-bg p-4">
      <p className="text-sm font-medium text-danger-text">
        {t("studio.replyIntro")}
      </p>
      <div>
        <label htmlFor={`reply-${requestId}`} className={`${sectionLabel} mb-1.5 block`}>{t("studio.yourReply")}</label>
        <textarea
          id={`reply-${requestId}`}
          rows={3}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("studio.replyPlaceholder")}
          className="w-full resize-y rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40"
        />
        <p className="mt-1 text-right text-xs text-ink-muted">{n(message.length)} / {n(2000)}</p>
      </div>
      <DraftUploadField
        label={t("studio.updatedDraft")}
        value={newFile}
        onChange={setNewFile}
        onUploadingChange={setUploading}
      />
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={sending || uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {sending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
          {sending ? t("studio.sending") : t("studio.sendReply")}
        </button>
      </div>
    </form>
  );
}

// ─── One request card ───────────────────────────────────────────────────────

function RequestCard({ req, onCancel, onReload }) {
  const lang = useLanguage();
  const { t, n, date } = lang;
  const [isOpen, setIsOpen] = useState(req.status === "needs-info"); // open by default when action is needed
  const hasChecklist = Array.isArray(req.checklist) && req.checklist.length > 0;
  const hasFeedback = Boolean(req.adminFeedback);
  const hasCorrectedFile = Boolean(req.correctedFile?.fileUrl);
  const replies = Array.isArray(req.replies) ? req.replies : [];
  // The finished document of a paid service unlocks after payment (the server enforces this too).
  const fileLocked = ["unpaid", "refunded"].includes(req.paymentStatus);

  return (
    <li className="rounded-2xl border border-line bg-surface">
      {/* Row header */}
      <div className="flex flex-wrap items-start gap-3 p-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <FileText size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={serviceTypeTone[req.serviceType] || "muted"}>
              {t(`service.${req.serviceType}`)}
            </Badge>
            <Badge tone={requestStatusTone[req.status] || "muted"}>
              {t(`reqStatus.${req.status}`)}
            </Badge>
            {req.priority === "urgent" && <Badge tone="danger">{t("studio.urgent")}</Badge>}
            {PAYMENT_BADGES[req.paymentStatus] && (
              <Badge tone={PAYMENT_BADGES[req.paymentStatus].tone}>{t(PAYMENT_BADGES[req.paymentStatus].label)}</Badge>
            )}
          </div>
          <h3 className="mt-1 text-sm font-semibold text-ink">{req.title}</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {t(`docType.${req.documentType}`)}
            {req.purpose && ` · ${t(`purpose.${req.purpose}`)}`}
            {req.targetOpportunity && ` · ${req.targetOpportunity}`}
            {req.targetDeadline && t("studio.deadlineOn", { date: fmtDeadline(req.targetDeadline, lang) })}
            {t("studio.submittedOn", { date: date(req.createdAt) })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {req.status === "pending" && (
            <button
              onClick={() => onCancel(req._id)}
              aria-label={t("studio.cancelRequest", { title: req.title })}
              className="rounded-lg p-1.5 text-ink-muted hover:bg-danger-bg hover:text-danger-text"
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-controls={`request-${req._id}`}
            aria-label={isOpen ? t("apps.hideDetails") : t("apps.showDetails")}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-line"
          >
            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* Payment needed before the team starts (paid services only) */}
      {req.paymentStatus === "unpaid" && (
        <div className="mx-5 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warm bg-warm/30 px-4 py-2.5 text-sm text-ink">
          <span>{t("studio.payFirst")}</span>
          <Link to="/orders" className="rounded-lg bg-brand px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">{t("dash.payNow")}</Link>
        </div>
      )}

      {/* Details */}
      {isOpen && (
        <div id={`request-${req._id}`} className="space-y-4 border-t border-line px-5 pb-5 pt-4">
          {req.userNotes && (
            <div>
              <p className={sectionLabel}>{t("studio.brief")}</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">{req.userNotes}</p>
            </div>
          )}

          {req.userFile?.fileUrl && (
            <div>
              <p className={sectionLabel}>{t("studio.draft")}</p>
              <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
                <ProtectedDownload
                  apiPath={requestFilePath(req._id, "draft")}
                  fileName={req.userFile.fileName}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline"
                >
                  <Download size={14} aria-hidden="true" />
                  {req.userFile.fileName || t("studio.downloadDraft")}
                </ProtectedDownload>
                <ViewFileButton
                  apiPath={requestFilePath(req._id, "draft")}
                  fileName={req.userFile.fileName}
                  fileType={req.userFile.fileType}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline"
                />
              </div>
            </div>
          )}

          {req.score != null && (
            <div>
              <p className={sectionLabel}>{t("studio.score")}</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="presentation">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${req.score}%` }} />
                </div>
                <span className="text-sm font-semibold text-ink">{n(req.score)}/{n(100)}</span>
              </div>
            </div>
          )}

          {hasChecklist && (
            <div>
              <p className={sectionLabel}>{t("studio.checklist")}</p>
              <ul className="mt-2 space-y-1.5">
                {req.checklist.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <CheckCircle2
                      size={15}
                      className={`mt-0.5 shrink-0 ${item.passed ? "text-brand-text" : "text-ink-muted opacity-40"}`}
                      aria-hidden="true"
                    />
                    <span className={item.passed ? "text-ink" : "text-ink-muted"}>
                      <span className="sr-only">{item.passed ? t("studio.passed") : t("studio.needsWork")}</span>
                      {item.label}
                      {item.note && <span className="ml-1 text-xs text-ink-muted">— {item.note}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasFeedback && (
            <div>
              <p className={sectionLabel}>{t("studio.feedback")}</p>
              <p className="mt-1 whitespace-pre-line rounded-xl bg-page p-4 text-sm leading-6 text-ink">{req.adminFeedback}</p>
            </div>
          )}

          {replies.length > 0 && (
            <div>
              <p className={sectionLabel}>{t("studio.replies")}</p>
              <ul className="mt-2 space-y-2">
                {replies.map((reply, idx) => (
                  <li key={idx} className="rounded-xl border border-line bg-page p-3 text-sm">
                    <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <MessageSquare size={12} aria-hidden="true" />
                      {reply.createdAt ? date(reply.createdAt) : t("studio.sent")}
                      {reply.replacedFile && t("studio.newDraft")}
                    </p>
                    <p className="mt-1 whitespace-pre-line leading-6 text-ink">{reply.message}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasCorrectedFile && (
            <div className="rounded-xl border border-brand/30 bg-brand-soft p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-text">
                {req.serviceType === "make" ? t("studio.createdReady") : t("studio.correctedReady")}
              </p>
              {fileLocked ? (
                <p className="mt-2 flex items-center gap-2 text-sm text-ink">
                  <Lock size={14} aria-hidden="true" />
                  {req.paymentStatus === "refunded"
                    ? t("studio.refundedFile")
                    : <>{t("studio.payToDownload")} <Link to="/orders" className="font-semibold text-brand-text hover:underline">{t("dash.payNow")}</Link></>}
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap items-start gap-2">
                  <ViewFileButton
                    apiPath={requestFilePath(req._id, "corrected")}
                    fileName={req.correctedFile.fileName}
                    fileType={req.correctedFile.fileType}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                  />
                  <ProtectedDownload
                    apiPath={requestFilePath(req._id, "corrected")}
                    fileName={req.correctedFile.fileName}
                    className="inline-flex items-center gap-2 rounded-lg border border-brand-text px-4 py-2 text-sm font-semibold text-brand-text hover:bg-surface"
                  >
                    <Download size={14} aria-hidden="true" /> {t("studio.downloadDocument")}
                  </ProtectedDownload>
                </div>
              )}
            </div>
          )}

          {req.status === "needs-info" ? (
            <ReplyForm requestId={req._id} onSent={onReload} />
          ) : (
            !hasFeedback && !hasCorrectedFile && (
              <p className="text-sm text-ink-muted">
                {req.status === "completed" ? t("studio.completed") : t("studio.working")}
              </p>
            )
          )}
        </div>
      )}
    </li>
  );
}

// ─── My Requests tab ────────────────────────────────────────────────────────

// The groups at the top of "My Requests" (counted by the server; each one is also a filter).
const VIEWS = [
  { id: "", label: "studio.viewAll", icon: Inbox },
  { id: "action", label: "studio.viewAction", icon: AlertCircle },
  { id: "progress", label: "studio.viewProgress", icon: Hourglass },
  { id: "ready", label: "studio.viewReady", icon: CheckCircle2 },
];

function MyRequestsTab({ reloadKey, onReload, onNew }) {
  const { t, n } = useLanguage();
  const [page, setPage] = useState(1);
  const [view, setView] = useState("");
  // The answer remembers which load it belongs to ("reloadKey:view:page"), so changing the page,
  // the filter or reloading shows the skeleton until the matching answer arrives.
  const loadKey = `${reloadKey}:${view}:${page}`;
  const [result, setResult] = useState({ key: "", requests: null, total: 0, summary: null, error: "" });
  const [cancelId, setCancelId] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (view) params.set("view", view);
    api(`/document-requests?${params}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, requests: data.requests, total: data.total, summary: data.summary || null, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, requests: null, total: 0, summary: r.summary, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, page, view]);

  const loading = result.key !== loadKey;
  const requests = useMemo(() => result.requests || [], [result.requests]);

  async function confirmCancel() {
    setCancelError("");
    setCancelling(true);
    try {
      await api(`/document-requests/${cancelId}`, { method: "DELETE" });
      onReload();
    } catch (err) {
      setCancelError(err.message || t("studio.cancelFailed"));
    }
    setCancelling(false);
    setCancelId(null);
  }

  let content;
  if (loading) {
    content = (
      <ul className="mt-6 space-y-3" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="h-24 animate-pulse rounded-2xl bg-line" />
        ))}
      </ul>
    );
  } else if (result.error) {
    content = (
      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text" role="alert">
        <span>{result.error}</span>
        <button onClick={onReload} className="font-semibold underline">{t("common.tryAgain")}</button>
      </div>
    );
  } else if (requests.length === 0 && view) {
    content = (
      <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
        <p className="text-sm text-ink-muted">{t(`studio.empty.${view}`)}</p>
        <button onClick={() => { setView(""); setPage(1); }} className="mt-3 text-sm font-semibold text-brand-text hover:underline">{t("studio.showAll")}</button>
      </div>
    );
  } else if (requests.length === 0) {
    content = (
      <div className="animate-fade-in mt-8 rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
          <FileText size={26} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">{t("studio.noRequests")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          {t("studio.noRequestsBefore")} <strong>"{t("studio.requestReview")}"</strong> {t("studio.noRequestsMiddle")} <strong>{t("studio.newRequest")}</strong>{" "}
          {t("studio.noRequestsAfter")}
        </p>
        <ol className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <li key={i} className="flex items-start gap-3 rounded-xl bg-page p-3 text-sm text-ink">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i)}</span>
              {t(`studio.step${i}`)}
            </li>
          ))}
        </ol>
        <button onClick={onNew} className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} aria-hidden="true" /> {t("studio.newRequest")}
        </button>
      </div>
    );
  } else {
    content = (
      <>
        {/* Heard by screen readers only: gives the request cards (h3) a section heading */}
        <h2 className="sr-only">{t("studio.listHeading")}</h2>
        <ul className="mt-4 space-y-3">
          {requests.map((req) => (
            <RequestCard key={req._id} req={req} onCancel={setCancelId} onReload={onReload} />
          ))}
        </ul>
        {result.total > PAGE_SIZE && (
          <div className="mt-6 flex justify-center gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-line px-4 py-2 text-sm text-ink hover:bg-line disabled:opacity-40"
            >
              {t("explore.previous")}
            </button>
            <button
              disabled={page * PAGE_SIZE >= result.total}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-line px-4 py-2 text-sm text-ink hover:bg-line disabled:opacity-40"
            >
              {t("explore.next")}
            </button>
          </div>
        )}
      </>
    );
  }

  const summary = result.summary;
  return (
    <>
      {summary && summary.all > 0 && (
        <div role="group" aria-label={t("studio.filterLabel")} className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {VIEWS.map(({ id, label, icon: Icon }) => {
            const count = id ? summary[id] : summary.all;
            const active = view === id;
            const urgent = id === "action" && count > 0;
            return (
              <button
                key={id || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => { setView(id); setPage(1); }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                  active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-brand-text"
                }`}
              >
                <Icon size={18} aria-hidden="true" className={urgent ? "text-danger-text" : "text-brand-text"} />
                <span className="min-w-0">
                  <span className={`block text-xl font-semibold tabular-nums ${urgent ? "text-danger-text" : "text-ink"}`}>{n(count)}</span>
                  <span className="block text-xs text-ink-muted">{t(label)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {cancelError && (
        <p className="mt-4 rounded-lg bg-danger-bg px-4 py-2 text-sm text-danger-text" role="alert">{cancelError}</p>
      )}
      {content}
      <ConfirmDialog
        open={Boolean(cancelId)}
        title={t("studio.cancelTitle")}
        message={t("studio.cancelText")}
        confirmLabel={t("studio.cancelYes")}
        danger
        busy={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelId(null)}
      />
    </>
  );
}

// ─── New request dialog (native <dialog>: Escape closes it, focus stays inside) ──

function RequestDialog({ open, template, service, onClose, onSuccess }) {
  const ref = useRef(null);
  const { t } = useLanguage();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="request-dialog-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      {open && (
        <>
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div>
              <h2 id="request-dialog-title" className="text-base font-semibold text-ink">{t("studio.dialogTitle")}</h2>
              {template && (
                <p className="mt-0.5 text-xs text-ink-muted">{t("studio.basedOn")} <strong>{template.title}</strong></p>
              )}
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-ink-muted hover:bg-line" aria-label={t("apps.close")}>
              <X size={18} />
            </button>
          </div>
          <div className="px-6 pb-6 pt-5">
            <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line" />}>
              <DocumentRequestForm
                prefilledTemplateId={template?._id || null}
                prefilledDocType={template?.documentType || ""}
                prefilledPurpose={template?.purpose || ""}
                prefilledService={service}
                onSuccess={onSuccess}
                onCancel={onClose}
              />
            </Suspense>
          </div>
        </>
      )}
    </dialog>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

const TABS = [
  { id: "my-requests", label: "studio.tabRequests" },
  { id: "templates", label: "studio.tabTemplates" },
];

export default function DocumentStudioPage() {
  const { t } = useLanguage();
  // The Studio is about the person's own requests, so it opens on "My requests" (Phase 1, task 9);
  // "?tab=templates" opens the templates to start a request from.
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") === "templates" ? "templates" : "my-requests");
  const [reloadKey, setReloadKey] = useState(0);
  // "?service=check" (from the Pricing page) opens the request form with that service chosen.
  const startService = ["check", "correction", "make"].includes(searchParams.get("service")) ? searchParams.get("service") : "";
  const [formOpen, setFormOpen] = useState(Boolean(startService));
  const [service, setService] = useState(startService);
  const [template, setTemplate] = useState(null); // template the request is based on, if any

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  function openForm(doc = null) {
    setTemplate(doc);
    setService("");
    setFormOpen(true);
  }

  function handleFormSuccess() {
    setFormOpen(false);
    setTemplate(null);
    setActiveTab("my-requests");
    reload();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <FileText size={15} aria-hidden="true" /> {t("studio.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("studio.heading")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("studio.intro")}</p>
          <ul aria-label={t("studio.servicesLabel")} className="mt-5 flex flex-wrap gap-2">
            {[[FileSearch, "service.check"], [PenLine, "service.correction"], [FilePlus2, "service.make"]].map(([Icon, key]) => (
              <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                <Icon size={14} aria-hidden="true" /> {t(key)}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => openForm()}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#5B3E96] shadow-sm hover:bg-white/90"
            >
              <Plus size={16} aria-hidden="true" /> {t("studio.newRequest")}
            </button>
            <Link to="/pricing" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-white underline-offset-4 hover:underline">
              <Tag size={15} aria-hidden="true" /> {t("studio.seePrices")}
            </Link>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div role="tablist" aria-label={t("studio.sections")} className="mt-8 flex w-fit gap-1 rounded-xl bg-line p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-5 py-2 text-sm font-medium transition ${
              activeTab === tab.id ? "bg-surface text-ink shadow-sm" : "text-ink hover:text-brand-text"
            }`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
        {activeTab === "templates" ? (
          <TemplateLibrary
            renderExtraAction={(doc) => (
              <button
                onClick={() => openForm(doc)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-hover"
              >
                <Plus size={14} aria-hidden="true" /> {t("studio.requestReview")}
              </button>
            )}
          />
        ) : (
          <MyRequestsTab reloadKey={reloadKey} onReload={reload} onNew={() => openForm()} />
        )}
      </div>

      <RequestDialog
        open={formOpen}
        template={template}
        service={service}
        onClose={() => setFormOpen(false)}
        onSuccess={handleFormSuccess}
      />
    </div>
  );
}

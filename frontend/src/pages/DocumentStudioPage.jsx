import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api, assetUrl } from "../lib/api";
import { requestFilePath } from "../lib/downloadFile";
import ProtectedDownload from "../components/ProtectedDownload";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { fileFormatLabel, formatFileSize } from "../lib/formatFile";
import {
  documentTypeLabels,
  documentTypeOptions,
  purposeLabels,
  purposeOptions,
  requestStatusLabels,
  requestStatusTone,
  serviceTypeLabels,
  serviceTypeTone,
} from "../lib/documentOptions";

// DocumentRequestForm is loaded lazily — it brings in the XHR upload helper.
const DocumentRequestForm = lazy(() => import("../components/DocumentRequestForm"));

// ─── tiny helpers ───────────────────────────────────────────────────────────

const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const fmtDeadline = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  const diff = Math.ceil((d - Date.now()) / 86_400_000);
  const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (diff < 0) return `${label} (past)`;
  if (diff === 0) return `${label} (today!)`;
  if (diff <= 7) return `${label} (in ${diff}d ⚠)`;
  return label;
};

const statusToneCls = {
  brand: "bg-brand-soft text-brand-text",
  warm: "bg-warm text-[#282333]",
  muted: "bg-line text-ink-muted",
  danger: "bg-danger-bg text-danger-text",
};

function Badge({ tone = "muted", children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusToneCls[tone] || statusToneCls.muted}`}
    >
      {children}
    </span>
  );
}

function ConfirmDeleteDialog({ onConfirm, onCancel }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl">
        <h2 id="confirm-delete-title" className="text-base font-semibold text-ink">
          Cancel request?
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          This action cannot be undone. Only pending requests can be cancelled.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-line"
          >
            Keep it
          </button>
          <button
            onClick={onConfirm}
            className="rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Yes, cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── My Requests tab ────────────────────────────────────────────────────────

function MyRequestsTab({ reloadKey, onReload }) {
  const [result, setResult] = useState({ key: -1, requests: null, total: 0, error: "" });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState({});
  const [deleting, setDeleting] = useState(null); // id being confirmed
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let ignore = false;
    api(`/document-requests?page=${page}&limit=10`)
      .then((data) => {
        if (!ignore)
          setResult({ key: reloadKey, requests: data.requests, total: data.total, error: "" });
      })
      .catch((err) => {
        if (!ignore) setResult({ key: reloadKey, requests: null, total: 0, error: err.message });
      });
    return () => { ignore = true; };
  }, [reloadKey, page]);

  const loading = result.key !== reloadKey;
  const requests = useMemo(() => result.requests || [], [result.requests]);

  function toggleExpand(id) {
    setExpanded((c) => ({ ...c, [id]: !c[id] }));
  }

  async function handleDelete(id) {
    setDeleteError("");
    try {
      await api(`/document-requests/${id}`, { method: "DELETE" });
      setDeleting(null);
      onReload();
    } catch (err) {
      setDeleteError(err.message || "Could not cancel request.");
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <ul className="space-y-3 mt-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="h-24 animate-pulse rounded-2xl bg-line" />
        ))}
      </ul>
    );
  }

  if (result.error) {
    return (
      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text" role="alert">
        <span>{result.error}</span>
        <button onClick={onReload} className="font-semibold underline">Retry</button>
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
        <Clock size={28} className="mx-auto text-ink-muted" aria-hidden />
        <h2 className="mt-3 text-base font-semibold text-ink">No requests yet</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
          Browse the template library and hit{" "}
          <strong>"Request a Review"</strong> on any template, or use the button above to get
          started.
        </p>
      </div>
    );
  }

  return (
    <>
      {deleteError && (
        <p className="mt-4 rounded-lg bg-danger-bg px-4 py-2 text-sm text-danger-text" role="alert">
          {deleteError}
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {requests.map((req) => {
          const isOpen = Boolean(expanded[req._id]);
          const hasChecklist = Array.isArray(req.checklist) && req.checklist.length > 0;
          const hasFeedback = Boolean(req.adminFeedback);
          const hasCorrectedFile = Boolean(req.correctedFile?.fileUrl);

          return (
            <li
              key={req._id}
              className="rounded-2xl border border-line bg-surface"
            >
              {/* Row header */}
              <div className="flex flex-wrap items-start gap-3 p-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                  <FileText size={18} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={serviceTypeTone[req.serviceType] || "muted"}>
                      {serviceTypeLabels[req.serviceType] || req.serviceType}
                    </Badge>
                    <Badge tone={requestStatusTone[req.status] || "muted"}>
                      {requestStatusLabels[req.status] || req.status}
                    </Badge>
                    {req.priority === "urgent" && (
                      <Badge tone="danger">Urgent</Badge>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-ink">{req.title}</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {documentTypeLabels[req.documentType] || req.documentType}
                    {req.purpose && ` · ${purposeLabels[req.purpose] || req.purpose}`}
                    {req.targetOpportunity && ` · ${req.targetOpportunity}`}
                    {req.targetDeadline && ` · Deadline: ${fmtDeadline(req.targetDeadline)}`}
                    {` · Submitted ${fmtDate(req.createdAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {/* Cancel — only for pending */}
                  {req.status === "pending" && (
                    <button
                      onClick={() => setDeleting(req._id)}
                      aria-label="Cancel request"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                  <button
                    onClick={() => toggleExpand(req._id)}
                    aria-expanded={isOpen}
                    aria-label={isOpen ? "Collapse details" : "Expand details"}
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-line"
                  >
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>

              {/* Expanded detail panel */}
              {isOpen && (
                <div className="border-t border-line px-5 pb-5 pt-4 space-y-4">
                  {/* User notes */}
                  {req.userNotes && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Your brief</p>
                      <p className="mt-1 text-sm leading-6 text-ink whitespace-pre-line">{req.userNotes}</p>
                    </div>
                  )}

                  {/* Uploaded draft */}
                  {req.userFile?.fileUrl && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Your uploaded draft</p>
                      <ProtectedDownload
                        apiPath={requestFilePath(req._id, "draft")}
                        fileName={req.userFile.fileName}
                        className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline"
                      >
                        <Download size={14} aria-hidden />
                        {req.userFile.fileName || "Download draft"}
                      </ProtectedDownload>
                    </div>
                  )}

                  {/* Score */}
                  {req.score != null && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Score</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                          <div
                            className="h-full rounded-full bg-brand transition-all"
                            style={{ width: `${req.score}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold text-ink">{req.score}/100</span>
                      </div>
                    </div>
                  )}

                  {/* Checklist */}
                  {hasChecklist && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Review checklist</p>
                      <ul className="mt-2 space-y-1.5">
                        {req.checklist.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm">
                            <CheckCircle2
                              size={15}
                              className={`mt-0.5 shrink-0 ${item.passed ? "text-brand-text" : "text-ink-muted opacity-40"}`}
                              aria-hidden
                            />
                            <span className={item.passed ? "text-ink" : "text-ink-muted"}>
                              {item.label}
                              {item.note && (
                                <span className="ml-1 text-xs text-ink-muted">— {item.note}</span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Admin feedback */}
                  {hasFeedback && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Expert feedback</p>
                      <p className="mt-1 rounded-xl bg-page p-4 text-sm leading-6 text-ink whitespace-pre-line">
                        {req.adminFeedback}
                      </p>
                    </div>
                  )}

                  {/* Corrected / created file download */}
                  {hasCorrectedFile && (
                    <div className="rounded-xl border border-brand/30 bg-brand-soft p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-brand-text">
                        {req.serviceType === "make" ? "Your created document is ready" : "Corrected document ready"}
                      </p>
                      <ProtectedDownload
                        apiPath={requestFilePath(req._id, "corrected")}
                        fileName={req.correctedFile.fileName}
                        className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                      >
                        <Download size={14} aria-hidden /> Download document
                      </ProtectedDownload>
                    </div>
                  )}

                  {/* Waiting state */}
                  {!hasFeedback && !hasCorrectedFile && req.status !== "needs-info" && (
                    <p className="text-sm text-ink-muted">
                      {req.status === "completed"
                        ? "Review completed."
                        : "Our team is working on your request. We'll update this page when done."}
                    </p>
                  )}
                  {req.status === "needs-info" && (
                    <div className="rounded-xl border border-danger/30 bg-danger-bg p-4">
                      <p className="text-sm font-medium text-danger-text">
                        Our team needs more information. Please check the feedback above and reply via
                        our support channel.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Pagination */}
      {result.total > 10 && (
        <div className="mt-6 flex justify-center gap-2">
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-line px-4 py-2 text-sm text-ink disabled:opacity-40 hover:bg-line"
          >
            Previous
          </button>
          <button
            disabled={page * 10 >= result.total}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-line px-4 py-2 text-sm text-ink disabled:opacity-40 hover:bg-line"
          >
            Next
          </button>
        </div>
      )}

      {deleting && (
        <ConfirmDeleteDialog
          onConfirm={() => handleDelete(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

// ─── Template Library tab (enhanced) ────────────────────────────────────────

function TemplateLibraryTab({ onRequestFromTemplate }) {
  const [reloadKey] = useState(0);
  const [purpose, setPurpose] = useState("");
  const [docType, setDocType] = useState("");
  const [openChecklist, setOpenChecklist] = useState({});
  const [result, setResult] = useState({ key: -1, documents: null, error: "" });

  useEffect(() => {
    let ignore = false;
    api("/documents")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, documents: data.documents, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, documents: null, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const loading = result.key !== reloadKey;
  const documents = useMemo(() => result.documents || [], [result.documents]);

  const availablePurposes = useMemo(() => {
    const present = new Set(documents.map((d) => d.purpose).filter(Boolean));
    return purposeOptions.filter((o) => present.has(o.value));
  }, [documents]);

  const availableTypes = useMemo(() => {
    const present = new Set(documents.map((d) => d.documentType).filter(Boolean));
    return documentTypeOptions.filter((o) => present.has(o.value));
  }, [documents]);

  const shown = useMemo(
    () => documents.filter((d) => (!purpose || d.purpose === purpose) && (!docType || d.documentType === docType)),
    [documents, purpose, docType]
  );

  if (loading) {
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-48 animate-pulse rounded-2xl bg-line" />
        ))}
      </div>
    );
  }

  if (result.error) {
    return (
      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text" role="alert">
        <span>{result.error}</span>
      </div>
    );
  }

  const chipBase = "rounded-full border px-3 py-1 text-sm font-medium transition";
  const chipActive = "border-brand bg-brand-soft text-brand-text";
  const chipInactive = "border-line bg-surface text-ink-muted hover:border-brand/40 hover:text-ink";

  return (
    <>
      {/* Filters */}
      {availablePurposes.length > 1 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">By purpose</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setPurpose("")} className={`${chipBase} ${!purpose ? chipActive : chipInactive}`}>All</button>
            {availablePurposes.map((o) => (
              <button key={o.value} onClick={() => setPurpose(o.value)} className={`${chipBase} ${purpose === o.value ? chipActive : chipInactive}`}>{o.label}</button>
            ))}
          </div>
        </div>
      )}
      {availableTypes.length > 1 && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">By document type</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setDocType("")} className={`${chipBase} ${!docType ? chipActive : chipInactive}`}>All types</button>
            {availableTypes.map((o) => (
              <button key={o.value} onClick={() => setDocType(o.value)} className={`${chipBase} ${docType === o.value ? chipActive : chipInactive}`}>{o.label}</button>
            ))}
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="mt-6 text-sm text-ink-muted">
          No templates match the selected filters.{" "}
          <button onClick={() => { setPurpose(""); setDocType(""); }} className="font-semibold text-brand-text hover:underline">Clear filters</button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {shown.map((doc) => {
            const hasGuidelines = Array.isArray(doc.guidelines) && doc.guidelines.length > 0;
            const isExpanded = Boolean(openChecklist[doc._id]);
            return (
              <li key={doc._id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <FileText size={19} aria-hidden />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {doc.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warm px-2.5 py-0.5 text-[11px] font-medium text-[#282333]">
                        <Sparkles size={10} aria-hidden /> Starter
                      </span>
                    )}
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
                      {documentTypeLabels[doc.documentType] || doc.category || "Template"}
                    </span>
                    {doc.purpose && (
                      <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                        {purposeLabels[doc.purpose] || doc.purpose}
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="mt-3 text-base font-semibold text-ink">{doc.title}</h2>
                {doc.versionLabel && <p className="mt-0.5 text-[11px] font-medium text-brand-text">{doc.versionLabel}</p>}
                {doc.description && <p className="mt-1.5 text-sm leading-6 text-ink-muted">{doc.description}</p>}

                {hasGuidelines && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setOpenChecklist((c) => ({ ...c, [doc._id]: !c[doc._id] }))}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {isExpanded ? "Hide key checklist" : `Key checklist (${doc.guidelines.length} tips)`}
                    </button>
                    {isExpanded && (
                      <ul className="mt-2 space-y-1.5 rounded-xl bg-page p-3 text-xs leading-5 text-ink">
                        {doc.guidelines.map((tip, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-brand-text" aria-hidden />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                  <p className="text-xs text-ink-muted">
                    {fileFormatLabel(doc.fileType, doc.fileName)}
                    {formatFileSize(doc.fileSize) && ` · ${formatFileSize(doc.fileSize)}`}
                    {doc.updatedAt && ` · Updated ${fmtDate(doc.updatedAt)}`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={assetUrl(doc.fileUrl)}
                      download={doc.fileName}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-line"
                    >
                      <Download size={13} aria-hidden /> Download
                    </a>
                    <button
                      onClick={() => onRequestFromTemplate(doc)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-hover"
                    >
                      <Plus size={13} aria-hidden /> Request a review
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function DocumentStudioPage() {
  const [activeTab, setActiveTab] = useState("templates"); // "templates" | "my-requests"
  const [reloadKey, setReloadKey] = useState(0);

  // Request form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [prefilledTemplate, setPrefilledTemplate] = useState(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  function openFormFromTemplate(doc) {
    setPrefilledTemplate(doc);
    setFormOpen(true);
  }

  function openFormBlank() {
    setPrefilledTemplate(null);
    setFormOpen(true);
  }

  function handleFormSuccess() {
    setFormOpen(false);
    setPrefilledTemplate(null);
    setActiveTab("my-requests");
    reload();
  }

  const TAB = [
    { id: "templates", label: "Template Library" },
    { id: "my-requests", label: "My Requests" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Document Studio</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">
            Professional document help
          </h1>
          <p className="mt-3 leading-7 text-ink-muted">
            Download our expert templates or submit your draft for a detailed review, correction, or
            full-draft creation — tailored for scholarships, PhD applications, and international jobs.
          </p>
        </div>
        <button
          onClick={openFormBlank}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          <Plus size={16} aria-hidden /> New request
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Document studio tabs"
        className="mt-8 flex gap-1 rounded-xl bg-line p-1 w-fit"
      >
        {TAB.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-5 py-2 text-sm font-medium transition ${
              activeTab === t.id
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div role="tabpanel">
        {activeTab === "templates" ? (
          <TemplateLibraryTab onRequestFromTemplate={openFormFromTemplate} />
        ) : (
          <MyRequestsTab reloadKey={reloadKey} onReload={reload} />
        )}
      </div>

      {/* New request modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit document request"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 backdrop-blur-sm"
        >
          <div className="mx-auto my-10 w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-2xl">
            {/* Modal header */}
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Submit a document request</h2>
                {prefilledTemplate && (
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Based on: <strong>{prefilledTemplate.title}</strong>
                  </p>
                )}
              </div>
              <button
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-line"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {/* Modal body */}
            <div className="px-6 pb-6 pt-5">
              <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-line" />}>
                <DocumentRequestForm
                  prefilledTemplateId={prefilledTemplate?._id || null}
                  prefilledDocType={prefilledTemplate?.documentType || ""}
                  prefilledPurpose={prefilledTemplate?.purpose || ""}
                  onSuccess={handleFormSuccess}
                  onCancel={() => setFormOpen(false)}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

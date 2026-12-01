import { useEffect, useState } from "react";
import { ClipboardCheck, Download, FileText, Search, Trash2, X } from "lucide-react";
import { api } from "../../lib/api";
import { requestFilePath } from "../../lib/downloadFile";
import Badge from "../Badge";
import ConfirmDialog from "../ConfirmDialog";
import ProtectedDownload from "../ProtectedDownload";
import DocumentRequestModal from "./DocumentRequestModal";
import {
  documentTypeLabels,
  documentTypeOptions,
  purposeLabels,
  purposeOptions,
  requestStatusLabels,
  requestStatusTone,
  serviceTypeLabels,
  serviceTypeOptions,
  serviceTypeTone,
} from "../../lib/documentOptions";
import { fileFormatLabel } from "../../lib/formatFile";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export default function DocumentRequestsPanel({ onCountsChange }) {
  const [data, setData] = useState({
    requests: [],
    total: 0,
    page: 1,
    pages: 1,
    counts: { total: 0, pending: 0, inReview: 0, needsInfo: 0, completed: 0, byService: {} },
  });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [purpose, setPurpose] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [activeRequest, setActiveRequest] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let ignore = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        if (serviceType) params.set("serviceType", serviceType);
        if (documentType) params.set("documentType", documentType);
        if (purpose) params.set("purpose", purpose);
        if (status) params.set("status", status);

        const result = await api(`/admin/document-requests?${params}`);
        if (!ignore) {
          setData(result);
          if (onCountsChange) onCountsChange(result.counts);
        }
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }
    load();
    return () => { ignore = true; };
  }, [page, query, serviceType, documentType, purpose, status, reloadKey, onCountsChange]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/admin/document-requests/${toDelete._id}`, { method: "DELETE" });
      setNotice("Document request removed.");
      setToDelete(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  };

  const { counts, requests, total, pages } = data;
  const statusTabs = [
    { value: "", label: "All", count: counts.total },
    { value: "pending", label: "Pending", count: counts.pending },
    { value: "in-review", label: "In review", count: counts.inReview },
    { value: "needs-info", label: "Needs info", count: counts.needsInfo },
    { value: "completed", label: "Completed", count: counts.completed },
  ];

  const hasFilters = Boolean(query || serviceType || documentType || purpose || status);

  return (
    <div>
      {/* Status queue summary pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        {statusTabs.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.label}
              onClick={() => { setStatus(tab.value); setPage(1); }}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink hover:border-brand-text hover:text-brand-text"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                  active ? "bg-white/20 text-white" : "bg-brand-soft text-brand-text"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <label htmlFor="req-search" className="sr-only">Search requests</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="req-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by applicant, title or target opportunity"
            className={`${inputClass} pl-9 pr-8`}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by service type"
          value={serviceType}
          onChange={(e) => { setServiceType(e.target.value); setPage(1); }}
          className={inputClass}
        >
          <option value="">All services (Check / Correct / Make)</option>
          {serviceTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by document type"
          value={documentType}
          onChange={(e) => { setDocumentType(e.target.value); setPage(1); }}
          className={inputClass}
        >
          <option value="">All document types</option>
          {documentTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by purpose"
          value={purpose}
          onChange={(e) => { setPurpose(e.target.value); setPage(1); }}
          className={inputClass}
        >
          <option value="">All purposes</option>
          {purposeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {notice && (
        <div role="status" className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-text">
          {notice}
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => { setError(""); setReloadKey((k) => k + 1); }} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-sans text-base font-semibold text-ink">
            Document review queue ({total})
          </h2>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setQuery("");
                setServiceType("");
                setDocumentType("");
                setPurpose("");
                setStatus("");
                setPage(1);
              }}
              className="text-xs font-semibold text-brand-text hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-14 animate-pulse rounded bg-line" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-text">
              <ClipboardCheck size={20} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium text-ink">
              {hasFilters ? "No document requests match these filters." : "No user document submissions yet."}
            </p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-ink-muted">
              {hasFilters
                ? "Try clearing one of the filters above."
                : "When applicants upload documents for Check, Correction, or Make One, their submissions appear here for review, checklist scoring, feedback, and returning the finished file."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {requests.map((req) => (
              <li key={req._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-page/50">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{req.title}</p>
                    <Badge tone={serviceTypeTone[req.serviceType] || "muted"}>
                      {serviceTypeLabels[req.serviceType] || req.serviceType}
                    </Badge>
                    <Badge tone="brand">
                      {documentTypeLabels[req.documentType] || req.documentType}
                    </Badge>
                    <Badge tone="muted">{purposeLabels[req.purpose] || req.purpose}</Badge>
                    <Badge tone={requestStatusTone[req.status] || "muted"}>
                      {requestStatusLabels[req.status] || req.status}
                    </Badge>
                    {req.priority === "urgent" && <Badge tone="danger">Urgent</Badge>}
                    {req.paymentStatus === "unpaid" && <Badge tone="warm">Awaiting payment</Badge>}
                    {req.paymentStatus === "paid" && <Badge tone="brand">Paid</Badge>}
                    {req.paymentStatus === "refunded" && <Badge tone="muted">Refunded</Badge>}
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-muted">
                    {req.user?.fullName || "Applicant"} ({req.user?.email || "—"})
                    {req.targetOpportunity && ` · ${req.targetOpportunity}`}
                    {req.userFile?.fileName
                      ? ` · Uploaded ${fileFormatLabel(req.userFile.fileType, req.userFile.fileName)}`
                      : " · Brief only"}
                    {req.correctedFile?.fileUrl && " · Returned file ready"}
                    {req.replies?.length > 0 && ` · Applicant replied (${req.replies.length})`}
                    {` · Submitted ${formatDate(req.createdAt)}`}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {req.userFile?.fileUrl && (
                    <ProtectedDownload
                      apiPath={requestFilePath(req._id, "draft")}
                      fileName={req.userFile.fileName}
                      aria-label={`Download ${req.title}`}
                      title="Download applicant file"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
                    >
                      <Download size={15} />
                    </ProtectedDownload>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveRequest(req)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-text transition hover:bg-brand hover:text-white"
                  >
                    <FileText size={14} aria-hidden="true" /> Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(req)}
                    aria-label={`Delete ${req.title}`}
                    className="rounded-lg p-2 text-danger-text transition hover:bg-danger-bg"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page <= 1 || loading}
            className="rounded-lg border border-line px-3 py-1.5 text-ink transition hover:bg-brand-soft disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-ink-muted">Page {page} of {pages}</span>
          <button
            onClick={() => setPage((p) => Math.min(p + 1, pages))}
            disabled={page >= pages || loading}
            className="rounded-lg border border-line px-3 py-1.5 text-ink transition hover:bg-brand-soft disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      <DocumentRequestModal
        request={activeRequest}
        onClose={() => setActiveRequest(null)}
        onSaved={() => {
          setActiveRequest(null);
          setNotice("Review saved.");
          setReloadKey((k) => k + 1);
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete document request?"
        message={toDelete ? `"${toDelete.title}" and any attached review files will be removed.` : ""}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

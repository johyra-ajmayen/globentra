import { useEffect, useRef, useState } from "react";
import { CheckSquare, Download, FileText, Plus, Trash2, X } from "lucide-react";
import { api } from "../../lib/api";
import { requestFilePath } from "../../lib/downloadFile";
import Badge from "../Badge";
import ProtectedDownload from "../ProtectedDownload";
import ViewFileButton from "../FileViewer";
import DocumentPicker from "./DocumentPicker";
import {
  defaultChecklistByType,
  documentTypeLabels,
  priorityOptions,
  purposeLabels,
  requestStatusOptions,
  serviceTypeLabels,
  serviceTypeTone,
} from "../../lib/documentOptions";
import { fileFormatLabel, formatFileSize } from "../../lib/formatFile";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

function DocumentRequestForm({ request, onClose, onSaved, saving, setSaving }) {
  const [status, setStatus] = useState(request.status || "pending");
  const [priority, setPriority] = useState(request.priority || "normal");
  const [score, setScore] = useState(request.score ?? "");
  const [adminFeedback, setAdminFeedback] = useState(request.adminFeedback || "");
  const [checklist, setChecklist] = useState(Array.isArray(request.checklist) ? request.checklist : []);
  const [newCheckItem, setNewCheckItem] = useState("");
  const [correctedFile, setCorrectedFile] = useState(
    request.correctedFile?.fileUrl ? request.correctedFile : null
  );
  const [error, setError] = useState("");

  const loadStandardChecklist = () => {
    const defaults = defaultChecklistByType[request.documentType] || defaultChecklistByType.sop;
    const existingLabels = new Set(checklist.map((item) => item.label.toLowerCase()));
    const additions = defaults
      .filter((label) => !existingLabels.has(label.toLowerCase()))
      .map((label) => ({ label, passed: false, note: "" }));
    if (additions.length > 0) setChecklist((curr) => [...curr, ...additions]);
  };

  const addChecklistItem = () => {
    const label = newCheckItem.trim();
    if (!label) return;
    setChecklist((curr) => [...curr, { label, passed: false, note: "" }]);
    setNewCheckItem("");
  };

  const updateChecklistItem = (index, patch) => {
    setChecklist((curr) => curr.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeChecklistItem = (index) => {
    setChecklist((curr) => curr.filter((_, i) => i !== index));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");

    const parsedScore = score === "" ? null : Number(score);
    if (parsedScore !== null && (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 100)) {
      return setError("Score must be a whole number between 0 and 100");
    }

    setSaving(true);
    try {
      const body = {
        status,
        priority,
        score: parsedScore,
        adminFeedback: adminFeedback.trim(),
        checklist: checklist
          .filter((item) => item.label.trim())
          .map((item) => ({
            label: item.label.trim(),
            passed: Boolean(item.passed),
            note: (item.note || "").trim(),
          })),
        correctedFile: correctedFile?.fileUrl ? correctedFile : null,
      };
      const data = await api(`/admin/document-requests/${request._id}`, {
        method: "PUT",
        body,
      });
      onSaved(data.request);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="max-h-[90vh] overflow-y-auto p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={serviceTypeTone[request.serviceType] || "muted"}>
              {serviceTypeLabels[request.serviceType] || request.serviceType}
            </Badge>
            <Badge tone="brand">
              {documentTypeLabels[request.documentType] || request.documentType}
            </Badge>
            <Badge tone="muted">{purposeLabels[request.purpose] || request.purpose}</Badge>
          </div>
          <h2 className="mt-2 font-sans text-lg font-semibold text-ink">{request.title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Submitted by{" "}
            <span className="font-medium text-ink">{request.user?.fullName || "Applicant"}</span>
            {request.user?.email ? ` (${request.user.email})` : ""} · {formatDate(request.createdAt)}
            {request.targetDeadline && ` · Needed by ${formatDate(request.targetDeadline)}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close review modal"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-brand-soft hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>

      {/* Applicant brief & uploaded file */}
      <div className="mt-4 space-y-3 rounded-xl border border-line bg-page p-4">
        <div className="grid gap-2 text-xs sm:grid-cols-2">
          {request.targetOpportunity && (
            <p className="text-ink-muted">
              Target opportunity:{" "}
              <span className="font-medium text-ink">{request.targetOpportunity}</span>
            </p>
          )}
          {request.templateId && (
            <p className="text-ink-muted">
              Base template:{" "}
              <span className="font-medium text-ink">{request.templateId.title}</span>
            </p>
          )}
        </div>

        {request.userNotes && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Applicant brief / notes
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">
              {request.userNotes}
            </p>
          </div>
        )}

        {Array.isArray(request.replies) && request.replies.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Applicant replies ({request.replies.length})
            </p>
            <ul className="mt-1 space-y-2">
              {request.replies.map((reply, idx) => (
                <li key={idx} className="rounded-lg border border-line bg-surface p-2.5 text-sm">
                  <p className="text-xs text-ink-muted">
                    {formatDate(reply.createdAt) || "Reply"}
                    {reply.replacedFile && " · uploaded a new draft (the file below is the latest)"}
                  </p>
                  <p className="mt-0.5 whitespace-pre-line leading-6 text-ink">{reply.message}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {request.userFile?.fileUrl ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <FileText size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {request.userFile.fileName || "Submitted document"}
                </p>
                <p className="text-xs text-ink-muted">
                  {fileFormatLabel(request.userFile.fileType, request.userFile.fileName)}
                  {formatFileSize(request.userFile.fileSize) &&
                    ` · ${formatFileSize(request.userFile.fileSize)}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <ViewFileButton
                apiPath={requestFilePath(request._id, "draft")}
                fileName={request.userFile.fileName}
                fileType={request.userFile.fileType}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
              />
              <ProtectedDownload
                apiPath={requestFilePath(request._id, "draft")}
                fileName={request.userFile.fileName}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-text px-3 py-1.5 text-xs font-semibold text-brand-text transition hover:bg-brand-soft"
              >
                <Download size={14} aria-hidden="true" /> Download applicant file
              </ProtectedDownload>
            </div>
          </div>
        ) : (
          <p className="text-xs italic text-ink-muted">
            No file attached by applicant (request is to draft from brief).
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          {error}
        </p>
      )}

      {/* Review Controls */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="req-status" className="mb-1 block text-xs font-medium text-ink">
            Review status
          </label>
          <select
            id="req-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={inputClass}
          >
            {requestStatusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="req-priority" className="mb-1 block text-xs font-medium text-ink">
            Priority
          </label>
          <select
            id="req-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className={inputClass}
          >
            {priorityOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="req-score" className="mb-1 block text-xs font-medium text-ink">
            Quality score (0–100)
          </label>
          <input
            id="req-score"
            type="number"
            min="0"
            max="100"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            placeholder="Optional"
            className={inputClass}
          />
        </div>
      </div>

      {/* Checklist */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
            <CheckSquare size={15} className="text-brand-text" aria-hidden="true" />
            Evaluation checklist
          </p>
          <button
            type="button"
            onClick={loadStandardChecklist}
            className="text-xs font-semibold text-brand-text hover:underline"
          >
            + Load {documentTypeLabels[request.documentType] || "standard"} checklist
          </button>
        </div>

        {checklist.length > 0 && (
          <ul className="mb-2 space-y-2">
            {checklist.map((item, idx) => (
              <li key={`${item.label}-${idx}`} className="rounded-lg border border-line bg-page p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <label className="flex flex-1 items-start gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={Boolean(item.passed)}
                      onChange={(e) => updateChecklistItem(idx, { passed: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-lavender"
                    />
                    <span className={item.passed ? "line-through text-ink-muted" : ""}>
                      {item.label}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeChecklistItem(idx)}
                    aria-label="Remove checklist item"
                    className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger-text"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  value={item.note || ""}
                  onChange={(e) => updateChecklistItem(idx, { note: e.target.value })}
                  placeholder="Optional reviewer note on this criterion..."
                  maxLength={300}
                  className="mt-1.5 w-full rounded border border-line bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-brand-text"
                />
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <input
            value={newCheckItem}
            onChange={(e) => setNewCheckItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addChecklistItem();
              }
            }}
            placeholder="Add custom check item..."
            maxLength={200}
            className={inputClass}
          />
          <button
            type="button"
            onClick={addChecklistItem}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      {/* Feedback */}
      <div className="mt-4">
        <label htmlFor="req-feedback" className="mb-1 block text-sm font-medium text-ink">
          Admin feedback &amp; revision notes
        </label>
        <textarea
          id="req-feedback"
          rows={4}
          maxLength={5000}
          value={adminFeedback}
          onChange={(e) => setAdminFeedback(e.target.value)}
          placeholder="Summarize strengths, required corrections, missing sections, or guidance on the newly drafted document..."
          className={inputClass}
        />
      </div>

      {/* Upload corrected / created document */}
      <div className="mt-4">
        <DocumentPicker
          value={correctedFile}
          onChange={setCorrectedFile}
          label={
            request.serviceType === "make"
              ? "Created document file (returned to applicant)"
              : "Corrected / annotated file (returned to applicant)"
          }
          hint="Upload the polished PDF or Word document once ready. Only this applicant and admins can download it."
          uploadEndpoint="/admin/document-requests/upload"
        />
        {/* The returned file as SAVED on the request (what the applicant receives) */}
        {request.correctedFile?.fileUrl && correctedFile?.fileUrl === request.correctedFile.fileUrl && (
          <ViewFileButton
            apiPath={requestFilePath(request._id, "corrected")}
            fileName={request.correctedFile.fileName}
            fileType={request.correctedFile.fileType}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-text hover:underline"
          />
        )}
      </div>

      <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? "Saving review..." : "Save review"}
        </button>
      </div>
    </form>
  );
}

export default function DocumentRequestModal({ request, onClose, onSaved }) {
  const ref = useRef(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal();
    if (!request && dialog.open) dialog.close();
  }, [request]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !saving) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-3xl rounded-2xl border border-line bg-raised p-0 text-ink shadow-2xl backdrop:bg-black/55"
    >
      {request && (
        <DocumentRequestForm
          key={request._id}
          request={request}
          onClose={onClose}
          onSaved={onSaved}
          saving={saving}
          setSaving={setSaving}
        />
      )}
    </dialog>
  );
}

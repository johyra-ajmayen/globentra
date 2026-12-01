import { useId, useRef, useState } from "react";
import { AlertCircle, FileText, Loader2, Upload, X } from "lucide-react";
import { uploadDocumentFile, validateDocumentFile } from "../lib/uploadDocument";

// The applicant's file picker: browse or drag & drop, progress bar, remove.
// Uploads to the PRIVATE applicant endpoint. Used by the request form and the reply form.
//
// value:             { fileUrl, fileName, fileSize, fileType } or null
// onChange:          receives the uploaded file details, or null when removed
// onUploadingChange: tells the parent when an upload starts/ends (to block submitting)
export default function DraftUploadField({ value, onChange, onUploadingChange, label, required = false }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const setBusy = (busy) => {
    setUploading(busy);
    onUploadingChange?.(busy);
  };

  async function handleFile(file) {
    if (!file) return;
    const problem = validateDocumentFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setProgress(0);
    setBusy(true);
    try {
      onChange(await uploadDocumentFile(file, setProgress, "/document-requests/upload"));
    } catch (err) {
      setError(err.message || "Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function removeFile() {
    onChange(null);
    setError("");
    setProgress(0);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {label} {required && <span aria-hidden="true">*</span>}{" "}
        <span className="font-normal normal-case text-ink-muted">(PDF, DOC or DOCX · max 10 MB)</span>
      </label>

      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
          <FileText size={20} className="shrink-0 text-brand-text" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{value.fileName}</p>
            <p className="text-xs text-ink-muted">{Math.max(1, Math.round((value.fileSize || 0) / 1024))} KB</p>
          </div>
          <button
            type="button"
            onClick={removeFile}
            className="ml-auto rounded-lg p-1.5 text-ink-muted hover:bg-line hover:text-ink"
            aria-label="Remove file"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!uploading) handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={(e) => handleFile(e.target.files?.[0])}
            disabled={uploading}
            className="peer sr-only"
          />
          <div
            onClick={() => !uploading && inputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-page p-6 text-center transition hover:border-brand/50 peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
              uploading ? "cursor-not-allowed opacity-60" : ""
            }`}
          >
            {uploading ? (
              <>
                <Loader2 size={24} className="animate-spin text-brand-text" aria-hidden="true" />
                <span className="text-sm text-ink-muted" aria-live="polite">Uploading… {progress}%</span>
                <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
                </div>
              </>
            ) : (
              <>
                <Upload size={24} className="text-ink-muted" aria-hidden="true" />
                <span className="text-sm font-medium text-ink">Click to browse or drag a file here</span>
                <span className="text-xs text-ink-muted">PDF, DOC, DOCX · max 10 MB</span>
              </>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-danger-text" role="alert">
          <AlertCircle size={13} aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  );
}

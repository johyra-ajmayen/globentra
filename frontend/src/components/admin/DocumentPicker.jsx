import { useState } from "react";
import { FileText, Upload } from "lucide-react";
import { formatFileSize, fileFormatLabel } from "../../lib/formatFile";
import { uploadDocumentFile, validateDocumentFile } from "../../lib/uploadDocument";

// A reusable document picker: drag & drop or browse, upload progress, replace and remove.
// It uses the shared admin upload endpoint (via uploadDocumentFile) so there is only
// one document upload system in the app. onChange receives
// { fileUrl, fileName, fileSize, fileType } or null when removed.
// uploadEndpoint: leave it out for public templates; pass "/admin/document-requests/upload"
// for private files returned to an applicant.
export default function DocumentPicker({ value, onChange, label = "File", hint, required = false, uploadEndpoint }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const handleFile = (file) => {
    setError("");
    const problem = validateDocumentFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setUploading(true);
    setProgress(0);
    uploadDocumentFile(file, setProgress, uploadEndpoint)
      .then((data) => onChange(data))
      .catch((err) => setError(err.message))
      .finally(() => setUploading(false));
  };

  return (
    <div>
      {label && (
        <p className="mb-1 text-sm font-medium text-ink">
          {label} {required && <span className="text-danger-text">*</span>}
        </p>
      )}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className="rounded-xl border-2 border-dashed border-line bg-page p-4"
      >
        {value?.fileUrl ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <FileText size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{value.fileName || "Uploaded file"}</p>
                <p className="text-xs text-ink-muted">
                  {fileFormatLabel(value.fileType, value.fileName)}
                  {formatFileSize(value.fileSize) && ` · ${formatFileSize(value.fileSize)}`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-brand-soft">
                Replace
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  onChange(null);
                }}
                className="rounded-lg border border-danger-text/40 px-3 py-1.5 text-sm font-medium text-danger-text transition hover:bg-danger-bg"
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center gap-2 py-2 text-center">
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-text">
              <Upload size={18} aria-hidden="true" />
            </span>
            <span className="text-sm font-medium text-ink">
              Drag &amp; drop a file, or <span className="text-brand-text">browse</span>
            </span>
            <span className="text-xs text-ink-muted">PDF, DOC or DOCX, up to 10 MB</span>
          </label>
        )}

        {uploading && (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-xs text-ink-muted">Uploading… {progress}%</p>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-xs text-danger-text">{error}</p>}
      </div>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

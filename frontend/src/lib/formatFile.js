// Turns a byte count into something readable, e.g. 1536 -> "1.5 KB".
// Returns "" when the size is unknown, so callers can hide the label entirely.
export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// A short, friendly format label for a template card: "PDF", "Word" or "File".
export function fileFormatLabel(fileType = "", fileName = "") {
  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  if (fileType === "application/pdf" || extension === "pdf") return "PDF";
  if (
    fileType === "application/msword" ||
    fileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    extension === "doc" ||
    extension === "docx"
  ) {
    return "Word";
  }
  return "File";
}

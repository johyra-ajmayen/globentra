import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Eye, Loader2, X } from "lucide-react";
import { fetchProtectedFile } from "../lib/downloadFile";
import ProtectedDownload from "./ProtectedDownload";
import { makeSafe, viewableKind } from "../lib/fileViewing";
import { useLanguage } from "../context/LanguageContext";

// Viewing a private document ON SCREEN (students and admins), besides downloading it.
// - PDF: the browser's own PDF viewer, in a frame.
// - Word .docx: drawn on the page by the docx-preview library (loaded only when needed).
// - Old Word .doc and anything else: no "View" button; Download still works.

// A "View" button that opens the file in a window on the page. Renders nothing for files that
// cannot be shown on screen, so only "Download" is offered for them.
export default function ViewFileButton({ apiPath, fileName, fileType, className = "", children }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const kind = viewableKind(fileName, fileType);
  if (!kind) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children || <><Eye size={14} aria-hidden="true" /> {t("viewer.view")}</>}
      </button>
      {open && <FileViewerDialog apiPath={apiPath} fileName={fileName} kind={kind} onClose={() => setOpen(false)} />}
    </>
  );
}

function FileViewerDialog({ apiPath, fileName, kind, onClose }) {
  const { t } = useLanguage();
  const dialogRef = useRef(null);
  const docxRef = useRef(null);
  const [state, setState] = useState({ status: "loading", url: "", error: "" });
  const name = fileName || t("viewer.document");

  // A native <dialog>: Escape closes it and keyboard focus stays inside.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let url = "";
    (async () => {
      let blob;
      try {
        blob = await fetchProtectedFile(apiPath);
      } catch (err) {
        if (!cancelled) setState({ status: "error", url: "", error: err.message });
        return;
      }
      try {
        if (kind === "pdf") {
          // Always typed as PDF, so a disguised file can never be opened as a web page.
          url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
          if (!cancelled) setState({ status: "ready", url, error: "" });
          return;
        }
        const { renderAsync } = await import("docx-preview");
        // Drawn into a detached box first, cleaned (makeSafe), and only then shown.
        const holder = document.createElement("div");
        await renderAsync(blob, holder, holder, {
          renderAltChunks: false, // embedded web pages inside Word files are never shown
          renderComments: false,
          renderChanges: false,
          useBase64URL: true, // pictures and fonts as data: addresses (allowed by the site's policy)
          breakPages: true,
          ignoreWidth: window.innerWidth < 640, // phones: let the page fit the screen
        });
        makeSafe(holder);
        if (cancelled || !docxRef.current) return;
        docxRef.current.replaceChildren(holder);
        setState({ status: "ready", url: "", error: "" });
      } catch {
        if (!cancelled) setState({ status: "error", url: "", error: t("viewer.failed") });
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [apiPath, kind, t]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="file-viewer-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <h2 id="file-viewer-title" className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{name}</h2>
          {kind === "pdf" && state.status === "ready" && (
            <a href={state.url} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft">
              <ExternalLink size={14} aria-hidden="true" /> {t("viewer.newTab")}
            </a>
          )}
          <ProtectedDownload apiPath={apiPath} fileName={fileName}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft">
            <Download size={14} aria-hidden="true" /> {t("viewer.download")}
          </ProtectedDownload>
          <button type="button" onClick={onClose} aria-label={t("viewer.close")} className="rounded-lg p-1.5 text-ink-muted hover:bg-line">
            <X size={18} />
          </button>
        </div>

        {kind === "docx" && state.status === "ready" && (
          <p className="border-b border-line bg-page px-4 py-1.5 text-xs text-ink-muted">{t("viewer.docxNote")}</p>
        )}

        <div className="relative min-h-0 flex-1 overflow-auto bg-page">
          {state.status === "loading" && (
            <p role="status" className="flex h-full items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 size={18} className="animate-spin" aria-hidden="true" /> {t("viewer.loading")}
            </p>
          )}
          {state.status === "error" && (
            <p role="alert" className="m-6 rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>
          )}
          {kind === "pdf" && state.status === "ready" && (
            <iframe src={state.url} title={t("viewer.frameTitle", { name })} className="h-full w-full border-0" />
          )}
          {kind === "docx" && <div ref={docxRef} className={state.status === "ready" ? "" : "hidden"} />}
        </div>
      </div>
    </dialog>
  );
}

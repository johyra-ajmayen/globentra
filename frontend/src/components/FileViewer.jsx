import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Eye, FileX, Loader2, X } from "lucide-react";
import { fetchProtectedFile } from "../lib/downloadFile";
import ProtectedDownload from "./ProtectedDownload";
import { makeSafe, viewableKind } from "../lib/fileViewing";
import { useLanguage } from "../context/LanguageContext";

// Viewing a document ON SCREEN, besides downloading it.
// - PDF: the browser's own PDF viewer, in a frame.
// - Word .docx: drawn on the page by the docx-preview library (loaded only when needed).
// - Old Word .doc and anything else: no preview; Download still works.
// Used for private request files (ViewFileButton) and public templates (TemplateDetailsDialog).

// A "View" button for a PRIVATE file (needs the login token). Renders nothing for files that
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
      {open && (
        <DocumentDialog
          title={fileName || t("viewer.document")}
          fileName={fileName}
          kind={kind}
          source={apiPath}
          load={() => fetchProtectedFile(apiPath)}
          actions={
            <ProtectedDownload apiPath={apiPath} fileName={fileName} className={headerButton}>
              <Download size={14} aria-hidden="true" /> {t("viewer.download")}
            </ProtectedDownload>
          }
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const headerButton =
  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft";

// The window itself: a header (title, actions, close), an optional details panel ("aside",
// beside the preview on wide screens and above it on phones), and the preview.
// kind: "pdf" | "docx" | null (no preview). load(): returns the file as a Blob.
// source: identifies the file. One window shows one file, so load() is read once, when it opens.
export function DocumentDialog({ title, fileName, kind, source, load, actions, aside, onClose }) {
  const { t } = useLanguage();
  const dialogRef = useRef(null);
  const docxRef = useRef(null);
  const loadRef = useRef(load);
  const [state, setState] = useState({ status: kind ? "loading" : "none", url: "", error: "" });
  const name = fileName || t("viewer.document");

  // A native <dialog>: Escape closes it and keyboard focus stays inside.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    if (!kind) return undefined;
    let cancelled = false;
    let url = "";
    (async () => {
      let blob;
      try {
        blob = await loadRef.current();
      } catch (err) {
        if (!cancelled) setState({ status: "error", url: "", error: err.message || t("viewer.failed") });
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
  }, [source, kind, t]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="document-dialog-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className={`m-auto h-[calc(100vh-2rem)] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60 ${aside ? "max-w-6xl" : "max-w-5xl"}`}
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <h2 id="document-dialog-title" className="min-w-0 flex-1 truncate font-sans text-sm font-semibold text-ink">{title}</h2>
          {kind === "pdf" && state.status === "ready" && (
            <a href={state.url} target="_blank" rel="noopener noreferrer" className={headerButton}>
              <ExternalLink size={14} aria-hidden="true" /> {t("viewer.newTab")}
            </a>
          )}
          {actions}
          <button type="button" onClick={onClose} aria-label={t("viewer.close")} className="rounded-lg p-1.5 text-ink-muted hover:bg-line">
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {aside && (
            <aside className="max-h-[45%] shrink-0 overflow-y-auto border-b border-line p-5 md:max-h-none md:w-80 md:border-b-0 md:border-r">
              {aside}
            </aside>
          )}

          <div className="flex min-h-0 flex-1 flex-col">
            {kind === "docx" && state.status === "ready" && (
              <p className="border-b border-line bg-page px-4 py-1.5 text-xs text-ink-muted">{t("viewer.docxNote")}</p>
            )}
            <div className="relative min-h-0 flex-1 overflow-auto bg-page">
              {state.status === "loading" && (
                <p role="status" className="flex h-full min-h-40 items-center justify-center gap-2 text-sm text-ink-muted">
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" /> {t("viewer.loading")}
                </p>
              )}
              {state.status === "error" && (
                <p role="alert" className="m-6 rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>
              )}
              {state.status === "none" && (
                <p className="flex h-full min-h-40 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-ink-muted">
                  <FileX size={28} aria-hidden="true" /> {t("viewer.noPreview")}
                </p>
              )}
              {kind === "pdf" && state.status === "ready" && (
                <iframe src={state.url} title={t("viewer.frameTitle", { name })} className="h-full min-h-80 w-full border-0" />
              )}
              {kind === "docx" && <div ref={docxRef} className={state.status === "ready" ? "" : "hidden"} />}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

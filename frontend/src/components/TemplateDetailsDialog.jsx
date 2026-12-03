import { CheckCircle2, Download, EyeOff, FileText, Sparkles } from "lucide-react";
import { assetUrl } from "../lib/api";
import { fileFormatLabel, formatFileSize } from "../lib/formatFile";
import { viewableKind } from "../lib/fileViewing";
import { DocumentDialog } from "./FileViewer";
import { useLanguage } from "../context/LanguageContext";

// A template's details and a preview of the template itself, opened by tapping its card
// (public templates page, Document Studio, and Admin -> Documents).
// extraActions: more buttons for the header (e.g. "Request a review", or "Edit" for admins).

// Template files are public (no login needed), so they are fetched directly.
async function fetchPublicFile(url, failedMessage) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(failedMessage);
  }
  if (!response.ok) throw new Error(failedMessage);
  return response.blob();
}

const sectionTitle = "font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted";

export default function TemplateDetailsDialog({ doc, onClose, extraActions = null }) {
  const { t, date } = useLanguage();
  const url = assetUrl(doc.fileUrl);
  const guidelines = Array.isArray(doc.guidelines) ? doc.guidelines.filter(Boolean) : [];

  const aside = (
    <div className="space-y-5">
      <div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <FileText size={19} aria-hidden="true" />
        </span>
        <p className="mt-3 text-base font-semibold text-ink">{doc.title}</p>
        {doc.versionLabel && <p className="mt-0.5 text-xs font-medium text-brand-text">{doc.versionLabel}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
            {doc.documentType ? t(`docType.${doc.documentType}`) : doc.category || t("templates.template")}
          </span>
          {doc.purpose && (
            <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">{t(`purpose.${doc.purpose}`)}</span>
          )}
          {doc.isFeatured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warm px-2.5 py-0.5 text-[11px] font-medium text-[#282333]">
              <Sparkles size={10} aria-hidden="true" /> {t("templates.starter")}
            </span>
          )}
          {doc.isActive === false && (
            <span className="inline-flex items-center gap-1 rounded-full bg-line px-2.5 py-0.5 text-[11px] font-medium text-ink">
              <EyeOff size={10} aria-hidden="true" /> {t("templates.hidden")}
            </span>
          )}
        </div>
      </div>

      {doc.description && (
        <div>
          <h3 className={sectionTitle}>{t("templates.about")}</h3>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink">{doc.description}</p>
        </div>
      )}

      {guidelines.length > 0 && (
        <div>
          <h3 className={sectionTitle}>{t("templates.checklist")}</h3>
          <ul className="mt-2 space-y-1.5">
            {guidelines.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm leading-5 text-ink">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className={sectionTitle}>{t("templates.file")}</h3>
        <p className="mt-1.5 text-sm text-ink">
          {fileFormatLabel(doc.fileType, doc.fileName)}
          {formatFileSize(doc.fileSize) && ` · ${formatFileSize(doc.fileSize)}`}
        </p>
        {doc.updatedAt && <p className="mt-0.5 text-xs text-ink-muted">{t("templates.updated", { date: date(doc.updatedAt) })}</p>}
      </div>
    </div>
  );

  return (
    <DocumentDialog
      title={doc.title}
      fileName={doc.fileName}
      kind={viewableKind(doc.fileName, doc.fileType)}
      source={url}
      load={() => fetchPublicFile(url, t("viewer.failed"))}
      aside={aside}
      actions={
        <>
          <a
            href={url}
            download={doc.fileName}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Download size={14} aria-hidden="true" /> {t("templates.download")}
          </a>
          {extraActions}
        </>
      }
      onClose={onClose}
    />
  );
}

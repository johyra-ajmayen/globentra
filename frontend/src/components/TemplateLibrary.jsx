import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ChevronDown, ChevronUp, Download, Eye, FileText, Sparkles } from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { fileFormatLabel, formatFileSize } from "../lib/formatFile";
import { documentTypeOptions, purposeOptions } from "../lib/documentOptions";
import { useLanguage } from "../context/LanguageContext";
import TemplateDetailsDialog from "./TemplateDetailsDialog";

// One filter chip. aria-pressed tells screen readers which filter is on.
function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
        active
          ? "border-brand bg-brand text-white"
          : "border-line bg-surface text-ink hover:border-brand-text hover:text-brand-text"
      }`}
    >
      {children}
    </button>
  );
}

// The list of published document templates with purpose / type filters.
// Shared by the public templates page and the Document Studio.
// renderExtraAction(doc): optional extra button shown next to "Download" (e.g. "Request a review").
// Tapping a card (anywhere) opens its details with a preview of the template.
export default function TemplateLibrary({ renderExtraAction }) {
  const { t, n, date } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [purpose, setPurpose] = useState("");
  const [docType, setDocType] = useState("");
  const [openChecklist, setOpenChecklist] = useState({});
  const [openDoc, setOpenDoc] = useState(null); // the template whose details are open
  // The answer is stored with the request it belongs to, so a stale answer is never shown.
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

  // Only show filter chips for purposes and types that exist in published templates.
  const availablePurposes = useMemo(() => {
    const present = new Set(documents.map((doc) => doc.purpose).filter(Boolean));
    return purposeOptions.filter((opt) => present.has(opt.value));
  }, [documents]);

  const availableTypes = useMemo(() => {
    const present = new Set(documents.map((doc) => doc.documentType).filter(Boolean));
    return documentTypeOptions.filter((opt) => present.has(opt.value));
  }, [documents]);

  const shown = useMemo(
    () => documents.filter((doc) => (!purpose || doc.purpose === purpose) && (!docType || doc.documentType === docType)),
    [documents, purpose, docType]
  );

  const toggleChecklist = (id) => setOpenChecklist((curr) => ({ ...curr, [id]: !curr[id] }));

  if (loading) {
    return (
      <div className="mt-8 grid gap-4 sm:grid-cols-2" aria-busy="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-48 animate-pulse rounded-2xl bg-line" />
        ))}
      </div>
    );
  }

  if (result.error) {
    return (
      <div role="alert" className="mt-8 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
        <span>{result.error}</span>
        <button onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">
          {t("common.tryAgain")}
        </button>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-line bg-surface p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-text">
          <FileText size={22} aria-hidden="true" />
        </span>
        <h2 className="mt-3 font-sans text-lg font-semibold text-ink">{t("templates.emptyTitle")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          {t("templates.emptyText")}
        </p>
        <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-hover">
          {t("common.browse")}
        </Link>
      </div>
    );
  }

  return (
    <>
      {availablePurposes.length > 1 && (
        <div className="mt-7">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("templates.byPurpose")}</p>
          <div role="group" aria-label={t("templates.filterPurpose")} className="flex flex-wrap gap-2">
            <Chip active={purpose === ""} onClick={() => setPurpose("")}>{t("templates.allPurposes")}</Chip>
            {availablePurposes.map((opt) => (
              <Chip key={opt.value} active={purpose === opt.value} onClick={() => setPurpose(opt.value)}>
                {t(`purpose.${opt.value}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {availableTypes.length > 1 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("templates.byType")}</p>
          <div role="group" aria-label={t("templates.filterType")} className="flex flex-wrap gap-2">
            <Chip active={docType === ""} onClick={() => setDocType("")}>{t("templates.allTypes")}</Chip>
            {availableTypes.map((opt) => (
              <Chip key={opt.value} active={docType === opt.value} onClick={() => setDocType(opt.value)}>
                {t(`docType.${opt.value}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="mt-8 rounded-xl border border-line bg-surface p-6 text-center">
          <p className="text-sm text-ink-muted">{t("templates.noMatch")}</p>
          <button
            onClick={() => { setPurpose(""); setDocType(""); }}
            className="mt-2 text-sm font-semibold text-brand-text hover:underline"
          >
            {t("templates.showAll")}
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {shown.map((doc) => {
            const hasGuidelines = Array.isArray(doc.guidelines) && doc.guidelines.length > 0;
            const isExpanded = Boolean(openChecklist[doc._id]);

            return (
              <li key={doc._id} className="relative flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-text hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <FileText size={19} aria-hidden="true" />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {doc.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warm px-2.5 py-0.5 text-[11px] font-medium text-[#282333]">
                        <Sparkles size={10} aria-hidden="true" /> {t("templates.starter")}
                      </span>
                    )}
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
                      {doc.documentType ? t(`docType.${doc.documentType}`) : doc.category || t("templates.template")}
                    </span>
                    {doc.purpose && (
                      <span className="rounded-full border border-line bg-page px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                        {t(`purpose.${doc.purpose}`)}
                      </span>
                    )}
                  </div>
                </div>

                {/* The title button covers the whole card (after:inset-0), so tapping anywhere opens the details. */}
                <h2 className="mt-3 font-sans text-base font-semibold text-ink">
                  <button
                    type="button"
                    onClick={() => setOpenDoc(doc)}
                    className="text-left after:absolute after:inset-0 after:rounded-2xl hover:text-brand-text focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand"
                  >
                    {doc.title}
                  </button>
                </h2>
                {doc.versionLabel && <p className="mt-0.5 text-[11px] font-medium text-brand-text">{doc.versionLabel}</p>}
                {doc.description && <p className="mt-1.5 text-sm leading-6 text-ink-muted">{doc.description}</p>}

                {hasGuidelines && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => toggleChecklist(doc._id)}
                      aria-expanded={isExpanded}
                      className="relative z-10 inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {isExpanded ? t("templates.hideChecklist") : t("templates.showChecklist", { count: n(doc.guidelines.length) })}
                    </button>
                    {isExpanded && (
                      <ul className="mt-2 space-y-1.5 rounded-xl bg-page p-3 text-xs leading-5 text-ink">
                        {doc.guidelines.map((tip, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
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
                    {doc.updatedAt && ` · ${t("templates.updated", { date: date(doc.updatedAt) })}`}
                  </p>
                  <div className="relative z-10 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenDoc(doc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-line"
                    >
                      <Eye size={15} aria-hidden="true" /> {t("templates.details")}
                      <span className="sr-only">: {doc.title}</span>
                    </button>
                    <a
                      href={assetUrl(doc.fileUrl)}
                      download={doc.fileName}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                        renderExtraAction
                          ? "border border-line text-ink hover:bg-line"
                          : "bg-brand text-white hover:bg-brand-hover"
                      }`}
                    >
                      <Download size={15} aria-hidden="true" /> {t("templates.download")}
                    </a>
                    {renderExtraAction?.(doc)}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {openDoc && (
        <TemplateDetailsDialog
          doc={openDoc}
          onClose={() => setOpenDoc(null)}
          // The extra action (e.g. "Request a review") closes this window first, then does its job.
          extraActions={renderExtraAction ? <span className="contents" onClickCapture={() => setOpenDoc(null)}>{renderExtraAction(openDoc)}</span> : null}
        />
      )}
    </>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ChevronDown, ChevronUp, Download, FileText, Sparkles } from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { fileFormatLabel, formatFileSize } from "../lib/formatFile";
import {
  documentTypeLabels,
  documentTypeOptions,
  purposeLabels,
  purposeOptions,
} from "../lib/documentOptions";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function DocumentsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [purpose, setPurpose] = useState("");
  const [docType, setDocType] = useState("");
  const [openChecklist, setOpenChecklist] = useState({});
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

  // Only show filter chips for purposes & types that exist in published templates.
  const availablePurposes = useMemo(() => {
    const present = new Set(documents.map((doc) => doc.purpose).filter(Boolean));
    return purposeOptions.filter((opt) => present.has(opt.value));
  }, [documents]);

  const availableTypes = useMemo(() => {
    const present = new Set(documents.map((doc) => doc.documentType).filter(Boolean));
    return documentTypeOptions.filter((opt) => present.has(opt.value));
  }, [documents]);

  const shown = useMemo(
    () =>
      documents.filter(
        (doc) =>
          (!purpose || doc.purpose === purpose) &&
          (!docType || doc.documentType === docType)
      ),
    [documents, purpose, docType]
  );

  const toggleChecklist = (id) =>
    setOpenChecklist((curr) => ({ ...curr, [id]: !curr[id] }));

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Document templates</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">
          Start with a structure that already works.
        </h1>
        <p className="mt-3 leading-7 text-ink-muted">
          Download updated templates for CVs, Statements of Purpose, Letters of Recommendation, and
          research proposals tailored by goal—scholarships, PhD programmes, or international jobs.
        </p>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-48 animate-pulse rounded-2xl bg-line" />
          ))}
        </div>
      ) : result.error ? (
        <div role="alert" className="mt-8 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : documents.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-text">
            <FileText size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-3 font-sans text-lg font-semibold text-ink">No templates published yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            The GLOBENTRA team is preparing the first templates. In the meantime, you can browse
            opportunities and their official requirements.
          </p>
          <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-hover">
            Browse opportunities
          </Link>
        </div>
      ) : (
        <>
          {/* Purpose filter chips */}
          {availablePurposes.length > 1 && (
            <div className="mt-7">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">By purpose</p>
              <div role="group" aria-label="Filter by purpose" className="flex flex-wrap gap-2">
                <button
                  onClick={() => setPurpose("")}
                  aria-pressed={purpose === ""}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                    purpose === ""
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-ink hover:border-brand-text hover:text-brand-text"
                  }`}
                >
                  All purposes
                </button>
                {availablePurposes.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setPurpose(opt.value)}
                    aria-pressed={purpose === opt.value}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                      purpose === opt.value
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface text-ink hover:border-brand-text hover:text-brand-text"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Document type filter chips */}
          {availableTypes.length > 1 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">By document type</p>
              <div role="group" aria-label="Filter by document type" className="flex flex-wrap gap-2">
                <button
                  onClick={() => setDocType("")}
                  aria-pressed={docType === ""}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    docType === ""
                      ? "border-brand bg-brand-soft text-brand-text"
                      : "border-line text-ink-muted hover:border-brand-text hover:text-ink"
                  }`}
                >
                  All types
                </button>
                {availableTypes.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setDocType(opt.value)}
                    aria-pressed={docType === opt.value}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      docType === opt.value
                        ? "border-brand bg-brand-soft text-brand-text"
                        : "border-line text-ink-muted hover:border-brand-text hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {shown.length === 0 ? (
            <div className="mt-8 rounded-xl border border-line bg-surface p-6 text-center">
              <p className="text-sm text-ink-muted">No templates match this combination yet.</p>
              <button
                onClick={() => { setPurpose(""); setDocType(""); }}
                className="mt-2 text-sm font-semibold text-brand-text hover:underline"
              >
                Show all templates
              </button>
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
                        <FileText size={19} aria-hidden="true" />
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {doc.isFeatured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-warm px-2.5 py-0.5 text-[11px] font-medium text-[#282333]">
                            <Sparkles size={10} aria-hidden="true" /> Starter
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

                    <h2 className="mt-3 font-sans text-base font-semibold text-ink">{doc.title}</h2>
                    {doc.versionLabel && (
                      <p className="mt-0.5 text-[11px] font-medium text-brand-text">{doc.versionLabel}</p>
                    )}
                    {doc.description && (
                      <p className="mt-1.5 text-sm leading-6 text-ink-muted">{doc.description}</p>
                    )}

                    {hasGuidelines && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => toggleChecklist(doc._id)}
                          aria-expanded={isExpanded}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isExpanded ? "Hide key checklist" : `Key checklist (${doc.guidelines.length} tips)`}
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
                        {doc.updatedAt && ` · Updated ${formatDate(doc.updatedAt)}`}
                      </p>
                      <a
                        href={assetUrl(doc.fileUrl)}
                        download={doc.fileName}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-hover"
                      >
                        <Download size={15} aria-hidden="true" /> Download
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

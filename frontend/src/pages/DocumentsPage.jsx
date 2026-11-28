import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Download, FileText } from "lucide-react";
import { api, assetUrl } from "../lib/api";
import { fileFormatLabel, formatFileSize } from "../lib/formatFile";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function DocumentsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [category, setCategory] = useState("");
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
  // Keep the array stable between renders so the category memo below does not recompute.
  const documents = useMemo(() => result.documents || [], [result.documents]);

  // Chips are built from the categories that actually exist, so no empty filters appear.
  const categories = useMemo(
    () => [...new Set(documents.map((doc) => doc.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [documents]
  );
  const shown = category ? documents.filter((doc) => doc.category === category) : documents;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Document templates</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">
          Start with a structure that already works.
        </h1>
        <p className="mt-3 leading-7 text-ink-muted">
          Download free templates for the documents universities and scholarship programmes ask for.
          Adapt them to your own story, then check every requirement on the official source.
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
          {categories.length > 1 && (
            <div role="group" aria-label="Filter by category" className="mt-7 flex flex-wrap gap-2">
              <button
                onClick={() => setCategory("")}
                aria-pressed={category === ""}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                  category === "" ? "border-brand bg-brand text-white" : "border-line text-ink hover:border-brand-text hover:text-brand-text"
                }`}
              >
                All
              </button>
              {categories.map((name) => (
                <button
                  key={name}
                  onClick={() => setCategory(name)}
                  aria-pressed={category === name}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    category === name ? "border-brand bg-brand text-white" : "border-line text-ink hover:border-brand-text hover:text-brand-text"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          {shown.length === 0 ? (
            <p className="mt-8 rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
              No templates in this category yet.
            </p>
          ) : (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {shown.map((doc) => (
                <li key={doc._id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                      <FileText size={19} aria-hidden="true" />
                    </span>
                    {doc.category && (
                      <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
                        {doc.category}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 font-sans text-base font-semibold text-ink">{doc.title}</h2>
                  {doc.description && (
                    <p className="mt-1 line-clamp-3 text-sm leading-6 text-ink-muted">{doc.description}</p>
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
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Globe2, Plus } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";

// Admin -> Country guides (Phase 1, task 8): one practical guide per study destination, in
// English and Bangla, shown on /destinations/<country> once published.

const PART_LABELS = {
  summary: "summary", costs: "costs", englishTests: "English tests", visaSteps: "visa steps", timeline: "timeline", paperwork: "paperwork",
  visaChecklist: "after-offer visa checklist", housingTips: "housing tips", preDeparture: "before you fly",
};
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminCountryGuides() {
  const [state, setState] = useState({ loading: true, guides: [], error: "" });

  useEffect(() => {
    let ignore = false;
    api("/admin/country-guides")
      .then((d) => { if (!ignore) setState({ loading: false, guides: d.guides, error: "" }); })
      .catch((err) => { if (!ignore) setState({ loading: false, guides: [], error: err.message }); });
    return () => { ignore = true; };
  }, []);

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Country guides</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Costs, English tests, visa steps, a timeline and the paperwork to prepare in Bangladesh, in English and Bangla, plus the after-offer checklists students see once they have an offer.
            Published guides appear on each country page. Check every figure against the official sources before publishing.
          </p>
        </div>
        <Link to="/admin/country-guides/new" className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} aria-hidden="true" /> New guide
        </Link>
      </div>

      {state.loading && <div className="mt-6 h-48 animate-pulse rounded-xl bg-line" aria-busy="true" />}
      {state.error && <p role="alert" className="mt-6 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}

      {!state.loading && !state.error && state.guides.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">
          <Globe2 size={24} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
          No guides yet. Write one with <strong>New guide</strong>, or bring in the seven starter drafts with{" "}
          <code className="rounded bg-page px-1">npm run import:country-guides</code> in the backend folder.
        </div>
      )}

      {state.guides.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Country</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Checked</th>
                <th scope="col" className="px-4 py-3">Still empty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {state.guides.map((g) => {
                const gaps = [
                  ...g.gaps.en.map((p) => `English ${PART_LABELS[p]}`),
                  ...g.gaps.bn.map((p) => `Bangla ${PART_LABELS[p]}`),
                ];
                return (
                  <tr key={g._id}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/country-guides/${g._id}`} className="font-medium text-ink hover:text-brand-text hover:underline">{g.country}</Link>
                    </td>
                    <td className="px-4 py-3"><Badge tone={g.isPublished ? "brand" : "muted"}>{g.isPublished ? "Published" : "Draft"}</Badge></td>
                    <td className="px-4 py-3 text-ink-muted">{g.checkedAt ? fmtDate(g.checkedAt) : <Badge tone="warm">Not checked</Badge>}</td>
                    <td className="px-4 py-3 text-ink-muted">{gaps.length ? gaps.join(", ") : "Nothing: complete"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

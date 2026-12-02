import Opportunity from "../models/opportunity.js";
import SavedSearch from "../models/savedSearch.js";
import User from "../models/user.js";
import { buildFilter } from "./opportunityFilter.js";
import { notify } from "./notify.js";

// ============================================================================
// Saved-search alerts (Module 20). When an admin PUBLISHES an opportunity, every student whose
// saved search matches it (and who has alerts on) gets one notification (+ email if they allow
// emails). Matching uses the SAME buildFilter as the Explorer, so "it matches" always means
// "it would appear in that search on the Explorer page".
// ============================================================================

const DEGREE_NAMES = { bachelor: "Bachelor's", master: "Master's", phd: "PhD", other: "Other degree" };
const FUNDING_NAMES = {
  "fully-funded": "Fully funded",
  "partially-funded": "Partly funded",
  "self-funded": "Self-funded",
  "not-applicable": "Funding not applicable",
};
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (slug) => capital(String(slug).replace(/-/g, " "));

// Saved filters as the Explorer's address would have them: only the filled-in ones, as text.
export const asQuery = (filters = {}) =>
  Object.fromEntries(
    Object.entries(filters)
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
      .map(([k, v]) => [k, String(v).trim()])
  );

// A readable name for a search, e.g. "Fully funded · Master's · Germany".
export function describeFilters(filters = {}) {
  const f = asQuery(filters);
  const parts = [];
  if (f.funding) parts.push(FUNDING_NAMES[f.funding] || words(f.funding));
  if (f.degree) parts.push(DEGREE_NAMES[f.degree] || words(f.degree));
  if (f.type) parts.push(words(f.type));
  if (f.country) parts.push(f.country);
  if (f.subject) parts.push(f.subject);
  if (f.category) parts.push(f.category === "none" ? "No category" : words(f.category));
  if (f.ielts) parts.push(`IELTS ${f.ielts} or less`);
  if (f.search) parts.push(`"${f.search}"`);
  const name = parts.join(" · ") || "All opportunities";
  return name.length > 80 ? `${name.slice(0, 79)}…` : name;
}

// Two searches are "the same" when their filters are the same (ignoring capital letters).
export const sameFilters = (a, b) => {
  const norm = (f) => JSON.stringify(Object.entries(asQuery(f)).map(([k, v]) => [k, v.toLowerCase()]).sort());
  return norm(a) === norm(b);
};

const formatDay = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Tells everyone whose saved search matches this (just published) opportunity.
// Never throws: publishing must never fail because of an alert. Returns how many were alerted.
// Each student is alerted at most ONCE per opportunity (even if several of their searches match,
// or the opportunity is unpublished and published again), thanks to the dedupeKey.
// One small database check per saved search: fine for hundreds of searches. With many thousands,
// this would move to a background job.
export async function notifyMatchingSearches(opportunity) {
  let alerted = 0;
  try {
    if (!opportunity || opportunity.status !== "published") return 0;
    const searches = await SavedSearch.find({ alertsEnabled: true }).sort({ createdAt: 1 }).lean();
    if (searches.length === 0) return 0;

    // Blocked accounts get no alerts.
    const userIds = [...new Set(searches.map((s) => String(s.user)))];
    const active = new Set(
      (await User.find({ _id: { $in: userIds }, isActive: true }).select("_id").lean()).map((u) => String(u._id))
    );

    const done = new Set();
    for (const search of searches) {
      const userId = String(search.user);
      if (!active.has(userId) || done.has(userId)) continue;

      // open: "1" = only still-open opportunities; publicOnly = published only (as the public sees it).
      const filter = buildFilter({ ...asQuery(search.filters), open: "1" }, { publicOnly: true });
      const matches = await Opportunity.exists({ ...filter, _id: opportunity._id });
      if (!matches) continue;
      done.add(userId);

      const created = await notify(search.user, {
        type: "opportunity-match",
        title: `New match: ${opportunity.title}`,
        message:
          `"${opportunity.title}"${opportunity.country ? ` (${opportunity.country})` : ""} matches your saved search "${search.name}".` +
          (opportunity.deadline ? ` Deadline: ${formatDay(opportunity.deadline)}.` : ""),
        link: `/opportunities/${opportunity._id}`,
        dedupeKey: `match-${opportunity._id}`,
        email: true,
      });
      if (created) {
        alerted += 1;
        await SavedSearch.updateOne({ _id: search._id }, { $set: { lastMatchedAt: new Date() } });
      }
    }
  } catch (error) {
    console.error("Saved-search alert error:", error.message);
  }
  return alerted;
}

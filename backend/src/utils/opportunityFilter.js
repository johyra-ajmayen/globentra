import { escapeRegex } from "./escapeRegex.js";
import { text } from "./requestHelpers.js";
import { LINK_STATUSES } from "./linkCheck.js";

// Link results an admin should look at.
export const LINK_PROBLEMS = ["moved", "unsure", "broken", "blocked"];

// Shared by the Opportunity Explorer (opportunityController) and saved-search alerts
// (utils/searchAlerts.js), so a saved search always matches exactly what the Explorer shows.

const DAY = 24 * 60 * 60 * 1000; // one day in milliseconds

// Builds the MongoDB filter from the URL:
// ?search=&type=&category=&country=&degree=&funding=&status=&verified=
// Exported so the filter logic can be tested without a database.
export const buildFilter = (query, { publicOnly }) => {
  const filter = {};

  if (publicOnly) filter.status = "published"; // the public never sees drafts or archived items
  else if (text(query.status)) filter.status = text(query.status);

  if (text(query.type)) filter.type = text(query.type);
  if (text(query.country)) filter.country = text(query.country);
  if (text(query.degree)) filter.degreeLevels = text(query.degree); // matches if the list contains it
  if (text(query.funding)) filter.fundingType = text(query.funding);

  // Category: a slug like "scholarships", or "none" for entries that have no category yet
  const category = text(query.category);
  if (category === "none") {
    filter.$and = [{ $or: [{ categories: { $exists: false } }, { categories: { $size: 0 } }] }];
  } else if (category) {
    filter.categories = category; // matches if the list contains it
  }

  // Verified filter: ?verified=true or ?verified=false
  const verified = text(query.verified);
  if (verified === "true" || verified === "false") filter.verified = verified === "true";

  // Official-link health (admin only): ?link=problems | unchecked | ok | moved | unsure | broken | blocked
  const link = publicOnly ? "" : text(query.link);
  if (link === "problems") filter["linkCheck.status"] = { $in: LINK_PROBLEMS };
  else if (link === "unchecked") filter["linkCheck.status"] = { $exists: false };
  else if (LINK_STATUSES.includes(link)) filter["linkCheck.status"] = link;

  // Deadline filter (admin): soon (next 30 days), overdue, or noddl (no deadline)
  const deadline = text(query.deadline);
  if (deadline === "soon") {
    const now = new Date();
    filter.deadline = { $gte: now, $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) };
  } else if (deadline === "overdue") {
    filter.deadline = { $lt: new Date() };
  } else if (deadline === "noddl") {
    filter.deadline = null;
  }

  const search = text(query.search);
  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" }; // "i" = ignore capital letters
    filter.$or = [{ title: pattern }, { organization: pattern }, { country: pattern }];
  }

  // --- Module 17: student-friendly filters. Extra conditions are added to $and, so they combine
  //     safely with the search ($or) and the "no category" filter above. ---
  const extra = [];

  // Subject: ?subject=computer -> listings whose subjects or title mention it
  const subject = text(query.subject);
  if (subject) {
    const pattern = { $regex: escapeRegex(subject), $options: "i" };
    extra.push({ $or: [{ subjects: pattern }, { title: pattern }] });
  }

  // My IELTS score: ?ielts=6.5 -> listings whose stated minimum is at or below it, plus those with
  // no stated minimum (many programmes don't publish one single number; students should check).
  const ielts = Number(text(query.ielts));
  if (text(query.ielts) && Number.isFinite(ielts) && ielts >= 0 && ielts <= 9) {
    extra.push({ $or: [{ ieltsMin: null }, { ieltsMin: { $lte: ielts } }] });
  }

  // Still open: ?open=1 -> no deadline, or a deadline that has not passed (open until the end of its day)
  if (text(query.open) === "1") {
    extra.push({ $or: [{ deadline: null }, { deadline: { $gte: new Date(Date.now() - DAY) } }] });
  }

  if (extra.length) filter.$and = [...(filter.$and || []), ...extra];
  return filter;
};

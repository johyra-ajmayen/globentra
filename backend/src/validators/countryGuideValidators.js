import { z } from "zod";

// Country guides (Phase 1, task 8). As in the other admin validators there are no ".default()"
// values: a partial update must never wipe saved text.

const paragraph = (label, max = 3000) => z.string().trim().max(max, `${label} is too long`);
const list = (label) => z.array(z.string().trim().min(2, `Each ${label} needs at least 2 characters`).max(400, `A ${label} is too long`))
  .max(15, `Use up to 15 ${label}s`);

const guideText = z.object({
  summary: paragraph("The summary", 1000),
  costs: paragraph("The costs text"),
  englishTests: paragraph("The English tests text"),
  visaSteps: list("visa step"),
  timeline: list("timeline step"),
  paperwork: list("paperwork item"),
  visaChecklist: list("visa checklist item"),
  housingTips: list("housing tip"),
  preDeparture: list("pre-departure item"),
}).partial().strict();

const amount = (label) => z.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).max(100000000, `${label} is too large`).nullable();

const shape = {
  country: z.string({ error: "Country is required" }).trim().min(2, "Country is required").max(60, "Country name is too long"),
  en: guideText,
  bn: guideText,
  costCurrency: z.string().trim().toUpperCase().regex(/^([A-Z]{3})?$/, "Currency must be a 3-letter code, e.g. EUR"),
  tuitionFrom: amount("Tuition from"),
  tuitionTo: amount("Tuition to"),
  livingPerYear: amount("Living cost"),
  // Cost planner (Phase 5): costs paid once, each in its own currency (e.g. a visa fee in EUR,
  // the flight in BDT).
  oneTimeCosts: z.array(z.object({
    labelEn: z.string({ error: "Each one-time cost needs an English name" }).trim().min(2, "Each one-time cost needs an English name").max(80, "A one-time cost name is too long"),
    labelBn: z.string().trim().max(80, "A one-time cost name is too long").optional(),
    amount: z.number({ error: "Each one-time cost needs an amount" }).min(0, "A one-time cost cannot be negative").max(100000000, "A one-time cost is too large"),
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Each one-time cost needs a 3-letter currency, e.g. EUR or BDT"),
    proofOfFunds: z.boolean().optional(),
  }).strict()).max(12, "Use up to 12 one-time costs"),
  sources: z.array(z.object({
    label: z.string().trim().min(2, "Each source needs a name").max(120, "A source name is too long"),
    // Official pages only: plain web links, never javascript: or similar.
    url: z.string().trim().max(500, "A source link is too long").regex(/^https?:\/\/\S+$/i, "Each source link must start with https://"),
  }).strict()).max(10, "Use up to 10 sources"),
  checkedAt: z.coerce.date({ error: "The checked date is not a valid date" }).nullable(),
  isPublished: z.boolean(),
};

const rules = (g, ctx) => {
  if (g.tuitionFrom != null && g.tuitionTo != null && g.tuitionTo < g.tuitionFrom) {
    ctx.addIssue({ code: "custom", path: ["tuitionTo"], message: "Tuition 'to' cannot be lower than 'from'" });
  }
  if ((g.tuitionFrom != null || g.tuitionTo != null || g.livingPerYear != null) && g.costCurrency === "") {
    ctx.addIssue({ code: "custom", path: ["costCurrency"], message: "Add the currency of the cost figures" });
  }
};

export const countryGuideCreateSchema = z.object(shape).partial().extend({ country: shape.country }).strict().superRefine(rules);
export const countryGuideUpdateSchema = z.object(shape).partial().strict().superRefine(rules);

// A guide can be published only with at least an English summary and one source.
export function publishProblem(guide) {
  if (!guide.en?.summary?.trim()) return "Add an English summary before publishing";
  if (!guide.sources?.length) return "Add at least one official source before publishing";
  return null;
}

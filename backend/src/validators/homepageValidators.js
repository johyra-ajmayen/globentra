import { z } from "zod";
import { HOMEPAGE_STATUSES } from "../models/homepage.js";

// A link is either a relative path ("/opportunities", "#ai-assistant") or a full http(s) URL.
// This blocks dangerous schemes like "javascript:" while allowing internal navigation.
const safeLink = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || v.startsWith("/") || /^https?:\/\/\S+$/i.test(v),
    "Link must be a relative path (/...) or start with http:// or https://"
  );

// Local image files only: /uploads/ (admin uploads) or /images/ (static assets).
const localImage = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || v.startsWith("/uploads/") || v.startsWith("/images/"),
    "Image must be a local path (/images/ or /uploads/)"
  );

const shortText = (max) => z.string().trim().max(max);

const shape = {
  heroHeading: shortText(200),
  heroSubtitle: shortText(1000),
  heroImage: localImage,

  primaryCtaText: shortText(60),
  primaryCtaLink: safeLink,
  secondaryCtaText: shortText(60),
  secondaryCtaLink: safeLink,

  announcementText: shortText(200),
  announcementVisible: z.boolean(),

  howItWorksHeading: shortText(200),
  howItWorksSubtitle: shortText(600),

  // Featured opportunities: real ObjectId strings. Count is capped to keep the page focused.
  featuredOpportunityIds: z
    .array(z.string().trim().regex(/^[a-fA-F0-9]{24}$/, "Invalid opportunity id"))
    .max(6, "Choose at most 6 featured opportunities"),

  featuredDestinations: z
    .array(
      z.object({
        country: shortText(80).refine((v) => v.length > 0, "Country is required"),
        label: shortText(120),
      })
    )
    .max(8, "Choose at most 8 destinations"),

  status: z.enum(HOMEPAGE_STATUSES, { error: "Choose a valid status" }),
};

// The editor always sends the whole configuration, so the update schema matches the full shape.
// Every field is optional so a partial PUT (send only what changed) is also accepted.
export const homepageUpdateSchema = z.object(shape).partial();

// A stricter variant used when we seed the very first configuration.
export const homepageCreateSchema = z.object(shape);
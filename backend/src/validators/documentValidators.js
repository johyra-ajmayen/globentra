import { z } from "zod";
import { DOCUMENT_PURPOSES, DOCUMENT_TYPES } from "../models/documentTemplate.js";

// Uploaded files must live on our own server, never on another website.
// This matches the image rule used by opportunities and the homepage.
export const localFile = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v.startsWith("/uploads/"), "File must be an uploaded file (/uploads/...)");

// Every field, written once.
// IMPORTANT: no ".default()" anywhere. The database model supplies defaults when a record
// is CREATED. If defaults lived here, a partial update would overwrite saved data.
const shape = {
  title: z
    .string({ error: "Title is required" })
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title is too long"),
  description: z.string().trim().max(2000, "Description is too long"),
  category: z.string().trim().max(60, "Category is too long"),
  documentType: z.enum(DOCUMENT_TYPES, { error: "Invalid document type" }),
  purpose: z.enum(DOCUMENT_PURPOSES, { error: "Invalid purpose" }),
  versionLabel: z.string().trim().max(40, "Version label is too long"),
  guidelines: z
    .array(z.string().trim().min(1).max(300, "Guideline line is too long"))
    .max(20, "Too many guidelines"),

  fileUrl: localFile,
  fileName: z.string().trim().min(1, "File name is required").max(200, "File name is too long"),
  fileSize: z.number().int().min(0).max(10 * 1024 * 1024, "File is too large"),
  fileType: z.string().trim().max(100),

  order: z.number().int().min(0, "Order cannot be negative").max(999, "Order is too large"),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
};

// CREATE: a title and a file are required; the rest gets model defaults.
export const documentCreateSchema = z.object(shape).partial().extend({
  title: shape.title,
  fileUrl: shape.fileUrl,
  fileName: shape.fileName,
});

// UPDATE: send only what changed.
export const documentUpdateSchema = z.object(shape).partial();

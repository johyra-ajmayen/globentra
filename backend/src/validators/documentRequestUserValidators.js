import { z } from "zod";
import { SERVICE_TYPES, REQUEST_PRIORITIES } from "../models/documentRequest.js";
import { DOCUMENT_TYPES, DOCUMENT_PURPOSES } from "../models/documentTemplate.js";
import { PRIVATE_FILE_PATTERN } from "../middleware/uploadMiddleware.js";

// A draft must be a file uploaded through POST /api/document-requests/upload, which stores it
// privately. The controller then also checks that the logged-in user is the one who uploaded it.
// (Before, any "/uploads/..." path was accepted, including other people's files.)
export const privateFile = z
  .string()
  .trim()
  .max(300)
  .regex(PRIVATE_FILE_PATTERN, "Please upload your file again before submitting.");

// User-submitted document request schema.
// The user can request three service types: check, correction, or make (create from scratch).
export const createDocumentRequestSchema = z.object({
  serviceType: z.enum(SERVICE_TYPES, { error: "Please select a valid service type" }),

  documentType: z
    .enum(DOCUMENT_TYPES, { error: "Please select a valid document type" })
    .default("other"),

  purpose: z
    .enum(DOCUMENT_PURPOSES, { error: "Please select a valid purpose" })
    .default("general"),

  // A short human-readable label for this request (e.g. "My Harvard SOP")
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(200, "Title is too long"),

  // Optional: the scholarship / job / university they are applying to
  targetOpportunity: z.string().trim().max(200, "Too long").optional().default(""),

  // Optional: the template they based their draft on
  templateId: z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Invalid template ID")
    .optional()
    .nullable()
    .default(null),

  // Brief, instructions, or background information for the admin reviewer
  userNotes: z
    .string()
    .trim()
    .max(2000, "Notes are too long (max 2 000 characters)")
    .optional()
    .default(""),

  // Uploaded draft (populated after user uploads a file; sent as the returned file object)
  userFile: z
    .object({
      fileUrl: privateFile,
      fileName: z.string().trim().min(1, "File name is required").max(200),
      // Size and type are read again from the real file by the server; these are only accepted
      // so older browser tabs keep working.
      fileSize: z.number().int().min(0).max(10 * 1024 * 1024, "File is too large").optional(),
      fileType: z.string().trim().max(100).optional(),
    })
    .nullable()
    .optional()
    .default(null),

  // ISO date string
  targetDeadline: z
    .string()
    .datetime({ offset: true, message: "Invalid date format" })
    .nullable()
    .optional()
    .default(null),

  priority: z.enum(REQUEST_PRIORITIES).optional().default("normal"),
});

// The applicant's answer when the team marks a request "needs-info".
// A new draft is optional (for example when the team asked for a corrected version).
export const replyDocumentRequestSchema = z.object({
  message: z
    .string({ error: "Please write a reply" })
    .trim()
    .min(2, "Please write a reply")
    .max(2000, "Reply is too long (max 2 000 characters)"),
  userFile: z
    .object({
      fileUrl: privateFile,
      fileName: z.string().trim().min(1, "File name is required").max(200),
      fileSize: z.number().int().min(0).optional(),
      fileType: z.string().trim().max(100).optional(),
    })
    .nullable()
    .optional()
    .default(null),
});

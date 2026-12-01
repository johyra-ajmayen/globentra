import { z } from "zod";
import { SERVICE_TYPES, REQUEST_PRIORITIES } from "../models/documentRequest.js";
import { DOCUMENT_TYPES, DOCUMENT_PURPOSES } from "../models/documentTemplate.js";
import { localFile } from "./documentValidators.js";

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
      // Must be a file uploaded to our own server, not an external website link.
      fileUrl: localFile,
      fileName: z.string().trim().min(1, "File name is required").max(200),
      fileSize: z.number().int().min(0).max(10 * 1024 * 1024, "File is too large"),
      fileType: z.string().trim().max(100),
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

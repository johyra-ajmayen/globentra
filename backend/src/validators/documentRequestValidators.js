import { z } from "zod";
import { REQUEST_PRIORITIES, REQUEST_STATUSES } from "../models/documentRequest.js";
import { localFile } from "./documentValidators.js";
import { privateFile } from "./documentRequestUserValidators.js";

// A returned file is normally a new PRIVATE upload. An older "/uploads/..." path is still
// accepted here, but the controller allows it only when it is the file already saved on this
// request (so old reviews can be re-saved without re-uploading).
const uploadedFileObject = z.object({
  fileUrl: z.union([privateFile, localFile], { error: "Please upload the file again before saving." }),
  fileName: z.string().trim().min(1, "File name is required").max(200, "File name is too long"),
  fileSize: z.number().int().min(0).max(10 * 1024 * 1024, "File is too large").optional(),
  fileType: z.string().trim().max(100).optional(),
});

const checklistItem = z.object({
  label: z.string().trim().min(1, "Checklist item cannot be empty").max(200),
  passed: z.boolean(),
  note: z.string().trim().max(300).optional().default(""),
});

// Admin review update schema (all fields optional so partial updates work cleanly).
export const adminUpdateDocumentRequestSchema = z
  .object({
    status: z.enum(REQUEST_STATUSES, { error: "Invalid request status" }),
    priority: z.enum(REQUEST_PRIORITIES, { error: "Invalid priority" }),
    score: z.number().int().min(0, "Score must be 0–100").max(100, "Score must be 0–100").nullable(),
    adminFeedback: z.string().trim().max(5000, "Feedback is too long"),
    checklist: z.array(checklistItem).max(25, "Too many checklist items"),
    correctedFile: uploadedFileObject.nullable(),
  })
  .partial();

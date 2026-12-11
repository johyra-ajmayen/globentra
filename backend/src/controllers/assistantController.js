import path from "path";
import { z } from "zod";
import multer from "multer";
import { assistantStatus, generateAssistantReply } from "../utils/aiAssistant.js";
import { loadAiChoice } from "../utils/aiSettings.js";
import { FEEDBACK_KINDS, MAX_CHARS, MIN_CHARS, documentFeedback } from "../utils/documentFeedback.js";
import { docxText } from "../utils/docxText.js";
import { contentMatchesExtension } from "../utils/fileSignature.js";
import { LANGUAGES, normalizeLanguage } from "../utils/messages.js";
import { uploadDraftForFeedback } from "../middleware/uploadMiddleware.js";

// The conversation is sent by the browser each time (newest message last) and is NOT stored on
// the server. Only the latest few messages are accepted, and each one is length-limited.
export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1, "Please type a question").max(2000, "Your message is too long (max 2 000 characters)"),
      })
    )
    .min(1, "Please type a question")
    .max(12, "This conversation is too long. Please start a new one.")
    // (Checks the length first: an empty list is already refused by min(1) above.)
    .refine((list) => list.length > 0 && list[list.length - 1].role === "user", "The last message must be your question"),
  // The language the student reads the site in (Phase 2, task 10). Optional: their saved setting otherwise.
  language: z.enum(LANGUAGES).optional(),
});

// GET /api/assistant/status (public): lets the frontend label the guide honestly.
export const getAssistantStatus = async (req, res) => {
  await loadAiChoice();
  res.json(assistantStatus());
};

// POST /api/assistant/chat (logged-in users)
export const chatWithAssistant = async (req, res) => {
  try {
    const parsed = chatSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const language = parsed.data.language || normalizeLanguage(req.user.language);
    const answer = await generateAssistantReply(parsed.data.messages, req.user, { language });
    res.json(answer);
  } catch (error) {
    if (error.status === 501) return res.status(501).json({ message: error.message });
    console.error("Assistant error:", error.message);
    res.status(500).json({ message: "The guide could not answer right now. Please try again." });
  }
};

// ---------- POST /api/assistant/feedback (logged-in users; Phase 2, task 10) ----------
// A free first check of a statement of purpose or CV. The draft comes as a Word/text file
// (multipart field "file") or as pasted text ("text"). It is read in memory and never stored.

const feedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS, { message: "Choose what the document is: a statement of purpose or a CV." }),
  language: z.enum(LANGUAGES).optional(),
  text: z.string().max(MAX_CHARS * 2, "The text is too long (max 20 000 characters).").optional(),
});

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

// The text inside the uploaded file (checked by content, not just by its name).
function textFromFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === ".docx") {
    if (!contentMatchesExtension(file.buffer, ".docx")) throw badRequest("This file is not a real Word (.docx) document.");
    return docxText(file.buffer);
  }
  // .txt: must be readable UTF-8 text, not a renamed program or picture.
  if (file.buffer.includes(0)) throw badRequest("This file is not plain text.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(file.buffer).replace(/^﻿/, "");
  } catch {
    throw badRequest("This text file could not be read. Please save it as UTF-8, or paste the text instead.");
  }
}

export const getDocumentFeedback = async (req, res) => {
  try {
    try {
      await new Promise((resolve, reject) => uploadDraftForFeedback(req, res, (err) => (err ? reject(err) : resolve())));
    } catch (err) {
      if (err.code === "LIMIT_FILE_SIZE") throw badRequest("The file is too large (max 2 MB).");
      if (err instanceof multer.MulterError || /allowed/.test(err.message || "")) throw badRequest(err.message);
      throw err;
    }

    const parsed = feedbackSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw badRequest(parsed.error.issues[0].message);

    const text = (req.file ? textFromFile(req.file) : parsed.data.text || "").trim();
    if (!text) throw badRequest("Upload a Word or text file, or paste your text.");
    if (text.length < MIN_CHARS) throw badRequest("The text is too short to review (at least 100 characters).");
    if (text.length > MAX_CHARS) throw badRequest("The text is too long (max 20 000 characters, about 3 000 words).");

    const language = parsed.data.language || normalizeLanguage(req.user.language);
    res.json(await documentFeedback(text, parsed.data.kind, language));
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error("Document feedback error:", error.message);
    res.status(500).json({ message: "The feedback could not be prepared right now. Please try again." });
  }
};

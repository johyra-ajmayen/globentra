// Recognises a file by its first bytes (its "signature" or "magic number"), not by the name or
// the MIME type the browser sends, which anyone can fake. A script renamed to "cv.pdf" is refused.
//
// detectFileType(buffer) -> "pdf" | "docx" | "doc" | "jpg" | "png" | "webp" | null

const startsWith = (buffer, bytes, offset = 0) =>
  buffer.length >= offset + bytes.length && bytes.every((byte, i) => buffer[offset + i] === byte);
const ascii = (text) => [...text].map((c) => c.charCodeAt(0));

export function detectFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // PDF: "%PDF-"
  if (startsWith(buffer, ascii("%PDF-"))) return "pdf";

  // JPEG: FF D8 FF
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return "jpg";

  // PNG: 89 "PNG" 0D 0A 1A 0A
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";

  // WebP: "RIFF" <size> "WEBP"
  if (startsWith(buffer, ascii("RIFF")) && startsWith(buffer, ascii("WEBP"), 8)) return "webp";

  // DOCX is a ZIP file ("PK" 03 04) that contains Word's own parts ("word/..." and the
  // "[Content_Types].xml" list). A plain ZIP or another Office format is not a DOCX.
  if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) {
    const text = buffer.toString("latin1");
    return text.includes("[Content_Types].xml") && text.includes("word/") ? "docx" : null;
  }

  // Old Word .doc: the Office "compound file" header D0 CF 11 E0 A1 B1 1A E1.
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "doc";

  return null;
}

// Which detected types each file extension may really be.
const TYPES_BY_EXT = {
  ".pdf": ["pdf"],
  ".docx": ["docx"],
  ".doc": ["doc"],
  ".jpg": ["jpg"],
  ".jpeg": ["jpg"],
  ".png": ["png"],
  ".webp": ["webp"],
};

// True when the file's content really is what its extension says.
export function contentMatchesExtension(buffer, ext) {
  const allowed = TYPES_BY_EXT[String(ext || "").toLowerCase()];
  return Boolean(allowed && allowed.includes(detectFileType(buffer)));
}

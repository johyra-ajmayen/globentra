import zlib from "node:zlib";

// ============================================================================
// Reads the plain text of a Word (.docx) file, with no extra package (Phase 2, task 10).
// A .docx is a zip archive; the text is in "word/document.xml". We find that one entry through
// the zip's directory, unpack it with Node's built-in zlib (with a size cap, so a tiny file that
// unpacks to gigabytes cannot exhaust memory), and turn its XML into paragraphs of text.
// Returns the text, or throws an error with status 400 when the file is not a readable .docx.
// ============================================================================

const MAX_XML_BYTES = 8 * 1024 * 1024; // the unpacked document.xml may be at most 8 MB
const EOCD = 0x06054b50; // "end of central directory" record
const CENTRAL = 0x02014b50; // one entry in the central directory
const LOCAL = 0x04034b50; // the header in front of each stored file

const unreadable = () => Object.assign(new Error("This Word file could not be read. Please save it again as .docx, or paste the text instead."), { status: 400 });

// The zip's directory sits at the end: find its "end" record (it may be followed by a comment).
function findEndRecord(buffer) {
  const stop = Math.max(0, buffer.length - 22 - 0xffff);
  for (let i = buffer.length - 22; i >= stop; i -= 1) {
    if (buffer.readUInt32LE(i) === EOCD) return i;
  }
  return -1;
}

function documentXml(buffer) {
  const end = findEndRecord(buffer);
  if (end < 0) throw unreadable();
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  for (let n = 0; n < count && at + 46 <= buffer.length; n += 1) {
    if (buffer.readUInt32LE(at) !== CENTRAL) throw unreadable();
    const method = buffer.readUInt16LE(at + 10);
    const packedSize = buffer.readUInt32LE(at + 20);
    const nameLength = buffer.readUInt16LE(at + 28);
    const extraLength = buffer.readUInt16LE(at + 30);
    const commentLength = buffer.readUInt16LE(at + 32);
    const localAt = buffer.readUInt32LE(at + 42);
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength);
    if (name === "word/document.xml") {
      if (localAt + 30 > buffer.length || buffer.readUInt32LE(localAt) !== LOCAL) throw unreadable();
      const start = localAt + 30 + buffer.readUInt16LE(localAt + 26) + buffer.readUInt16LE(localAt + 28);
      const packed = buffer.subarray(start, start + packedSize);
      if (method === 0) return packed.toString("utf8"); // stored without compression
      if (method !== 8) throw unreadable(); // Word only uses "deflate"
      try {
        return zlib.inflateRawSync(packed, { maxOutputLength: MAX_XML_BYTES }).toString("utf8");
      } catch {
        throw unreadable();
      }
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  throw unreadable();
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, code) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()];
    const value = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return value > 0 && value < 0x110000 ? String.fromCodePoint(value) : "";
  });

// Word XML -> text: one line per paragraph, tabs and line breaks kept, every other tag removed.
export function xmlToText(xml) {
  return decode(
    xml
      .replace(/<w:tab\/>/g, "\t")
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function docxText(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) throw unreadable();
  return xmlToText(documentXml(buffer));
}

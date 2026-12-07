import { putFile, statFile } from "./storage.js";
import { DOCX_MIME, TEMPLATES, starterTemplateFile } from "../seed/templateLibrary.js";

// Rebuilds any missing starter template file (seed-*.docx). On free hosting (Render's free plan,
// no object storage) the disk is wiped on every deploy and restart, so the template list showed
// templates whose files were gone: no preview and no download. These files are generated from
// code, so the server simply writes back the missing ones when it starts. It never changes the
// database and never overwrites a file that exists. Returns how many files it wrote.
export async function restoreStarterTemplateFiles() {
  let restored = 0;
  for (const item of TEMPLATES) {
    const { fileName, buffer } = starterTemplateFile(item);
    const key = `uploads/${fileName}`;
    if (await statFile(key)) continue;
    try {
      await putFile(key, buffer, DOCX_MIME);
      restored += 1;
    } catch (error) {
      if (error.code !== "EEXIST") throw error; // written in the meantime: fine
    }
  }
  return restored;
}

import "dotenv/config";
import mongoose from "mongoose";
import DocumentTemplate from "../models/documentTemplate.js";
import { putFile, statFile } from "../utils/storage.js";
import { DOCX_MIME, TEMPLATES, starterTemplateFile } from "./templateLibrary.js";


// Run with: npm run seed:documents
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    let created = 0;
    let updatedFiles = 0;

    for (const item of TEMPLATES) {
      const { fileName, buffer } = starterTemplateFile(item);
      const fileUrl = `/uploads/${fileName}`;
      // Saved through the storage layer: a local folder, or the S3/R2 bucket in production.
      if (!(await statFile(`uploads/${fileName}`))) {
        await putFile(`uploads/${fileName}`, buffer, DOCX_MIME);
        updatedFiles += 1;
      }

      // The displayed file name must match the file the browser actually downloads.
      const record = {
        title: item.title,
        description: item.description,
        category: item.category,
        documentType: item.documentType,
        purpose: item.purpose,
        versionLabel: item.versionLabel,
        guidelines: item.guidelines,
        fileUrl,
        fileSize: buffer.length,
        fileType: DOCX_MIME,
        order: item.order,
        isActive: true,
        isFeatured: Boolean(item.isFeatured),
      };

      // $setOnInsert preserves admin edits. Older seed records used a friendly
      // display name but served a "seed-" file, so repair only those records.
      const existing = await DocumentTemplate
        .findOne({ slug: item.slug }, "fileUrl fileName")
        .lean();

      const update = { $setOnInsert: { ...record, fileName } };
      if (existing && existing.fileUrl === fileUrl && existing.fileName !== fileName) {
        update.$setOnInsert = record;
        update.$set = { fileName };
      }

      const result = await DocumentTemplate.updateOne(
        { slug: item.slug },
        update,
        { upsert: true }
      );
      created += result.upsertedCount;
    }

    console.log(
      `Document templates: ${created} created, ${TEMPLATES.length - created} already existed (${updatedFiles} files written to uploads).`
    );
  } catch (error) {
    console.error("Seed document templates failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();

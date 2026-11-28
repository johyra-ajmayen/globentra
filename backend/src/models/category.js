import mongoose from "mongoose";

// "category" = stored on opportunities.  "degree" / "funding" = a shortcut that applies a filter.
export const CATEGORY_KINDS = ["category", "degree", "funding"];

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // The slug is the short, URL-safe identifier, like "masters-programs". It must be unique.
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, default: "" },

    // The name of a lucide icon. The frontend maps it to a real icon and falls back to a globe
    // if the name is unknown, so a wrong name can never crash the page.
    icon: { type: String, trim: true, default: "globe" },

    kind: { type: String, enum: CATEGORY_KINDS, default: "category" },

    // Only used by shortcuts: for kind "degree" this is "master", for "funding" it is "fully-funded"
    filterValue: { type: String, trim: true, default: "" },

    order: { type: Number, default: 0 },        // the order tiles are shown in
    isActive: { type: Boolean, default: true }, // inactive categories are hidden from the public site
  },
  { timestamps: true }
);

const Category = mongoose.model("Category", categorySchema);
export default Category;
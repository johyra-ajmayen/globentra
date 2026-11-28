import Category from "../models/category.js";

// GET /api/categories  (public) -> the active categories, in the order the admin chose
export const listCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ order: 1, name: 1 });
    res.json({ categories });
  } catch (error) {
    console.error("List categories error:", error.message);
    res.status(500).json({ message: "Could not load categories" });
  }
};
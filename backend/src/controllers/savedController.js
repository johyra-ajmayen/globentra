import mongoose from "mongoose";
import SavedOpportunity from "../models/savedOpportunity.js";
import Opportunity from "../models/opportunity.js";

// GET /api/saved  -> the full opportunities this user saved (newest save first)
export const listSaved = async (req, res) => {
  try {
    const saved = await SavedOpportunity.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      // populate = replace the stored id with the real opportunity.
      // "match" keeps only published ones. A draft or unpublished entry becomes null.
      .populate({ path: "opportunity", match: { status: "published" } });

    const opportunities = saved
      .filter((s) => s.opportunity) // drop the nulls
      .map((s) => ({ ...s.opportunity.toObject(), savedAt: s.createdAt }));

    res.json({ opportunities });
  } catch (error) {
    console.error("List saved error:", error.message);
    res.status(500).json({ message: "Could not load your saved opportunities" });
  }
};

// GET /api/saved/ids  -> only the ids, so every card knows if its bookmark should look filled
export const getSavedIds = async (req, res) => {
  try {
    const saved = await SavedOpportunity.find({ user: req.user._id }).select("opportunity");
    res.json({ ids: saved.map((s) => s.opportunity.toString()) });
  } catch (error) {
    console.error("Saved ids error:", error.message);
    res.status(500).json({ message: "Could not load your saved list" });
  }
};

// POST /api/saved/:opportunityId
export const saveOpportunity = async (req, res) => {
  try {
    const { opportunityId } = req.params;
    if (!mongoose.isValidObjectId(opportunityId)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }

    // Only published opportunities can be saved
    const exists = await Opportunity.exists({ _id: opportunityId, status: "published" });
    if (!exists) return res.status(404).json({ message: "Opportunity not found" });

    try {
      await SavedOpportunity.create({ user: req.user._id, opportunity: opportunityId });
    } catch (error) {
      // 11000 = "duplicate key": it was already saved. That is fine, so we ignore it.
      if (error.code !== 11000) throw error;
    }
    res.json({ saved: true });
  } catch (error) {
    console.error("Save error:", error.message);
    res.status(500).json({ message: "Could not save this opportunity" });
  }
};

// DELETE /api/saved/:opportunityId
export const unsaveOpportunity = async (req, res) => {
  try {
    const { opportunityId } = req.params;
    if (!mongoose.isValidObjectId(opportunityId)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    await SavedOpportunity.deleteOne({ user: req.user._id, opportunity: opportunityId });
    res.json({ saved: false });
  } catch (error) {
    console.error("Unsave error:", error.message);
    res.status(500).json({ message: "Could not remove this opportunity" });
  }
};
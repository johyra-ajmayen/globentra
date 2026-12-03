import mongoose from "mongoose";
import SavedSearch, { MAX_SAVED_SEARCHES } from "../models/savedSearch.js";
import { createSavedSearchSchema, updateSavedSearchSchema } from "../validators/savedSearchValidators.js";
import { asQuery, describeFilters, sameFilters } from "../utils/searchAlerts.js";
import { stripUndefined } from "../utils/requestHelpers.js";

// Saved searches + alerts (Module 20). Every query includes { user }, so people only ever
// see and change their OWN searches.

const firstIssue = (result) => result.error.issues[0].message;

// GET /api/saved-searches
export const listMySearches = async (req, res) => {
  const searches = await SavedSearch.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ searches, max: MAX_SAVED_SEARCHES });
};

// POST /api/saved-searches   { name?, filters: { type, country, degree, ... }, alertsEnabled? }
export const createSearch = async (req, res) => {
  const result = createSavedSearchSchema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });

  const filters = asQuery(stripUndefined(result.data.filters));
  if (filters.ielts) filters.ielts = Number(filters.ielts);
  if (Object.keys(filters).length === 0) {
    return res.status(400).json({ message: "Choose at least one filter before saving a search" });
  }

  const mine = await SavedSearch.find({ user: req.user._id }).select("name filters").lean();
  if (mine.length >= MAX_SAVED_SEARCHES) {
    return res.status(400).json({ message: `You can save up to ${MAX_SAVED_SEARCHES} searches. Delete one to save another.` });
  }
  const duplicate = mine.find((s) => sameFilters(s.filters, filters));
  if (duplicate) {
    return res.status(409).json({ message: `You already saved this search as "${duplicate.name}"`, searchId: duplicate._id });
  }

  const search = await SavedSearch.create({
    user: req.user._id,
    name: result.data.name || describeFilters(filters, req.user.language),
    filters,
    alertsEnabled: result.data.alertsEnabled,
  });
  res.status(201).json({ search });
};

// PATCH /api/saved-searches/:id   { name?, alertsEnabled? }
export const updateSearch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid search id" });
  const result = updateSavedSearchSchema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  const data = stripUndefined(result.data);
  if (Object.keys(data).length === 0) return res.status(400).json({ message: "Nothing to update" });

  const search = await SavedSearch.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: data },
    { returnDocument: "after", runValidators: true }
  );
  if (!search) return res.status(404).json({ message: "Saved search not found" });
  res.json({ search });
};

// DELETE /api/saved-searches/:id
export const deleteSearch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid search id" });
  const deleted = await SavedSearch.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) return res.status(404).json({ message: "Saved search not found" });
  res.json({ message: "Saved search deleted" });
};

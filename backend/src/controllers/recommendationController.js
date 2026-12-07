import User from "../models/user.js";
import { studyProfileSchema } from "../validators/studyProfileValidators.js";
import { englishOf, isProfileSet, profileStatus, recommendFor } from "../utils/recommendations.js";

// The student's study profile and the recommendations made from it (feature 1).
// Everything here concerns the signed-in person's OWN account.

const EMPTY = {
  degree: "", fields: [], countries: [], ieltsScore: null, funding: "",
  currentLevel: "", backgroundSubject: "", cgpa: null, cgpaScale: 4, budgetBdt: null, englishTest: "", englishScore: null,
  onboardedAt: null, updatedAt: null,
};
// What the website gets. Older profiles with only an IELTS score show it as the IELTS test.
const view = (p) => {
  const profile = { ...EMPTY, ...(p || {}) };
  const english = englishOf(profile);
  return { ...profile, englishTest: english.test, englishScore: english.score };
};
// complete = enough to recommend from; status = what the dashboard still asks for.
const answer = (p) => ({ profile: view(p), complete: isProfileSet(p), status: profileStatus(view(p)) });

// GET /api/account/study-profile
export const getStudyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("studyProfile").lean();
    res.json(answer(user?.studyProfile));
  } catch (error) {
    console.error("Study profile error:", error.message);
    res.status(500).json({ message: "Could not load your study profile" });
  }
};

// PUT /api/account/study-profile   body: see validators/studyProfileValidators.js
export const updateStudyProfile = async (req, res) => {
  try {
    const parsed = studyProfileSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
    const now = new Date();
    const before = await User.findById(req.user._id).select("studyProfile.onboardedAt").lean();
    const user = await User.findByIdAndUpdate(
      req.user._id,
      // Saving also counts as finishing the profile step after sign-up.
      { $set: { studyProfile: { ...parsed.data, onboardedAt: before?.studyProfile?.onboardedAt || now, updatedAt: now } } },
      { returnDocument: "after", runValidators: true }
    ).select("studyProfile").lean();
    res.json({ message: "Study profile saved.", ...answer(user.studyProfile) });
  } catch (error) {
    console.error("Update study profile error:", error.message);
    res.status(500).json({ message: "Could not save your study profile" });
  }
};

// POST /api/account/study-profile/skip   -> "not now" on the profile step after sign-up
export const skipProfileStep = async (req, res) => {
  try {
    await User.updateOne({ _id: req.user._id, "studyProfile.onboardedAt": null }, { $set: { "studyProfile.onboardedAt": new Date() } });
    const user = await User.findById(req.user._id).select("studyProfile").lean();
    res.json(answer(user?.studyProfile));
  } catch (error) {
    console.error("Skip profile step error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

// GET /api/account/recommendations?limit=6
export const getMyRecommendations = async (req, res) => {
  try {
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 6));
    const user = await User.findById(req.user._id).select("studyProfile").lean();
    const profileSet = isProfileSet(user?.studyProfile);
    const recommendations = profileSet ? await recommendFor({ ...user, _id: req.user._id }, { limit }) : [];
    res.json({ profileSet, recommendations });
  } catch (error) {
    console.error("Recommendations error:", error.message);
    res.status(500).json({ message: "Could not load your recommendations" });
  }
};

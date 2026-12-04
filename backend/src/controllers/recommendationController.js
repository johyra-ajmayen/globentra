import User from "../models/user.js";
import { studyProfileSchema } from "../validators/studyProfileValidators.js";
import { isProfileSet, recommendFor } from "../utils/recommendations.js";

// The student's study profile and the recommendations made from it (feature 1).
// Everything here concerns the signed-in person's OWN account.

const EMPTY = { degree: "", fields: [], countries: [], ieltsScore: null, funding: "", updatedAt: null };
const view = (p) => ({ ...EMPTY, ...(p || {}) });

// GET /api/account/study-profile
export const getStudyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("studyProfile").lean();
    res.json({ profile: view(user?.studyProfile), complete: isProfileSet(user?.studyProfile) });
  } catch (error) {
    console.error("Study profile error:", error.message);
    res.status(500).json({ message: "Could not load your study profile" });
  }
};

// PUT /api/account/study-profile   body: { degree, fields, countries, ieltsScore, funding }
export const updateStudyProfile = async (req, res) => {
  try {
    const parsed = studyProfileSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { studyProfile: { ...parsed.data, updatedAt: new Date() } } },
      { returnDocument: "after", runValidators: true }
    ).select("studyProfile").lean();
    res.json({ message: "Study profile saved.", profile: view(user.studyProfile), complete: isProfileSet(user.studyProfile) });
  } catch (error) {
    console.error("Update study profile error:", error.message);
    res.status(500).json({ message: "Could not save your study profile" });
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

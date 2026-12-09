// Adds the starter "after an offer" lists (visa checklist, housing tips, before you fly) from
// src/seed/guides/country-guides.json to the country guides that are ALREADY in the database
// (Phase 3, task 14 follow-up). The command line is src/seed/fillAfterOffer.js.
//
// Safe by design:
// - a list is filled only when it is empty in BOTH English and Bangla, so nothing an admin
//   wrote is ever replaced;
// - nothing else in the guide changes (not the text, sources, "checked on" date or published state);
// - a rollback empties only the lists that still hold exactly what was added.
import CountryGuide from "../models/countryGuide.js";
import { escapeRegex } from "./escapeRegex.js";

export const AFTER_OFFER_PARTS = ["visaChecklist", "housingTips", "preDeparture"];

const isEmpty = (list) => !Array.isArray(list) || list.length === 0;
const same = (a = [], b = []) => a.length === b.length && a.every((item, i) => item === b[i]);

// What would be added: [{ id, country, parts: { visaChecklist: { en: [...], bn: [...] }, ... } }]
export async function planAfterOfferFill(starterGuides) {
  const plan = [];
  for (const starter of starterGuides) {
    const guide = await CountryGuide.findOne({ country: { $regex: `^${escapeRegex(starter.country)}$`, $options: "i" } })
      .select("country en bn").lean();
    if (!guide) continue; // no guide for this country yet: the normal import adds it whole
    const parts = {};
    for (const part of AFTER_OFFER_PARTS) {
      const en = starter.en?.[part] || [];
      const bn = starter.bn?.[part] || [];
      if (en.length === 0 || en.length !== bn.length) continue;
      if (isEmpty(guide.en?.[part]) && isEmpty(guide.bn?.[part])) parts[part] = { en, bn };
    }
    if (Object.keys(parts).length) plan.push({ id: String(guide._id), country: guide.country, parts });
  }
  return plan;
}

// Fills the planned lists. Checks again that each list is still empty at that moment.
export async function applyAfterOfferFill(plan) {
  let lists = 0;
  for (const item of plan) {
    for (const [part, { en, bn }] of Object.entries(item.parts)) {
      const result = await CountryGuide.updateOne(
        {
          _id: item.id,
          $and: [
            { $or: [{ [`en.${part}`]: { $exists: false } }, { [`en.${part}`]: { $size: 0 } }] },
            { $or: [{ [`bn.${part}`]: { $exists: false } }, { [`bn.${part}`]: { $size: 0 } }] },
          ],
        },
        { $set: { [`en.${part}`]: en, [`bn.${part}`]: bn } },
        { timestamps: false } // the guide's "last updated" stays as the admin left it
      );
      lists += result.modifiedCount;
    }
  }
  return lists;
}

// Undoes applyAfterOfferFill using its log (the plan). Lists an admin has changed since are kept.
export async function rollbackAfterOfferFill(plan) {
  let lists = 0;
  for (const item of plan) {
    const guide = await CountryGuide.findById(item.id).select("en bn").lean();
    if (!guide) continue;
    for (const [part, { en, bn }] of Object.entries(item.parts)) {
      if (!same(guide.en?.[part], en) || !same(guide.bn?.[part], bn)) continue;
      const result = await CountryGuide.updateOne({ _id: item.id }, { $set: { [`en.${part}`]: [], [`bn.${part}`]: [] } }, { timestamps: false });
      lists += result.modifiedCount;
    }
  }
  return lists;
}

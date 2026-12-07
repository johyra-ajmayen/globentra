// English tests in the study profile (Phase 1). Test names are brand names, the same in every
// language; "medium-of-instruction letter" and "no test yet" are translated (english.moi/none).
export const ENGLISH_TESTS = ["ielts", "toefl", "duolingo", "moi", "none"];
const BRAND_NAMES = { ielts: "IELTS", toefl: "TOEFL iBT", duolingo: "Duolingo English Test" };

export const englishTestLabel = (t, test) => BRAND_NAMES[test] || t(`english.${test}`);

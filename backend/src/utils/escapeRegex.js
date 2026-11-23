// Makes user-typed search text safe to use inside a regular expression
// (so typing "c++" searches for "c++" and does not break the pattern)
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Sets the colour theme BEFORE the page is drawn, so there is no flash of the wrong colours.
// A saved choice wins; if there is none, we follow the computer's own setting.
// It is a separate file (not inline in index.html) so the Content-Security-Policy can forbid
// every inline script, which blocks most cross-site scripting attacks.
(function () {
  try {
    var saved = localStorage.getItem("globentra_theme");
    var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
    // The saved language (English or Bangla), so <html lang> is right from the first moment.
    if (localStorage.getItem("globentra_lang") === "bn") document.documentElement.lang = "bn";
  } catch {
    /* storage blocked: keep the light theme */
  }
})();

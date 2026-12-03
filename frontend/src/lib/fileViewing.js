// Helpers for viewing private documents on screen (components/FileViewer.jsx).

// Which viewer a file needs, from its name (or its type): "pdf", "docx" or null (not viewable).
export function viewableKind(fileName = "", fileType = "") {
  const name = String(fileName).toLowerCase();
  if (name.endsWith(".pdf") || fileType === "application/pdf") return "pdf";
  if (name.endsWith(".docx") || fileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  return null;
}

// SECURITY: a Word file comes from a user, and it is drawn inside OUR page (where the login token
// lives). So after drawing, anything that could run code or load outside content is removed:
// scripts, frames, embedded objects, forms, "on..." event attributes, and links other than web,
// email and in-document links. Pictures must be embedded (data:) ones.
export function makeSafe(root) {
  root.querySelectorAll("script, iframe, frame, frameset, object, embed, applet, link, meta, base, form, input, button, textarea, select")
    .forEach((el) => el.remove());
  for (const el of root.querySelectorAll("*")) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction") el.removeAttribute(attr.name);
    }
    if (el.localName === "a") {
      const href = (el.getAttribute("href") || "").trim();
      if (/^(https?:|mailto:)/i.test(href)) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      } else if (!href.startsWith("#")) {
        el.removeAttribute("href");
      }
      el.removeAttribute("xlink:href");
      continue;
    }
    for (const name of ["src", "href", "xlink:href", "srcset", "poster", "background"]) {
      const value = (el.getAttribute(name) || "").trim();
      if (value && !/^(data:|#)/i.test(value)) el.removeAttribute(name);
    }
  }
  return root;
}

// Icons that cannot be seen: axe checks the contrast of TEXT only, so an icon drawn in nearly the
// same colour as the circle or button behind it (e.g. a light icon on a white badge in dark mode)
// passes every other check. This runs inside the page and measures each visible icon (an <svg>
// drawn with currentColor, as lucide icons are) against the solid colour behind it.
// WCAG 2.1 asks 3:1 for parts of the interface and meaningful graphics (success criterion 1.4.11).
//
// Returns "selector-ish description :: ratio" lines for icons below the limit. Icons on a photo or
// gradient (no solid colour behind them) are skipped: there is no single colour to compare with.
export function findFaintIcons(minRatio = 3) {
  // Any CSS colour (rgb, oklab, oklch... Tailwind writes see-through colours as oklab) to
  // { r, g, b, a }, by letting the browser paint one pixel with it.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const cache = new Map();
  const parse = (value) => {
    if (!value || value === "transparent") return null;
    if (cache.has(value)) return cache.get(value);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, alpha] = ctx.getImageData(0, 0, 1, 1).data;
    const colour = alpha ? { r, g, b, a: alpha / 255 } : null;
    cache.set(value, colour);
    return colour;
  };
  const over = (top, bottom) => {
    const a = top.a + bottom.a * (1 - top.a);
    if (!a) return { r: 0, g: 0, b: 0, a: 0 };
    const mix = (k) => (top[k] * top.a + bottom[k] * bottom.a * (1 - top.a)) / a;
    return { r: mix("r"), g: mix("g"), b: mix("b"), a };
  };
  const luminance = ({ r, g, b }) => {
    const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const ratio = (x, y) => { const [a, b] = [luminance(x), luminance(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };

  // The solid colour behind an element: translucent layers are mixed downwards until an opaque
  // one is reached. On a photo or gradient: checked only when the layers above it are nearly
  // solid (a white badge on a photo), mixed over mid-grey; otherwise null (no single colour).
  const backdrop = (el) => {
    const layers = [];
    let onImage = false;
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      // A photo laid under this element's content (photo cards, page headers). It covers this
      // element's own background colour, so it is checked first.
      const photoChild = [...node.children].some((c) => !c.contains(el) && getComputedStyle(c).position === "absolute" && (["IMG", "PICTURE"].includes(c.tagName) || c.querySelector(":scope > img, :scope > picture")));
      if (photoChild) { onImage = true; break; }
      const bg = parse(style.backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 0.99) break;
      }
      if ((style.backgroundImage && style.backgroundImage !== "none") || ["IMG", "VIDEO", "PICTURE"].includes(node.tagName)) { onImage = true; break; }
    }
    let colour = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    if (onImage) {
      const solid = 1 - layers.reduce((left, l) => left * (1 - l.a), 1);
      if (solid < 0.8) return null;
      colour = { r: 128, g: 128, b: 128, a: 1 };
    }
    for (const layer of [...layers].reverse()) colour = over(layer, colour);
    return colour;
  };

  const describe = (el) => {
    const host = el.closest("a,button,[role=button],li,label,span,div");
    const text = (host?.getAttribute("aria-label") || host?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const cls = String(el.getAttribute("class") || "").split(" ").find((c) => c.startsWith("lucide-")) || "svg";
    return `${cls} in <${host?.tagName.toLowerCase()} class="${String(host?.className || "").slice(0, 90)}"> "${text}"`;
  };

  const problems = [];
  for (const svg of document.querySelectorAll("svg")) {
    const box = svg.getBoundingClientRect();
    if (box.width < 8 || box.height < 8) continue;
    const style = getComputedStyle(svg);
    if (style.visibility === "hidden" || style.display === "none") continue;
    let hidden = false;
    for (let node = svg; node; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05) { hidden = true; break; }
    }
    if (hidden) continue;
    // A "loading" placeholder covered by its photo once loaded (components/Photo.jsx).
    const cover = svg.nextElementSibling;
    if (cover?.tagName === "IMG" && cover.complete && cover.naturalWidth > 0 && getComputedStyle(cover).display !== "none") continue;
    // Icons drawn with currentColor (stroke or fill).
    const stroke = svg.getAttribute("stroke");
    const fill = svg.getAttribute("fill");
    if (stroke !== "currentColor" && fill !== "currentColor") continue;
    const colour = parse(style.color);
    const behind = backdrop(svg.parentElement);
    if (!colour || !behind) continue;
    const shown = over(colour, behind);
    const r = ratio(shown, behind);
    if (r < minRatio) problems.push(`${describe(svg)} :: ${r.toFixed(2)}:1`);
  }
  return [...new Set(problems)];
}

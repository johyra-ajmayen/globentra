// Shared by the two tap-and-overlap test files (phone and desktop).
// Every button and link works when tapped ANYWHERE on it, and no text sits on top of other text,
// in English and Bangla, on a phone and a desktop, on the public pages, the customer pages and
// the admin pages. Added after Bangla text at the bottom of the homepage overlapped on phones.
//
// How it works, in a real browser:
// - Taps: the page is scrolled one screen at a time. For every button, link and form control that
//   is fully on the screen, five points are "tapped" (the middle and near each edge): the element
//   found at each point must be the control itself (or something inside it), never a neighbour or a
//   layer lying over it. Fixed bars (the top bar, the chat bubble) are allowed to cover things.
// - Overlap: the boxes of every visible line of text are compared; two different pieces of text
//   may not cover each other (text clipped by its own box, like "…" or line-clamp, is not counted).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

let student, admin, opportunityId;

before(async () => {
  await startStack();
  await clearDatabase();
  const { default: Opportunity } = await import("../../backend/src/models/opportunity.js");
  const { default: ServiceOption } = await import("../../backend/src/models/serviceOption.js");
  const base = {
    status: "published", officialLink: "https://example.com/apply", description: "A programme used by the layout checks, with a long enough description to wrap onto several lines on a phone.",
    requiredDocuments: ["CV", "Statement of purpose"], deadline: new Date(Date.now() + 30 * 86400000), verified: true, lastVerifiedAt: new Date(),
  };
  const opp = await Opportunity.create({ ...base, title: "Erasmus Mundus Joint Master in Sustainable Energy Systems Engineering", type: "scholarship", country: "Germany", organization: "European Commission (Erasmus+)", degreeLevels: ["master"], fundingType: "fully-funded" });
  opportunityId = String(opp._id);
  await Opportunity.create({ ...base, title: "Indian Institute of Science Postdoctoral Research Fellowship", type: "fellowship", country: "India", organization: "Indian Institute of Science", degreeLevels: ["phd"], fundingType: "fully-funded" });
  await Opportunity.create({ ...base, title: "DAAD Study Scholarship for Graduates of All Disciplines", type: "scholarship", country: "Germany", organization: "DAAD", degreeLevels: ["master"], fundingType: "partially-funded" });
  const option = {
    status: "published", summary: "Recognised private hospitals compared for you, with a clear written estimate before you decide.",
    includes: ["A shortlist of three hospitals", "Help with the visa invitation letter", "Airport pick-up arranged"], duration: "2 to 3 weeks", costNote: "Surgery, hospital stay and follow-up visits.",
  };
  await ServiceOption.create({ ...option, service: "medical", title: "Knee replacement in Chennai", country: "India", city: "Chennai", costFrom: 600000, costTo: 900000, tag: "Popular",
    bn: { title: "চেন্নাইয়ে হাঁটু প্রতিস্থাপন", summary: "স্বীকৃত বেসরকারি হাসপাতালগুলোর তুলনা, সিদ্ধান্তের আগে লিখিত আনুমানিক খরচসহ।" } });
  await ServiceOption.create({ ...option, service: "travel", title: "Kerala backwaters family trip", country: "India", city: "Kochi", costFrom: 80000, costTo: 140000 });
  await ServiceOption.create({ ...option, service: "travel", title: "Bangkok city break", country: "Thailand", city: "Bangkok", costFrom: 55000 });
  await ServiceOption.create({ ...option, service: "jobs", title: "Hotel kitchen jobs in Dubai", country: "United Arab Emirates", city: "Dubai" });
  student = await createUser();
  admin = await createUser({ role: "admin" });
});
after(stopStack);

const PUBLIC = [
  "/", "/services", "/services/medical", "/services/travel", "/destinations", "/destinations/Germany", "/destinations/India", "/destinations/Thailand",
  "/opportunities", () => `/opportunities/${opportunityId}`, "/pricing", "/about", "/contact", "/guidance", "/cost-planner",
  "/community", "/document-templates", "/privacy", "/photo-credits", "/login", "/register",
];
const STUDENT = ["/dashboard", "/enquiries", "/applications", "/saved", "/orders", "/settings", "/notifications", "/consultations", "/support", "/recommendations"];
const ADMIN = [
  "/admin", "/admin/users", "/admin/opportunities", "/admin/categories", "/admin/homepage", "/admin/documents", "/admin/guidance",
  "/admin/country-guides", "/admin/orders", "/admin/pricing", "/admin/messages", "/admin/consultations", "/admin/interview-questions",
  "/admin/support", "/admin/ai", "/admin/service-waitlist", "/admin/service-options", "/admin/community", "/admin/site-info",
  "/admin/dev-inbox", "/admin/activity", "/settings",
];

// Runs inside the page: the problems on what is loaded now (the whole page, screen by screen).
async function auditPage(page) {
  return page.evaluate(async () => {
    const problems = new Set();
    const vh = window.innerHeight;
    const vw = document.documentElement.clientWidth;
    const describe = (el) => {
      const text = (el.getAttribute("aria-label") || el.innerText || el.value || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 40);
      return `${el.tagName.toLowerCase()} "${text}"`;
    };
    const inFixedLayer = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos === "fixed" || pos === "sticky") return true;
      }
      return false;
    };
    const visible = (el) => {
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
      if (el.closest("[inert], [aria-hidden='true']")) return false;
      // Inside a closed FAQ item (details): hidden, though the browser still reports a position.
      const closed = el.closest("details:not([open])");
      if (closed && !el.closest("summary")) return false;
      if (el.checkVisibility && !el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 8 && r.height >= 8;
    };
    const controls = () => [...document.querySelectorAll("a[href], button, [role='button'], summary, select, input:not([type='hidden']), textarea")]
      .filter((el) => !el.disabled && !inFixedLayer(el) && visible(el) && !el.closest(".sr-only"));

    // ---------- 1. taps ----------
    // The part of an element its scrolling or clipping ancestors leave visible.
    const clipped = (el, r) => {
      let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.overflowX !== "visible" || s.overflowY !== "visible") {
          const c = n.getBoundingClientRect();
          box = { left: Math.max(box.left, c.left), top: Math.max(box.top, c.top), right: Math.min(box.right, c.right), bottom: Math.min(box.bottom, c.bottom) };
        }
      }
      return box;
    };
    const tapCheck = () => {
      for (const el of controls()) {
        const r = el.getBoundingClientRect();
        // Partly scrolled out of a sideways row (filter chips): the hidden part cannot be tapped
        // anyway, and the visible part is checked once it is scrolled in. Skip it here.
        const v = clipped(el, r);
        if (v.right - v.left < r.width - 2 || v.bottom - v.top < r.height - 2) continue;
        // A link inside a sentence that wraps onto two lines: its box includes bits of the
        // sentence; tap the middle of each of its own lines instead.
        const rects = [...el.getClientRects()];
        if (getComputedStyle(el).display === "inline" && rects.length > 1) {
          for (const lr of rects) {
            if (lr.top < 70 || lr.bottom > vh - 4 || lr.width < 4) continue;
            const hit = document.elementFromPoint(lr.left + lr.width / 2, lr.top + lr.height / 2);
            if (hit && hit !== el && !el.contains(hit) && !inFixedLayer(hit)) { problems.add(`tap on ${describe(el)} lands on ${describe(hit)}`); break; }
          }
          continue;
        }
        if (r.top < 70 || r.bottom > vh - 4 || r.left < 0 || r.right > vw) continue; // not fully on screen (70 = top bar)
        // A control scrolled inside its own row (chips) may be cut by that row: only check visible parts.
        const ix = Math.min(6, r.width / 4), iy = Math.min(6, r.height / 4);
        const points = [
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + ix, r.top + r.height / 2], [r.right - ix, r.top + r.height / 2],
          [r.left + r.width / 2, r.top + iy], [r.left + r.width / 2, r.bottom - iy],
        ];
        for (const [x, y] of points) {
          const hit = document.elementFromPoint(x, y);
          if (!hit || hit === el || el.contains(hit)) continue;
          if (inFixedLayer(hit)) continue; // the top bar, chat bubble or cookie note may lie over it
          // A label wrapping or naming the control counts as the control.
          if (hit.closest("label") && (hit.closest("label").contains(el) || hit.closest("label").htmlFor === el.id)) continue;
          // Something clipping the control (a scrolling chip row): the visible part is what matters.
          const clipper = [...document.elementsFromPoint(x, y)].includes(el);
          if (clipper && getComputedStyle(hit).pointerEvents === "none") continue;
          problems.add(`tap on ${describe(el)} lands on ${describe(hit)}`);
          break;
        }
      }
    };

    // ---------- 2. text on text ----------
    const textBoxes = () => {
      const boxes = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        if (!el || !visible(el) || inFixedLayer(el) || el.closest(".sr-only, [aria-hidden='true'], script, style, noscript, svg")) continue;
        // The area the text can show in: clipped by every ancestor that hides its overflow.
        let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 };
        for (let n = el; n && n !== document.body; n = n.parentElement) {
          const s = getComputedStyle(n);
          if (s.overflowX !== "visible" || s.overflowY !== "visible" || s.webkitLineClamp !== "none") {
            const r = n.getBoundingClientRect();
            clip = { left: Math.max(clip.left, r.left), top: Math.max(clip.top, r.top), right: Math.min(clip.right, r.right), bottom: Math.min(clip.bottom, r.bottom) };
          }
        }
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          const box = { left: Math.max(r.left, clip.left), top: Math.max(r.top, clip.top), right: Math.min(r.right, clip.right), bottom: Math.min(r.bottom, clip.bottom) };
          if (box.right - box.left < 2 || box.bottom - box.top < 4) continue;
          if (box.bottom < 0 || box.top > vh) continue;
          boxes.push({ ...box, el, text: node.textContent.trim().slice(0, 30) });
        }
      }
      return boxes;
    };
    const overlapCheck = () => {
      const boxes = textBoxes();
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i], b = boxes[j];
          if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (w <= 1 || h <= 1) continue;
          const smaller = Math.min((a.right - a.left) * (a.bottom - a.top), (b.right - b.left) * (b.bottom - b.top));
          // Lines that only touch (tall Bangla letters reaching into the next line) are fine.
          if (w * h < smaller * 0.3 || h < 6) continue;
          problems.add(`text "${a.text}" overlaps "${b.text}"`);
        }
      }
    };

    const height = document.documentElement.scrollHeight;
    for (let y = 0; y < height; y += Math.max(200, vh - 140)) {
      window.scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      tapCheck();
      overlapCheck();
    }
    window.scrollTo(0, 0);
    return [...problems];
  });
}

async function checkAll(routes, who, { width, lang }) {
  const found = [];
  for (const route of routes) {
    const path = typeof route === "function" ? route() : route;
    const { page, context } = await openWindow({ width, height: width < 600 ? 780 : 900 });
    const token = who?.auth.slice(7);
    await page.evaluateOnNewDocument((t, l) => {
      localStorage.setItem("globentra_lang", l);
      localStorage.setItem("globentra_cookie_notice", "seen");
      if (t) localStorage.setItem("globentra_token", t);
    }, token || "", lang);
    await page.goto(url(path), { waitUntil: "networkidle0" });
    await page.waitForFunction(() => !document.querySelector(".animate-pulse, [aria-busy='true']"), { timeout: 8000 }).catch(() => {});
    for (const problem of await auditPage(page)) found.push(`${path}: ${problem}`);
    await context.close();
  }
  return found;
}

// Called by tap-and-overlap-phone.test.js and tap-and-overlap-desktop.test.js: one screen width
// per file, so each file stays inside the test runner's time limit for a file.
export function tapTests(width) {
  for (const lang of ["bn", "en"]) test(`taps land on the right control and no text overlaps (${width}px, ${lang})`, { timeout: 900000 }, async () => {
    const found = [
      ...(await checkAll(PUBLIC, null, { width, lang })),
      ...(await checkAll(STUDENT, student, { width, lang })),
      ...(await checkAll(ADMIN, admin, { width, lang })),
    ];
    assert.deepEqual(found, []);
  });
}

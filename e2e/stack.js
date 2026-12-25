// Starts everything the end-to-end tests need, on this computer only:
//   1. the REAL backend (backend/src/app.js) on an in-memory MongoDB (never your real database:
//      the backend test helper refuses any other database),
//   2. the REAL production build of the website (frontend/dist), served like a web host would,
//   3. a real browser without a window (Edge or Chrome, whichever is installed).
// Nothing here reads .env, and every test account is made up.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { startTestApp, stopTestApp } from "../backend/tests/helpers.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const API_PORT = 5055;
export const SITE_PORT = 4180;
export const SITE = `http://localhost:${SITE_PORT}`;
export const API = `http://localhost:${API_PORT}/api`;
const DIST = path.join(here, "../frontend/dist");

// Express comes from the backend's own packages (no second copy needed here).
const express = createRequire(path.join(here, "../backend/package.json"))("express");

// Edge or Chrome: CHROME_PATH wins, otherwise the usual install places.
function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH to your browser.");
  return found;
}

function checkBuild() {
  const html = path.join(DIST, "index.html");
  if (!fs.existsSync(html) || !fs.readFileSync(html, "utf8").includes(`localhost:${API_PORT}`)) {
    throw new Error(`The website build is missing or points at another server. Run "npm run build-site" in e2e/ first.`);
  }
}

const listen = (app, port) => new Promise((resolve, reject) => {
  const server = app.listen(port, () => resolve(server));
  server.on("error", reject);
});

let stack = null;

const launchBrowser = () => puppeteer.launch({
  executablePath: findBrowser(),
  headless: true,
  args: ["--no-first-run", "--disable-extensions", "--no-sandbox", "--lang=en-GB"],
});

export async function startStack() {
  checkBuild();
  // Use the in-memory MongoDB the backend tests already downloaded (same version, same folder),
  // instead of downloading another copy for this folder.
  process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(here, "../backend/node_modules/.cache/mongodb-memory-server");
  process.env.MONGOMS_VERSION ??= "7.0.14";
  // The website's address must be allowed by the backend's CORS rule (set before the app loads).
  process.env.CLIENT_URL = SITE;
  // SSLCommerz sends the customer back to this backend (a faked SSLCommerz in the tests).
  process.env.PUBLIC_API_URL = `http://localhost:${API_PORT}`;
  const app = await startTestApp();
  const apiServer = await listen(app, API_PORT);

  const site = express();
  site.use(express.static(DIST, { index: false }));
  site.get(/.*/, (req, res) => res.sendFile(path.join(DIST, "index.html"))); // single-page app
  const siteServer = await listen(site, SITE_PORT);

  stack = { apiServer, siteServer, browser: await launchBrowser() };
  return stack;
}

export async function stopStack() {
  if (!stack) return;
  // A browser that crashed cannot be closed politely; never wait for it forever.
  if (stack.browser.connected) await Promise.race([stack.browser.close(), new Promise((r) => setTimeout(r, 10000))]);
  stack.browser.process()?.kill("SIGKILL"); // nothing may keep running after the tests
  stack.siteServer.closeAllConnections?.(); // a crashed browser can leave connections open
  await new Promise((r) => stack.siteServer.close(r));
  stack.apiServer.closeAllConnections?.();
  await new Promise((r) => stack.apiServer.close(r));
  await stopTestApp();
  stack = null;
}

// A fresh, private browser window (its own storage and logins), with a record of problems:
// script errors, console errors and blocked requests (e.g. by the security policy).
export async function openWindow({ width = 1280, height = 900, dark = false } = {}) {
  // On a computer short of memory the browser can crash during a long run. Start a new one, so
  // one crash fails one test instead of every test after it.
  if (!stack.browser.connected) {
    stack.browser.process()?.kill("SIGKILL"); // what is left of the crashed one
    stack.browser = await launchBrowser();
  }
  const context = await stack.browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: dark ? "dark" : "light" },
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  page.setDefaultTimeout(10000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("console", (msg) => {
    // Failed API answers (401 before sign-in, 4xx in tests) also log a console line; those are
    // expected and checked by the tests themselves, so only other errors are collected.
    if (msg.type() === "error" && !/status of 4\d\d/.test(msg.text())) problems.push(`console: ${msg.text()}`);
  });
  page.on("requestfailed", (req) => {
    const reason = req.failure()?.errorText || "";
    if (!/ERR_ABORTED/.test(reason)) problems.push(`request failed: ${req.url()} (${reason})`);
  });
  return { page, context, problems };
}

export const url = (pathname) => `${SITE}${pathname}`;

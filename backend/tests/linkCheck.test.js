// Module 21: official-link health check, with protection against visiting private addresses (SSRF).
// No test here uses the internet: the safety rules are checked on addresses alone and against a
// tiny local test server, and the API tests replace the checker with a fake one.
import { test, before, after, beforeEach, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, AuditLog, linkCheck;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  linkCheck = await import("../src/utils/linkCheck.js");
});
after(stopTestApp);

// ---------- the safety rules ----------

test("private, local and reserved addresses are blocked; public ones are not", () => {
  const blocked = [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fd12::1", "fe80::1", "::ffff:127.0.0.1",
    "::ffff:7f00:1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "not-an-ip",
  ];
  const allowed = ["8.8.8.8", "1.1.1.1", "172.32.0.1", "11.0.0.1", "2606:4700::1111"];
  for (const ip of blocked) assert.equal(linkCheck.isBlockedAddress(ip), true, `${ip} should be blocked`);
  for (const ip of allowed) assert.equal(linkCheck.isBlockedAddress(ip), false, `${ip} should be allowed`);
});

test("unsafe links are refused before any connection is made", async () => {
  const cases = {
    "http://127.0.0.1/": /private or local/,
    "http://2130706433/": /private or local/,      // 127.0.0.1 written as one number
    "http://0x7f.1/": /private or local/,          // 127.0.0.1 written in hex
    "http://[::1]/": /private or local/,
    "http://[::ffff:127.0.0.1]/": /private or local/,
    "http://169.254.169.254/latest/meta-data/": /private or local/, // cloud secrets address
    "http://localhost/": /private or local/,       // a NAME that leads to this computer
    "file:///etc/passwd": /Only http/,
    "ftp://example.com/": /Only http/,
    "http://admin:secret@example.com/": /user name or password/,
    "http://example.com:22/": /normal web ports/,
  };
  for (const [url, note] of Object.entries(cases)) {
    const result = await linkCheck.checkLink(url);
    assert.equal(result.status, "blocked", url);
    assert.match(result.note, note, url);
  }
  assert.equal((await linkCheck.checkLink("not a link")).status, "broken");
});

// ---------- visiting a (local) site ----------

describe("checking a real web server", () => {
  let server, base, port;
  const seenMethods = [];
  before(async () => {
    server = http.createServer((req, res) => {
      seenMethods.push(`${req.method} ${req.url}`);
      const go = (code, location) => { res.writeHead(code, location ? { Location: location } : {}); res.end(); };
      switch (req.url) {
        case "/ok": return go(200);
        case "/gone": return go(404);
        case "/no-head": return req.method === "HEAD" ? go(405) : go(200);
        case "/forbidden": return go(403);
        case "/crash": return go(500);
        case "/moved": return go(301, "/new-home");
        case "/new-home": return go(200);
        case "/slash": return go(301, "/slash/");   // same page, just a trailing slash
        case "/slash/": return go(200);
        case "/temporary": return go(302, `http://127.0.0.1:${port}/ok`);
        case "/to-private": return go(302, "http://10.0.0.1/admin");
        case "/to-metadata": return go(302, "http://169.254.169.254/latest/meta-data/");
        case "/to-file": return go(302, "file:///etc/passwd");
        case "/loop": return go(302, "/loop");
        case "/slow": return; // never answers
        case "/huge":
          res.writeHead(req.method === "HEAD" ? 405 : 200);
          if (req.method === "HEAD") return res.end();
          // An endless page: the checker must stop after reading the status, not download it.
          { const timer = setInterval(() => res.write("x".repeat(64 * 1024)), 1); res.on("close", () => clearInterval(timer)); }
          return;
        default: return go(404);
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = server.address().port;
    base = `http://127.0.0.1:${port}`;
  });
  after(() => { server.closeAllConnections(); server.close(); });

  // Only the tests may visit this local server (on its own port); every other private address stays blocked.
  const check = (path, timeoutMs = 3000) =>
    linkCheck.checkLink(`${base}${path}`, { timeoutMs, testing: { allowAddress: (ip) => ip === "127.0.0.1", extraPorts: [port] } });

  test("working, missing and refusing pages", async () => {
    assert.deepEqual(
      Object.fromEntries(await Promise.all(["/ok", "/gone", "/forbidden", "/crash"].map(async (p) => {
        const r = await check(p);
        return [p, `${r.status} ${r.httpStatus}`];
      }))),
      { "/ok": "ok 200", "/gone": "broken 404", "/forbidden": "unsure 403", "/crash": "unsure 500" }
    );
    const ok = await check("/ok");
    assert.equal(ok.finalUrl, `${base}/ok`);
    assert.ok(ok.checkedAt instanceof Date);
  });

  test("sites that refuse a headers-only request are asked again normally", async () => {
    seenMethods.length = 0;
    assert.equal((await check("/no-head")).status, "ok");
    assert.deepEqual(seenMethods, ["HEAD /no-head", "GET /no-head"]);
  });

  test("redirects: permanent moves are reported, temporary ones and slash changes are fine", async () => {
    const moved = await check("/moved");
    assert.equal(moved.status, "moved");
    assert.equal(moved.finalUrl, `${base}/new-home`);
    assert.equal((await check("/slash")).status, "ok");
    assert.equal((await check("/temporary")).status, "ok");
  });

  test("a redirect to a private address, the cloud secrets address or a file is refused", async () => {
    seenMethods.length = 0;
    for (const path of ["/to-private", "/to-metadata", "/to-file"]) {
      const result = await check(path);
      assert.equal(result.status, "blocked", path);
    }
    assert.equal((await check("/to-private")).finalUrl, "http://10.0.0.1/admin");
  });

  test("redirect loops and slow sites end with 'unsure', not a hang", async () => {
    const loop = await check("/loop");
    assert.equal(loop.status, "unsure");
    assert.match(loop.note, /too many/);
    const started = Date.now();
    const slow = await check("/slow", 300);
    assert.equal(slow.status, "unsure");
    assert.match(slow.note, /too long/);
    assert.ok(Date.now() - started < 2000);
  });

  test("the page itself is never downloaded", async () => {
    const started = Date.now();
    assert.equal((await check("/huge")).status, "ok");
    assert.ok(Date.now() - started < 2000);
  });
});

// ---------- the admin API (with a fake checker) ----------

describe("admin link checks", () => {
  const realCheck = () => linkCheck.linkChecker.check;
  let original;
  const visited = [];
  before(() => {
    original = realCheck();
    // Fake answers by address, so these tests never go online.
    linkCheck.linkChecker.check = async (url) => {
      visited.push(url);
      const status = url.includes("gone") ? "broken" : url.includes("moved") ? "moved" : "ok";
      return { status, httpStatus: status === "broken" ? 404 : 200, finalUrl: url, note: "", checkedAt: new Date() };
    };
  });
  after(() => { linkCheck.linkChecker.check = original; });
  beforeEach(async () => { await clearDatabase(); visited.length = 0; });

  const make = (title, extra = {}) => Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published",
    description: "A long enough description for testing.", officialLink: `https://example.com/${title}`, ...extra,
  });

  test("only admins can run checks", async () => {
    const student = await createUser();
    const opp = await make("daad");
    assert.equal((await request(app).post(`/api/admin/opportunities/${opp._id}/check-link`)).status, 401);
    assert.equal((await request(app).post(`/api/admin/opportunities/${opp._id}/check-link`).set("Authorization", student.auth)).status, 403);
    assert.equal((await request(app).post("/api/admin/opportunities/check-links").set("Authorization", student.auth)).status, 403);
    assert.equal(visited.length, 0);
  });

  test("checking one link saves the result, logs it, and does not count as an edit", async () => {
    const admin = await createUser({ role: "admin" });
    const opp = await make("gone-page");
    const before = (await Opportunity.findById(opp._id)).updatedAt;
    const res = await request(app).post(`/api/admin/opportunities/${opp._id}/check-link`).set("Authorization", admin.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.linkCheck.status, "broken");

    const saved = await Opportunity.findById(opp._id).select("+linkCheck");
    assert.equal(saved.linkCheck.status, "broken");
    assert.equal(saved.linkCheck.httpStatus, 404);
    assert.equal(saved.updatedAt.getTime(), before.getTime());

    const entry = await AuditLog.findOne({ action: "opportunity.link-check" });
    assert.equal(entry.summary, 'Checked the official link of "gone-page": is broken (HTTP 404)');

    assert.equal((await request(app).post("/api/admin/opportunities/nope/check-link").set("Authorization", admin.auth)).status, 400);
  });

  test("students never see link results; admins can see and filter them", async () => {
    const admin = await createUser({ role: "admin" });
    const gone = await make("gone-page", { deadline: new Date(Date.now() + 9e8) });
    await make("fine-page");
    await make("never-checked");
    const api = (path) => request(app).post(path).set("Authorization", admin.auth);
    await api(`/api/admin/opportunities/${gone._id}/check-link`).expect(200);
    const fine = await Opportunity.findOne({ title: "fine-page" });
    await api(`/api/admin/opportunities/${fine._id}/check-link`).expect(200);

    for (const path of ["/api/opportunities", "/api/opportunities?sort=deadline", `/api/opportunities/${gone._id}`]) {
      const body = (await request(app).get(path)).body;
      const items = body.opportunities || [body.opportunity];
      assert.ok(items.length > 0, path);
      for (const item of items) assert.equal("linkCheck" in item, false, path);
    }

    const adminList = async (query) => (await request(app).get(`/api/admin/opportunities?${query}`).set("Authorization", admin.auth)).body.opportunities;
    assert.equal((await adminList("link=problems")).map((o) => o.title).join(), "gone-page");
    assert.equal((await adminList("link=unchecked")).map((o) => o.title).join(), "never-checked");
    assert.equal((await adminList("link=ok")).map((o) => o.title).join(), "fine-page");
    assert.equal((await adminList("link=problems&sort=deadline"))[0].linkCheck.status, "broken");
    const detail = await request(app).get(`/api/admin/opportunities/${gone._id}`).set("Authorization", admin.auth);
    assert.equal(detail.body.opportunity.linkCheck.status, "broken");
    // The public site ignores the admin-only filter.
    assert.equal((await request(app).get("/api/opportunities?link=problems")).body.total, 3);

    const stats = (await request(app).get("/api/admin/stats").set("Authorization", admin.auth)).body.stats;
    assert.deepEqual(stats.links, { problems: 1, unchecked: 1 });
  });

  test("changing the official link clears the old result", async () => {
    const admin = await createUser({ role: "admin" });
    const opp = await make("gone-page");
    await request(app).post(`/api/admin/opportunities/${opp._id}/check-link`).set("Authorization", admin.auth).expect(200);
    const put = (body) => request(app).put(`/api/admin/opportunities/${opp._id}`).set("Authorization", admin.auth).send(body);
    await put({ fundingDetails: "Stipend" }).expect(200);
    assert.equal((await Opportunity.findById(opp._id).select("+linkCheck")).linkCheck.status, "broken"); // other edits keep it
    await put({ officialLink: "https://example.com/new-page" }).expect(200);
    assert.equal((await Opportunity.findById(opp._id).select("+linkCheck")).linkCheck, null);
  });

  test("'check links' does never-checked and old checks first, skips archived and recent ones, a batch at a time", async () => {
    const admin = await createUser({ role: "admin" });
    const { BATCH_SIZE } = await import("../src/controllers/linkCheckController.js");
    for (let i = 0; i < BATCH_SIZE + 2; i += 1) await make(`page-${i}`);
    await make("archived-page", { status: "archived" });
    const recent = await make("recent-page");
    await Opportunity.updateOne({ _id: recent._id }, { linkCheck: { status: "ok", checkedAt: new Date() } });
    const old = await make("old-moved-page");
    await Opportunity.updateOne({ _id: old._id }, { linkCheck: { status: "ok", checkedAt: new Date(Date.now() - 3 * 86400000) } });

    const run = () => request(app).post("/api/admin/opportunities/check-links").set("Authorization", admin.auth);
    const first = (await run()).body;
    assert.equal(first.checked, BATCH_SIZE);
    assert.equal(first.remaining, 3); // 2 never-checked + the old check
    assert.equal(first.results.every((r) => r.title.startsWith("page-")), true); // never-checked first

    const second = (await run()).body;
    assert.equal(second.checked, 3);
    assert.equal(second.remaining, 0);
    assert.deepEqual(second.counts, { ok: 2, moved: 1, unsure: 0, broken: 0, blocked: 0 });
    assert.ok(second.results.some((r) => r.title === "old-moved-page"));

    assert.equal(visited.some((u) => u.includes("archived") || u.includes("recent")), false);
    assert.equal((await run()).body.checked, 0); // nothing left to do
    const batches = await AuditLog.find({ action: "opportunity.link-check-batch" }).sort({ createdAt: 1 });
    assert.equal(batches.length, 2);
    assert.equal(batches[1].summary, "Checked 3 official links: 2 working, 1 to look at, 0 broken");
  });
});

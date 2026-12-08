// Phase 3, task 15: community success stories and alumni Q&A, moderated by admins.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { shortName } from "../src/controllers/communityController.js";

let app, Notification, AuditLog, CommunityPost, CommunityAnswer, User, admin, amina, karim;
before(async () => {
  app = await startTestApp();
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: CommunityPost } = await import("../src/models/communityPost.js"));
  ({ default: CommunityAnswer } = await import("../src/models/communityAnswer.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
  karim = await createUser();
  await User.updateOne({ _id: amina.user._id }, { fullName: "Amina Rahman" });
  await User.updateOne({ _id: karim.user._id }, { fullName: "Karim Hossain" });
});

const QUESTION = { kind: "question", title: "How long did the German visa take?", body: "I got my admission letter. How many weeks did the student visa take for you in Dhaka?", country: "Germany" };
const STORY = { kind: "story", title: "From Rajshahi to a DAAD scholarship", body: "I applied three times before I got it. Here is what changed in my last application and what I would tell you.", country: "Germany", programme: "DAAD EPOS" };

const post = (who, body) => request(app).post("/api/community").set("Authorization", who.auth).send(body);
const answer = (who, id, body) => request(app).post(`/api/community/${id}/answers`).set("Authorization", who.auth).send(body);
const moderate = (what, id, body, who = admin) => request(app).patch(`/api/admin/community/${what}/${id}`).set("Authorization", who.auth).send(body);
const publicList = (query = "") => request(app).get(`/api/community${query}`);

test("a new post waits for review: not public, but listed for its author and the admins", async () => {
  const res = await post(amina, QUESTION);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.post.status, "pending");
  assert.equal((await publicList()).body.total, 0);
  assert.equal((await request(app).get(`/api/community/${res.body.post._id}`)).status, 404);

  const mine = await request(app).get("/api/community/mine").set("Authorization", amina.auth);
  assert.equal(mine.body.posts[0].status, "pending");
  const queue = await request(app).get("/api/admin/community").set("Authorization", admin.auth);
  assert.equal(queue.body.pending.posts, 1);
  assert.equal(queue.body.posts[0].author.email, amina.user.email); // admins see who wrote it
  assert.ok(await Notification.exists({ user: admin.user._id, type: "community", link: "/admin/community" }));
});

test("publishing makes it public with a short author name, and tells the author", async () => {
  const id = (await post(amina, STORY)).body.post._id;
  const res = await moderate("posts", id, { status: "published" });
  assert.equal(res.status, 200, JSON.stringify(res.body));

  const list = await publicList("?kind=story");
  assert.equal(list.body.total, 1);
  const item = list.body.posts[0];
  assert.equal(item.author.name, "Amina R.");
  assert.equal(item.programme, "DAAD EPOS");
  assert.deepEqual(list.body.countries, ["Germany"]);
  assert.ok(!JSON.stringify(list.body).includes(amina.user.email)); // never the email
  assert.equal((await publicList("?kind=question")).body.total, 0);

  const one = await request(app).get(`/api/community/${id}`);
  assert.equal(one.status, 200);
  assert.equal(one.body.post.body, STORY.body);
  const note = await Notification.findOne({ user: amina.user._id, type: "community" });
  assert.match(note.title, /^Published:/);
  assert.equal(note.link, `/community/${id}`);
  assert.ok(await AuditLog.exists({ action: "community.post.publish", targetType: "community" }));
});

test("rejecting keeps it private and gives the author the reason", async () => {
  const id = (await post(amina, QUESTION)).body.post._id;
  await moderate("posts", id, { status: "rejected", reason: "Please remove your phone number." });
  assert.equal((await publicList()).body.total, 0);
  const mine = await request(app).get("/api/community/mine").set("Authorization", amina.auth);
  assert.equal(mine.body.posts[0].rejectReason, "Please remove your phone number.");
  const note = await Notification.findOne({ user: amina.user._id, type: "community" });
  assert.match(note.message, /Reason: Please remove your phone number\./);
});

test("anonymous posts and answers hide the name (and the alumni badge) from the public", async () => {
  const id = (await post(amina, { ...QUESTION, anonymous: true })).body.post._id;
  await moderate("posts", id, { status: "published" });
  await User.updateOne({ _id: karim.user._id }, { alumniOf: "Germany" });
  const a = (await answer(karim, id, { body: "About six weeks in 2025, after the appointment.", anonymous: true })).body.answer._id;
  await moderate("answers", a, { status: "published" });

  const one = await request(app).get(`/api/community/${id}`);
  assert.deepEqual(one.body.post.author, { name: null, alumniOf: "" });
  assert.deepEqual(one.body.answers[0].author, { name: null, alumniOf: "" });
  assert.ok(!JSON.stringify(one.body).includes("Amina") && !JSON.stringify(one.body).includes("Karim"));
});

test("answers: published questions only, moderated, alumni get a badge, the asker is told", async () => {
  const qid = (await post(amina, QUESTION)).body.post._id;
  assert.equal((await answer(karim, qid, { body: "Not yet public, so no answers." })).status, 404);
  await moderate("posts", qid, { status: "published" });

  await User.updateOne({ _id: karim.user._id }, { alumniOf: "Germany" });
  const res = await answer(karim, qid, { body: "Mine took five weeks. Book the appointment early." });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal((await request(app).get(`/api/community/${qid}`)).body.answers.length, 0); // waits for review

  await moderate("answers", res.body.answer._id, { status: "published" });
  const one = await request(app).get(`/api/community/${qid}`);
  assert.deepEqual(one.body.answers[0].author, { name: "Karim H.", alumniOf: "Germany" });
  assert.equal((await publicList()).body.posts[0].answerCount, 1);
  assert.ok(await Notification.exists({ user: amina.user._id, title: `New answer: ${QUESTION.title}` }));
  assert.ok(await Notification.exists({ user: karim.user._id, title: `Published: ${QUESTION.title}` }));

  // Stories cannot be answered.
  const sid = (await post(amina, STORY)).body.post._id;
  await moderate("posts", sid, { status: "published" });
  assert.equal((await answer(karim, sid, { body: "Congratulations, well done!" })).status, 400);
});

test("only admins moderate; members cannot publish their own posts", async () => {
  const id = (await post(amina, QUESTION)).body.post._id;
  assert.equal((await moderate("posts", id, { status: "published" }, amina)).status, 403);
  assert.equal((await request(app).get("/api/admin/community").set("Authorization", amina.auth)).status, 403);
  assert.equal((await request(app).post("/api/community").send(QUESTION)).status, 401);
  // Extra fields (e.g. a status) are refused, not quietly accepted.
  assert.equal((await post(amina, { ...QUESTION, status: "published" })).status, 400);
  assert.equal((await moderate("posts", id, { status: "maybe" })).status, 400);
});

test("input checks", async () => {
  assert.equal((await post(amina, { ...QUESTION, title: "Short" })).status, 400);
  assert.equal((await post(amina, { ...QUESTION, body: "Too short." })).status, 400);
  assert.equal((await post(amina, { ...QUESTION, kind: "poll" })).status, 400);
  assert.equal((await publicList("?kind=poll")).status, 400);
  // A programme is kept only for stories.
  const q = await post(amina, { ...QUESTION, programme: "Ignored" });
  assert.equal(q.body.post.programme, "");
});

test("authors delete their own posts (with answers); never other people's", async () => {
  const id = (await post(amina, QUESTION)).body.post._id;
  await moderate("posts", id, { status: "published" });
  const aid = (await answer(karim, id, { body: "Here is my experience with it." })).body.answer._id;

  assert.equal((await request(app).delete(`/api/community/mine/posts/${id}`).set("Authorization", karim.auth)).status, 404);
  assert.equal((await request(app).delete(`/api/community/mine/answers/${aid}`).set("Authorization", amina.auth)).status, 404);
  assert.equal((await request(app).delete(`/api/community/mine/posts/${id}`).set("Authorization", amina.auth)).status, 200);
  assert.equal(await CommunityAnswer.countDocuments(), 0);
});

test("admins mark alumni; deleting an account removes its community posts", async () => {
  const res = await request(app).patch(`/api/admin/users/${karim.user._id}/alumni`).set("Authorization", admin.auth).send({ alumniOf: "Japan" });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.alumniOf, "Japan");
  assert.equal((await request(app).patch(`/api/admin/users/${karim.user._id}/alumni`).set("Authorization", amina.auth).send({ alumniOf: "Japan" })).status, 403);

  const id = (await post(amina, QUESTION)).body.post._id;
  await moderate("posts", id, { status: "published" });
  await answer(karim, id, { body: "An answer on Amina's question." });
  await post(karim, STORY);

  const exported = await request(app).get("/api/account/export").set("Authorization", amina.auth);
  assert.equal(JSON.parse(exported.text).communityPosts.length, 1);

  const del = await request(app).delete("/api/account").set("Authorization", amina.auth).send({ password: amina.password, confirm: "DELETE" });
  assert.equal(del.status, 200, JSON.stringify(del.body));
  assert.equal(await CommunityPost.countDocuments({ author: amina.user._id }), 0);
  assert.equal(await CommunityAnswer.countDocuments(), 0); // the answer on her question went with it
  assert.equal(await CommunityPost.countDocuments({ author: karim.user._id }), 1); // others keep theirs
});

test("short names", () => {
  assert.equal(shortName("Amina Rahman"), "Amina R.");
  assert.equal(shortName("  Md   Karim  hossain "), "Md H.");
  assert.equal(shortName("Amina"), "Amina");
  assert.equal(shortName(""), "");
});

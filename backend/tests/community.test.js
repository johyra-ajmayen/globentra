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

  // Stories get comments (the same kind of record), and the storyteller hears about them.
  const sid = (await post(amina, STORY)).body.post._id;
  await moderate("posts", sid, { status: "published" });
  const comment = await answer(karim, sid, { body: "Congratulations, well done!" });
  assert.equal(comment.status, 201);
  await moderate("answers", comment.body.answer._id, { status: "published" });
  assert.ok(await Notification.exists({ user: amina.user._id, title: `New comment: ${STORY.title}` }));
});

test("members with a confirmed email are published straight away; replies stay one level deep", async () => {
  await User.updateMany({ _id: { $in: [amina.user._id, karim.user._id] } }, { emailVerified: true });
  const created = await post(amina, QUESTION);
  assert.equal(created.status, 201);
  assert.equal(created.body.published, true);
  const qid = created.body.post._id;
  assert.equal((await publicList()).body.posts.length, 1);
  assert.ok(await Notification.exists({ user: admin.user._id, title: "New community question published" }));

  const first = await answer(karim, qid, { body: "Mine took five weeks. Book the appointment early." });
  assert.equal(first.body.published, true);
  assert.ok(await Notification.exists({ user: amina.user._id, title: `New answer: ${QUESTION.title}` }));

  // Amina replies to Karim (short replies are fine); Karim is told.
  const reply = await answer(amina, qid, { body: "Thanks!", parent: first.body.answer._id });
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  assert.ok(await Notification.exists({ user: karim.user._id, title: `New reply: ${QUESTION.title}` }));
  // A reply to the reply joins the same thread.
  const again = await answer(karim, qid, { body: "You're welcome.", parent: reply.body.answer._id });
  assert.equal(String(again.body.answer.parent), first.body.answer._id);
  // A new top-level answer still needs 10 characters.
  assert.equal((await answer(karim, qid, { body: "Short." })).status, 400);

  const page = await request(app).get(`/api/community/${qid}`).set("Authorization", amina.auth);
  assert.equal(page.body.answers.length, 3);
  assert.equal(page.body.answers.filter((a) => a.parent === first.body.answer._id).length, 2);
  assert.equal(page.body.post.mine, true);
  assert.equal(page.body.answers.find((a) => a._id === reply.body.answer._id).mine, true);

  // Deleting an answer takes its replies with it.
  assert.equal((await request(app).delete(`/api/community/mine/answers/${first.body.answer._id}`).set("Authorization", karim.auth)).status, 200);
  assert.equal(await CommunityAnswer.countDocuments({ post: qid }), 0);
});

test("helpful: one mark per member, can be taken back, never on your own post", async () => {
  await User.updateMany({}, { emailVerified: true });
  const qid = (await post(amina, QUESTION)).body.post._id;
  const help = (who, type, id) => request(app).post(`/api/community/${type}/${id}/helpful`).set("Authorization", who.auth);
  assert.equal((await help(amina, "posts", qid)).status, 400);
  assert.deepEqual((await help(karim, "posts", qid)).body, { helpfulCount: 1, helpedByMe: true });
  const page = await request(app).get(`/api/community/${qid}`).set("Authorization", karim.auth);
  assert.equal(page.body.post.helpedByMe, true);
  assert.equal(page.body.post.helpful, undefined); // never who
  assert.equal((await publicList()).body.posts[0].helpfulCount, 1);
  assert.deepEqual((await help(karim, "posts", qid)).body, { helpfulCount: 0, helpedByMe: false });
  assert.equal((await request(app).post(`/api/community/posts/${qid}/helpful`)).status, 401);
});

test("reports: once per member, the team is told, hidden after three, the team keeps or removes it", async () => {
  await User.updateMany({}, { emailVerified: true });
  const others = [karim, await createUser(), await createUser()];
  const qid = (await post(amina, QUESTION)).body.post._id;
  const report = (who, body = { reason: "spam" }) => request(app).post(`/api/community/posts/${qid}/report`).set("Authorization", who.auth).send(body);

  assert.equal((await report(amina)).status, 400); // own post
  assert.equal((await report(karim, { reason: "boring" })).status, 400);
  assert.equal((await report(karim, { reason: "rude", note: "Insults another member" })).status, 200);
  assert.equal((await report(karim)).status, 200); // a second report from the same member is not counted
  assert.equal((await CommunityPost.findById(qid)).reports.length, 1);
  assert.ok(await Notification.exists({ user: admin.user._id, title: "A community post was reported" }));
  assert.equal((await publicList()).body.posts.length, 1); // still shown

  await report(others[1]);
  await report(others[2]);
  const hidden = await CommunityPost.findById(qid);
  assert.equal(hidden.status, "pending");
  assert.equal(hidden.hiddenByReports, true);
  assert.equal((await publicList()).body.posts.length, 0);
  assert.ok(await Notification.exists({ user: admin.user._id, title: "A community post was hidden after reports" }));

  const queue = await request(app).get("/api/admin/community?status=reported").set("Authorization", admin.auth);
  assert.equal(queue.body.posts.length, 1);
  assert.equal(queue.body.reported.posts, 1);
  assert.deepEqual(queue.body.posts[0].reports.map((r) => r.reason), ["rude", "spam", "spam"]);
  assert.equal(queue.body.posts[0].reports[0].by, undefined); // reporters stay private

  // The team keeps it: published again, reports cleared.
  await moderate("posts", qid, { status: "published" });
  const kept = await CommunityPost.findById(qid);
  assert.equal(kept.reports.length, 0);
  assert.equal(kept.hiddenByReports, false);
  assert.equal((await publicList()).body.posts.length, 1);
});

test("the list says what you marked helpful and what is yours, and can show only unanswered posts", async () => {
  await User.updateMany({}, { emailVerified: true });
  const answeredId = (await post(amina, QUESTION)).body.post._id;
  const openId = (await post(amina, { ...QUESTION, title: "Which bank is best for the blocked account?" })).body.post._id;
  await answer(karim, answeredId, { body: "Mine took five weeks. Book the appointment early." });
  await request(app).post(`/api/community/posts/${openId}/helpful`).set("Authorization", karim.auth).expect(200);

  // Signed in: helpedByMe and mine on each post (never who marked it).
  const asKarim = (await request(app).get("/api/community?kind=question").set("Authorization", karim.auth)).body.posts;
  const open = asKarim.find((x) => x._id === openId);
  assert.equal(open.helpedByMe, true);
  assert.equal(open.helpfulCount, 1);
  assert.equal(open.mine, false);
  assert.equal(open.helpful, undefined);
  assert.equal((await request(app).get("/api/community").set("Authorization", amina.auth)).body.posts.every((x) => x.mine), true);
  // Visitors: nothing is marked.
  assert.equal((await publicList()).body.posts.some((x) => x.helpedByMe || x.mine), false);

  // Only the posts nobody has answered yet.
  const unanswered = (await publicList("?kind=question&show=unanswered")).body;
  assert.deepEqual(unanswered.posts.map((x) => x._id), [openId]);
  assert.equal(unanswered.total, 1);
  assert.equal((await publicList("?show=everything")).status, 400);
});

test("search finds posts by words in the title or text", async () => {
  await User.updateMany({}, { emailVerified: true });
  await post(amina, QUESTION);
  await post(amina, STORY);
  assert.equal((await publicList("?q=visa")).body.posts.length, 1);
  assert.equal((await publicList("?q=rajshahi")).body.posts.length, 1);
  assert.equal((await publicList("?q=(")).body.posts.length, 0); // special characters are safe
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

// The community content script: published posts by fictional members, removable in one step.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { addCommunitySample, communitySampleStatus, removeCommunitySample } from "../src/utils/communitySeed.js";

let app, User, CommunityPost, CommunityAnswer;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: CommunityPost } = await import("../src/models/communityPost.js"));
  ({ default: CommunityAnswer } = await import("../src/models/communityAnswer.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

test("adds published stories, questions and answers that the public can read", async () => {
  const added = await addCommunitySample();
  assert.deepEqual(added, { members: 10, stories: 6, questions: 9, answers: 13 });
  assert.deepEqual(await communitySampleStatus(), { members: 10, posts: 15, answers: 13 });
  await assert.rejects(addCommunitySample(), /already on this site/);

  const members = await User.find({ email: /^community\..+@example\.com$/ }).lean();
  assert.equal(members.length, 10);
  assert.ok(members.every((m) => m.role !== "admin"));

  const stories = await request(app).get("/api/community?kind=story");
  assert.equal(stories.status, 200);
  assert.equal(stories.body.posts.length, 6);
  assert.equal(stories.body.posts[0].title, "Studying engineering in Malaysia after HSC"); // newest first
  assert.equal(stories.body.posts[0].author.alumniOf, "Malaysia");

  const questions = (await request(app).get("/api/community?kind=question")).body.posts;
  assert.equal(questions.length, 9);
  const anonymous = questions.find((q) => q.title.startsWith("How do I email a professor"));
  assert.equal(anonymous.author.name, null);
  assert.equal(anonymous.answerCount, 2);
  assert.equal(questions.find((q) => q.title.includes("Erasmus")).answerCount, 0); // one waits for an answer

  // Every answer comes after its question.
  const answers = await CommunityAnswer.find().populate("post", "publishedAt").lean();
  assert.ok(answers.every((a) => a.publishedAt > a.post.publishedAt));
});

test("nobody can sign in as a community member", async () => {
  await addCommunitySample();
  const res = await request(app).post("/api/auth/login").send({ email: "community.sadia@example.com", password: "password123" });
  assert.equal(res.status, 401);
});

test("removing takes away exactly these members and what they wrote", async () => {
  const student = await createUser();
  await addCommunitySample();
  const question = await CommunityPost.findOne({ title: /Erasmus/ });
  await CommunityAnswer.create({ post: question._id, author: student.user._id, body: "Practise your motivation out loud.", status: "published", publishedAt: new Date() });
  const ownPost = await CommunityPost.create({ kind: "question", author: student.user._id, title: "My own question here", body: "A real question from a real student of the site.", status: "published", publishedAt: new Date() });

  assert.deepEqual(await removeCommunitySample(), { members: 10 });
  assert.deepEqual(await communitySampleStatus(), { members: 0, posts: 0, answers: 0 });
  assert.equal(await User.countDocuments({ _id: student.user._id }), 1);
  assert.equal(await CommunityPost.countDocuments(), 1);
  assert.ok(await CommunityPost.findById(ownPost._id));
});

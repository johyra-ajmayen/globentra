// What a person needs help with (the six services): chosen after sign-up or in settings, part of
// the signed-in user's details and their data export, validated, and only their own.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDatabase);

test("a person saves the services they need; it comes back with their details and export", async () => {
  const amina = await createUser();
  let me = await request(app).get("/api/auth/me").set("Authorization", amina.auth);
  assert.deepEqual(me.body.user.serviceInterests, [], "nothing chosen yet");

  const res = await request(app).put("/api/account/interests").set("Authorization", amina.auth).send({ interests: ["medical", "travel", "medical"] });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.user.serviceInterests, ["medical", "travel"], "duplicates removed");

  me = await request(app).get("/api/auth/me").set("Authorization", amina.auth);
  assert.deepEqual(me.body.user.serviceInterests, ["medical", "travel"]);
  const exported = await request(app).get("/api/account/export").set("Authorization", amina.auth);
  assert.deepEqual(exported.body.profile.serviceInterests, ["medical", "travel"]);

  // Choosing none is allowed (the site then shows everything).
  assert.deepEqual((await request(app).put("/api/account/interests").set("Authorization", amina.auth).send({ interests: [] })).body.user.serviceInterests, []);
});

test("only the six services are accepted, and only for a signed-in person", async () => {
  const amina = await createUser();
  for (const body of [{ interests: ["visa-guarantee"] }, { interests: "medical" }, {}]) {
    assert.equal((await request(app).put("/api/account/interests").set("Authorization", amina.auth).send(body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await request(app).put("/api/account/interests").send({ interests: ["study"] })).status, 401);
});

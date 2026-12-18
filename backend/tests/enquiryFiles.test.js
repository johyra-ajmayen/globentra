// Files on enquiries: a customer sends a private picture or PDF with a reply (e.g. a medical
// report), the team can attach one too (e.g. a checklist). Only the enquiry's customer and admins
// can open them, through a short-lived link; the stored location is never sent; deleting the
// enquiry or the account removes the files.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, storedFileExists } from "./helpers.js";

let app, ServiceInterest, AuditLog;
let admin, amina;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
});

async function newEnquiry() {
  const res = await request(app).post("/api/services/interest").set("Authorization", amina.auth).send({
    language: "en", service: "medical", name: "Amina Rahman", email: amina.user.email, message: "Knee surgery options for my mother, please.",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { reference: res.body.reference, id: (await ServiceInterest.findOne({ reference: res.body.reference }))._id };
}
const replyWithFile = (reference, who = amina, name = "xray-report.pdf") =>
  attachPdf(request(app).post(`/api/services/enquiries/${reference}/messages`).set("Authorization", who.auth).field("body", "Here is the latest report."), name);

test("a customer's reply can carry a private PDF that only they and admins can open", async () => {
  const { reference, id } = await newEnquiry();
  const res = await replyWithFile(reference);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const msg = res.body.enquiry.messages.at(-1);
  assert.deepEqual(msg.attachment.fileName, "xray-report.pdf");
  assert.equal(msg.attachment.fileUrl, undefined, "the stored location is never sent");
  assert.ok(!JSON.stringify(res.body).includes("/private/"));

  const linkPath = `/api/services/enquiries/${reference}/files/${msg._id}/link`;
  const own = await request(app).get(linkPath).set("Authorization", amina.auth);
  assert.equal(own.status, 200, JSON.stringify(own.body));
  assert.ok(own.body.url);

  // Someone else: the same "not found" as for a missing file.
  const other = await createUser();
  assert.equal((await request(app).get(linkPath).set("Authorization", other.auth)).status, 404);
  assert.equal((await request(app).get(linkPath)).status, 401);

  // The admin sees the file's name on the case (not its location) and can open it; that is logged.
  const adminView = await request(app).get(`/api/admin/service-waitlist/${id}`).set("Authorization", admin.auth);
  assert.equal(adminView.body.enquiry.messages.at(-1).attachment.fileName, "xray-report.pdf");
  assert.ok(!JSON.stringify(adminView.body).includes("/private/"));
  const adminLink = await request(app).get(`/api/admin/service-waitlist/${id}/files/${msg._id}/link`).set("Authorization", admin.auth);
  assert.equal(adminLink.status, 200);
  // The audit entry is saved in the background: give it a moment on a busy computer.
  let opened = 0;
  for (let i = 0; i < 40 && opened === 0; i += 1) {
    opened = await AuditLog.countDocuments({ action: "service-enquiry.file-opened" });
    if (!opened) await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(opened, 1);
  // Customers can't use the admin route.
  assert.equal((await request(app).get(`/api/admin/service-waitlist/${id}/files/${msg._id}/link`).set("Authorization", amina.auth)).status, 403);
});

test("a reply without a file still works as plain JSON; a fake file is refused and not kept", async () => {
  const { reference } = await newEnquiry();
  const plain = await request(app).post(`/api/services/enquiries/${reference}/messages`).set("Authorization", amina.auth).send({ body: "Any news?" });
  assert.equal(plain.status, 201);
  assert.equal(plain.body.enquiry.messages.at(-1).attachment, null);

  const fake = await request(app).post(`/api/services/enquiries/${reference}/messages`).set("Authorization", amina.auth)
    .field("body", "Picture attached").attach("file", Buffer.from("not really a png"), { filename: "scan.png", contentType: "image/png" });
  assert.equal(fake.status, 400);
  const word = await request(app).post(`/api/services/enquiries/${reference}/messages`).set("Authorization", amina.auth)
    .field("body", "Word file").attach("file", Buffer.from("x"), { filename: "notes.exe", contentType: "application/octet-stream" });
  assert.equal(word.status, 400);
  assert.equal((await ServiceInterest.findOne({ reference })).messages.length, 2); // the automatic acknowledgement and "Any news?": the refused files added nothing
});

test("a file sent to someone else's enquiry is refused and deleted again", async () => {
  const { reference } = await newEnquiry();
  const other = await createUser();
  const res = await replyWithFile(reference, other);
  assert.equal(res.status, 404);
  const { listFiles } = await import("../src/utils/storage.js");
  assert.equal((await listFiles(`private/${other.user._id}-`)).length, 0);
});

test("the team can attach a checklist, sent as a form that also asks the customer", async () => {
  const { reference, id } = await newEnquiry();
  const res = await attachPdf(
    request(app).post(`/api/admin/service-waitlist/${id}/messages`).set("Authorization", admin.auth)
      .field("body", "Here is the document checklist. Could you send the latest report?").field("askCustomer", "true"),
    "checklist.pdf"
  );
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.enquiry.status, "waiting-customer");
  const mine = await request(app).get(`/api/services/enquiries/${reference}`).set("Authorization", amina.auth);
  const msg = mine.body.enquiry.messages.at(-1);
  assert.equal(msg.from, "team");
  assert.equal(msg.attachment.fileName, "checklist.pdf");
  assert.equal((await request(app).get(`/api/services/enquiries/${reference}/files/${msg._id}/link`).set("Authorization", amina.auth)).status, 200);
});

test("deleting the enquiry, or the customer's account, removes its files", async () => {
  const first = await newEnquiry();
  await replyWithFile(first.reference);
  const stored1 = (await ServiceInterest.findById(first.id).lean()).messages.at(-1).attachment.fileUrl;
  assert.ok(storedFileExists(stored1));
  await request(app).delete(`/api/admin/service-waitlist/${first.id}`).set("Authorization", admin.auth);
  assert.equal(storedFileExists(stored1), false);

  const second = await newEnquiry();
  await replyWithFile(second.reference);
  const stored2 = (await ServiceInterest.findById(second.id).lean()).messages.at(-1).attachment.fileUrl;
  const exported = await request(app).get("/api/account/export").set("Authorization", amina.auth);
  assert.ok(!JSON.stringify(exported.body).includes("/private/"), "no file locations in the export");
  const del = await request(app).delete("/api/account").set("Authorization", amina.auth).send({ password: amina.password, confirm: "DELETE" });
  assert.equal(del.status, 200, del.body?.message);
  assert.equal(storedFileExists(stored2), false);
});

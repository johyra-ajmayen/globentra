// Support tickets (Phase 5): a student opens a ticket (with an optional attachment and a link to
// their own order or request), the team replies (notification + email), statuses, the attachment
// is private, limits, and the account deletion / data export.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, storedFileExists } from "./helpers.js";
import { clearMockOutbox, getMockOutbox } from "../src/utils/email.js";

let app, SupportTicket, Notification, Order, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: SupportTicket } = await import("../src/models/supportTicket.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(async () => { await clearDatabase(); clearMockOutbox(); });

// Multipart form like the site sends
const open = (who, fields = {}, withFile = false) => {
  let req = request(app).post("/api/support/tickets").set("Authorization", who.auth);
  const all = { subject: "Payment went through but order still pending", category: "payment", body: "I paid with bKash an hour ago.", ...fields };
  for (const [k, v] of Object.entries(all)) req = req.field(k, v);
  return withFile ? attachPdf(req, "receipt.pdf") : req;
};
const reply = (path, who, body, extra = {}) => {
  let req = request(app).post(path).set("Authorization", who.auth).field("body", body);
  for (const [k, v] of Object.entries(extra)) req = req.field(k, v);
  return req;
};

test("a student opens a ticket with a file; admins are told; the ticket gets a number", async () => {
  const student = await createUser();
  const admin = await createUser({ role: "admin" });
  assert.equal((await request(app).post("/api/support/tickets").send({})).status, 401);

  const res = await open(student, {}, true);
  assert.equal(res.status, 201, res.body.message);
  const t = res.body.ticket;
  assert.equal(t.number, 1001);
  assert.equal(t.status, "open");
  assert.equal(t.messages[0].attachment.fileName, "receipt.pdf");
  assert.equal(t.messages[0].attachment.fileUrl, undefined, "the stored location is never sent");
  assert.equal((await open(student, { subject: "Second one" })).body.ticket.number, 1002);

  const note = await Notification.findOne({ user: admin.user._id, type: "support", title: /#1001/ });
  assert.match(note.title, /New support ticket #1001/);

  const mine = await request(app).get("/api/support/tickets").set("Authorization", student.auth);
  assert.equal(mine.body.tickets.length, 2);
  assert.equal(mine.body.tickets[0].messages, undefined, "the list has no message texts");

  const bad = await open(student, { category: "nonsense" });
  assert.equal(bad.status, 400);
  const tooBig = await request(app).post("/api/support/tickets").set("Authorization", student.auth)
    .field("subject", "Screenshot").field("category", "technical").field("body", "See the file")
    .attach("file", Buffer.from("not really a png"), { filename: "shot.png", contentType: "image/png" });
  assert.equal(tooBig.status, 400, "a file whose content isn't what it claims is refused");
});

test("links only to the student's own order or request", async () => {
  const student = await createUser();
  const other = await createUser();
  const order = await Order.create({ user: student.user._id, itemTitle: "Document Check: My SOP", serviceType: "check", baseAmount: 1500, amount: 1500 });
  const othersOrder = await Order.create({ user: other.user._id, itemTitle: "Someone else's", serviceType: "check", baseAmount: 1500, amount: 1500 });

  const options = await request(app).get("/api/support/link-options").set("Authorization", student.auth);
  assert.deepEqual(options.body.orders.map((o) => o.label), ["Document Check: My SOP"]);

  const linked = await open(student, { linkKind: "order", linkId: String(order._id) });
  assert.equal(linked.status, 201, linked.body.message);
  assert.equal(linked.body.ticket.link.label, "Document Check: My SOP");
  const stolen = await open(student, { linkKind: "order", linkId: String(othersOrder._id) });
  assert.equal(stolen.status, 400);
  assert.equal(await DocumentRequest.countDocuments(), 0);
});

test("the conversation: the team replies (notification + email), the student answers, closes, reopens", async () => {
  const student = await createUser();
  const admin = await createUser({ role: "admin" });
  const id = (await open(student)).body.ticket._id;

  // Admins see the queue; students can't use it
  assert.equal((await request(app).get("/api/admin/support").set("Authorization", student.auth)).status, 403);
  const queue = await request(app).get("/api/admin/support?view=open").set("Authorization", admin.auth);
  assert.equal(queue.body.tickets[0].user.email, student.user.email);
  assert.equal(queue.body.counts.open, 1);

  const answered = await reply(`/api/admin/support/${id}/messages`, admin, "We found your payment and marked the order as paid.");
  assert.equal(answered.status, 201, answered.body.message);
  assert.equal(answered.body.ticket.status, "answered");
  const note = await Notification.findOne({ user: student.user._id, type: "support" });
  assert.match(note.title, /Reply to your support ticket #1001/);
  assert.equal(note.link, `/support/${id}`);
  assert.ok(getMockOutbox().some((m) => m.to === student.user.email && /#1001/.test(m.subject)), "the student gets an email");

  // The student sees "GLOBENTRA team", never the staff member's name
  const seen = await request(app).get(`/api/support/tickets/${id}`).set("Authorization", student.auth);
  assert.equal(seen.body.ticket.messages[1].authorName, "GLOBENTRA team");
  assert.equal(seen.body.ticket.messages[1].author, undefined);

  const back = await reply(`/api/support/tickets/${id}/messages`, student, "Thank you, I see it now.");
  assert.equal(back.body.ticket.status, "open");
  const closed = await request(app).post(`/api/support/tickets/${id}/close`).set("Authorization", student.auth);
  assert.equal(closed.body.ticket.status, "closed");
  const reopened = await reply(`/api/support/tickets/${id}/messages`, student, "Actually, one more question.");
  assert.equal(reopened.body.ticket.status, "open");

  // Reply and close in one step; later than 30 days a reply is refused
  const done = await reply(`/api/admin/support/${id}/messages`, admin, "Happy to help.", { close: "true" });
  assert.equal(done.body.ticket.status, "closed");
  await SupportTicket.updateOne({ _id: id }, { closedAt: new Date(Date.now() - 31 * 86400000) });
  assert.equal((await reply(`/api/support/tickets/${id}/messages`, student, "Hello?")).status, 400);
  const adminReopen = await request(app).patch(`/api/admin/support/${id}`).set("Authorization", admin.auth).send({ status: "open" });
  assert.equal(adminReopen.body.ticket.status, "answered", "reopened by the team: the last word was the team's");
});

test("tickets and attachments are private: other students get 404, admins can open the file", async () => {
  const student = await createUser();
  const other = await createUser();
  const admin = await createUser({ role: "admin" });
  const ticket = (await open(student, {}, true)).body.ticket;
  const messageId = ticket.messages[0]._id;

  assert.equal((await request(app).get(`/api/support/tickets/${ticket._id}`).set("Authorization", other.auth)).status, 404);
  assert.equal((await reply(`/api/support/tickets/${ticket._id}/messages`, other, "hi")).status, 404);
  assert.equal((await request(app).get(`/api/support/tickets/${ticket._id}/files/${messageId}/link`).set("Authorization", other.auth)).status, 404);
  const own = await request(app).get(`/api/support/tickets/${ticket._id}/files/${messageId}/link`).set("Authorization", student.auth);
  assert.equal(own.status, 200, own.body.message);
  assert.ok(own.body.url);
  assert.equal((await request(app).get(`/api/support/tickets/${ticket._id}/files/${messageId}/link`).set("Authorization", admin.auth)).status, 200);
});

test("at most 5 open tickets per student", async () => {
  const student = await createUser();
  await SupportTicket.insertMany(Array.from({ length: 5 }, (_, i) => ({ number: 2000 + i, user: student.user._id, subject: `Ticket ${i}`, category: "other", messages: [{ from: "student", body: "x" }] })));
  const sixth = await open(student);
  assert.equal(sixth.status, 400);
  assert.match(sixth.body.message, /5 open tickets/);
});

test("deleting the account removes the tickets and their files; the export includes them", async () => {
  const student = await createUser();
  const admin = await createUser({ role: "admin" });
  const ticket = (await open(student, {}, true)).body.ticket;
  await reply(`/api/admin/support/${ticket._id}/messages`, admin, "Thanks, checking.");
  const stored = (await SupportTicket.findById(ticket._id).lean()).messages[0].attachment.fileUrl;
  assert.ok(storedFileExists(stored));

  const exported = await request(app).get("/api/account/export").set("Authorization", student.auth);
  const t = exported.body.supportTickets[0];
  assert.equal(t.number, 1001);
  assert.equal(t.messages[1].author, "GLOBENTRA team");
  assert.equal(t.messages[0].attachment, "receipt.pdf");
  assert.ok(!JSON.stringify(t).includes("/private/"), "no file locations in the export");

  const del = await request(app).delete("/api/account").set("Authorization", student.auth).send({ password: student.password, confirm: "DELETE" });
  assert.equal(del.status, 200, del.body?.message);
  assert.equal(await SupportTicket.countDocuments(), 0);
  assert.equal(storedFileExists(stored), false);
});

import crypto from "node:crypto";
import mongoose from "mongoose";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import { checkoutSchema } from "../validators/paymentValidators.js";
import { markOrderTarget, orderTargetExists, paymentsReady } from "../utils/payments.js";
import { gateway, SSLCOMMERZ_MAX_AMOUNT, SSLCOMMERZ_MIN_AMOUNT } from "../utils/sslcommerz.js";
import { primaryClientUrl } from "../config/env.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import ServiceInterest from "../models/serviceInterest.js";
import { receiptEmailText } from "../utils/receipt.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Real payments through SSLCommerz (Module 28).
//
// 1. POST /api/orders/:id/checkout     (signed-in owner) opens an SSLCommerz payment session for
//    the amount WE calculated, and returns the address of SSLCommerz's secure payment page.
// 2. SSLCommerz tells our server about the payment: POST /api/payments/sslcommerz/ipn
// 3. The student comes back:            GET|POST /api/payments/sslcommerz/return
// In 2 and 3 NOTHING sent to us is trusted: we ask SSLCommerz's validation service ourselves,
// and mark the order paid only if SSLCommerz confirms a successful payment for one of THIS
// order's transaction IDs, with exactly the order's amount and currency.
// ============================================================================

const money = (amount, currency) => `${currency} ${Number(amount).toLocaleString("en-US")}`;
const SUCCESS = ["VALID", "VALIDATED"];
const publicApi = () => (process.env.PUBLIC_API_URL || "").replace(/\/+$/, "");

// A new transaction ID for every attempt (SSLCommerz allows 30 characters).
const newTranId = (orderId) => `GLB${String(orderId).slice(-12)}${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`.slice(0, 30);

// Same amount, to the paisa (SSLCommerz sends amounts as text like "1500.00").
const sameAmount = (a, b) => Math.round(Number(a) * 100) === Math.round(Number(b) * 100);

// Checks one confirmed transaction from SSLCommerz against our order and, if everything
// matches, marks the order paid (once). Returns "paid" | "already-paid" | "rejected".
export async function confirmGatewayPayment(confirmation, { source }) {
  const tranId = String(confirmation?.tran_id || "");
  if (!SUCCESS.includes(confirmation?.status) || !tranId) return "rejected";

  const order = await Order.findOne({ tranIds: tranId });
  if (!order) {
    console.warn(`SSLCommerz ${source}: unknown transaction ${tranId}`);
    return "rejected";
  }
  if (order.status === "paid") return "already-paid";

  // The amount and currency the customer was asked to pay (currency_amount/currency_type are
  // what we sent; amount/currency is what was settled, the same when we charge in BDT).
  const paidAmount = confirmation.currency_amount ?? confirmation.amount;
  const paidCurrency = confirmation.currency_type || confirmation.currency;
  if (!sameAmount(paidAmount, order.amount) || paidCurrency !== order.currency) {
    console.error(`SSLCommerz ${source}: amount/currency mismatch for order ${order._id} (${paidAmount} ${paidCurrency})`);
    return "rejected";
  }

  // Atomic: only an order that is STILL payable becomes paid, so it is never paid twice.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: PAYABLE_STATUSES } },
    {
      $set: {
        status: "paid", paidAt: new Date(), failureReason: "",
        paymentRef: String(confirmation.bank_tran_id || confirmation.val_id || tranId),
        gatewayValId: String(confirmation.val_id || ""),
        paymentMethod: String(confirmation.card_type || ""),
        riskLevel: confirmation.risk_level === undefined ? null : Number(confirmation.risk_level),
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) return order.status === "paid" ? "already-paid" : "rejected"; // e.g. cancelled meanwhile

  await markOrderTarget(updated, "paid");
  // A paid service request: the team can start (in the dashboard and by email to its handlers).
  if (updated.enquiry) {
    const entry = await ServiceInterest.findById(updated.enquiry).select("reference service name").lean();
    if (entry) {
      await notifyAdmins({
        type: "service-interest",
        title: (t) => t("admin.enquiry.paid.title", { reference: entry.reference, amount: money(updated.amount, updated.currency) }),
        message: updated.itemTitle,
        emailMessage: (t) => t("admin.enquiry.paid.title", { reference: entry.reference, amount: money(updated.amount, updated.currency) }),
        link: `/admin/service-waitlist?case=${entry._id}`,
      }, { email: true, service: entry.service }).catch((error) => console.error("Paid alert error:", error.message));
    }
  }
  if (updated.user) {
    await notify(updated.user, {
      type: "payment-success",
      title: (t) => t("payment.received.title", { amount: money(updated.amount, updated.currency) }),
      message: (t) => t("payment.received.message", {
        amount: money(updated.amount, updated.currency), item: updated.itemTitle,
        ref: updated.paymentRef,
      }),
      emailMessage: receiptEmailText(updated),
      link: `/orders/${updated._id}/receipt`,
      email: true,
    });
  }
  return "paid";
}

// Asks SSLCommerz about the order's latest attempts and confirms any successful payment.
async function checkWithGateway(order, source) {
  for (const tranId of [...order.tranIds].reverse().slice(0, 3)) {
    const answer = await gateway.queryByTranId(tranId);
    if (answer?.APIConnect !== "DONE") continue;
    const found = (answer.element || []).find((t) => SUCCESS.includes(t.status) && t.tran_id === tranId);
    if (found) return confirmGatewayPayment(found, { source });
  }
  return "not-found";
}

// POST /api/orders/:id/checkout   body: { phone, address, city, postcode }
export const startCheckout = async (req, res) => {
  try {
    if (!paymentsReady()) return res.status(503).json({ message: "Online payment is not set up on this server yet." });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id" });
    const parsed = checkoutSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!PAYABLE_STATUSES.includes(order.status)) return res.status(409).json({ message: `This order is already ${order.status}.` });
    if (!(await orderTargetExists(order, req.user._id))) {
      await Order.updateOne({ _id: order._id, status: { $in: PAYABLE_STATUSES } }, { $set: { status: "cancelled", cancelledAt: new Date() } });
      return res.status(409).json({ message: "This request no longer exists, so the order was cancelled." });
    }
    if (order.amount < SSLCOMMERZ_MIN_AMOUNT || order.amount > SSLCOMMERZ_MAX_AMOUNT) {
      return res.status(400).json({ message: `Online payments must be between ${SSLCOMMERZ_MIN_AMOUNT} and ${SSLCOMMERZ_MAX_AMOUNT.toLocaleString("en-US")} BDT.` });
    }

    const tranId = newTranId(order._id);
    // Also records when the customer accepted the Refund Policy (the checkbox above the pay button).
    await Order.updateOne({ _id: order._id }, { $push: { tranIds: tranId }, $inc: { attempts: 1 }, $set: { refundPolicyAcceptedAt: new Date() } });

    const returnUrl = (result) => `${publicApi()}/api/payments/sslcommerz/return?result=${result}&order=${order._id}`;
    const billing = parsed.data;
    let session;
    try {
      session = await gateway.createSession({
        total_amount: Number(order.amount).toFixed(2),
        currency: order.currency,
        tran_id: tranId,
        success_url: returnUrl("success"),
        fail_url: returnUrl("failed"),
        cancel_url: returnUrl("cancelled"),
        ipn_url: `${publicApi()}/api/payments/sslcommerz/ipn`,
        cus_name: req.user.fullName.slice(0, 50),
        cus_email: req.user.email.slice(0, 50),
        cus_add1: billing.address,
        cus_city: billing.city,
        cus_postcode: billing.postcode,
        cus_country: "Bangladesh",
        cus_phone: billing.phone,
        shipping_method: "NO",
        product_name: order.itemTitle.slice(0, 255),
        product_category: "Education services",
        product_profile: "non-physical-goods",
        value_a: String(order._id),
      });
    } catch (error) {
      console.error("SSLCommerz session error:", error.message);
      return res.status(502).json({ message: "The payment page could not be opened. Please try again in a moment." });
    }
    if (session?.status !== "SUCCESS" || !/^https:\/\//.test(session.GatewayPageURL || "")) {
      console.error("SSLCommerz session refused:", session?.failedreason || session?.status);
      return res.status(502).json({ message: "The payment page could not be opened. Please try again in a moment." });
    }
    res.json({ url: session.GatewayPageURL });
  } catch (error) {
    console.error("Checkout error:", error.message);
    res.status(500).json({ message: "Could not start the payment" });
  }
};

// POST /api/payments/sslcommerz/ipn   (from SSLCommerz's servers)
export const sslcommerzIpn = async (req, res) => {
  try {
    const valId = String(req.body?.val_id || "");
    if (!paymentsReady() || !valId) return res.status(200).send("IGNORED");
    const confirmation = await gateway.validate(valId); // ask SSLCommerz; never trust the post itself
    const result = await confirmGatewayPayment(confirmation, { source: "IPN" });
    res.status(200).send(result.toUpperCase());
  } catch (error) {
    console.error("SSLCommerz IPN error:", error.message);
    res.status(500).send("ERROR"); // SSLCommerz may try again
  }
};

// GET|POST /api/payments/sslcommerz/return?result=success|failed|cancelled&order=ID
// The student's browser comes back here from SSLCommerz; we check, then send them to the order page.
export const sslcommerzReturn = async (req, res) => {
  const orderId = String(req.query.order || "");
  const result = ["success", "failed", "cancelled"].includes(req.query.result) ? req.query.result : "failed";
  const backTo = (payment) => res.redirect(303, `${primaryClientUrl()}/checkout/${encodeURIComponent(orderId)}?payment=${payment}`);
  try {
    if (!paymentsReady() || !mongoose.isValidObjectId(orderId)) return res.redirect(303, `${primaryClientUrl()}/orders`);
    const order = await Order.findById(orderId);
    if (!order) return res.redirect(303, `${primaryClientUrl()}/orders`);
    if (order.status === "paid") return backTo("success");

    if (result === "success") {
      // Confirm with SSLCommerz: by the val_id it gave the browser, else by our transaction IDs.
      const valId = String(req.body?.val_id || req.query.val_id || "");
      let outcome = valId ? await confirmGatewayPayment(await gateway.validate(valId), { source: "return" }) : "not-found";
      if (outcome !== "paid" && outcome !== "already-paid") outcome = await checkWithGateway(order, "return");
      return backTo(outcome === "paid" || outcome === "already-paid" ? "success" : "pending");
    }

    // Failed or cancelled: the order simply stays payable, with a short note (no money involved).
    await Order.updateOne(
      { _id: order._id, status: { $in: PAYABLE_STATUSES } },
      { $set: { status: "failed", failureReason: result === "cancelled" ? "Payment cancelled" : "Payment failed" } }
    );
    return backTo(result);
  } catch (error) {
    console.error("SSLCommerz return error:", error.message);
    return backTo("pending");
  }
};

// POST /api/orders/:id/check-payment   (signed-in owner) "Check again" after coming back,
// in case SSLCommerz's notification is slow.
export const recheckPayment = async (req, res) => {
  try {
    if (!paymentsReady()) return res.status(503).json({ message: "Online payment is not set up on this server yet." });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id" });
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (order.status !== "paid" && order.tranIds.length) await checkWithGateway(order, "recheck");
    const fresh = await Order.findById(order._id);
    res.json({ order: fresh });
  } catch (error) {
    console.error("Payment recheck error:", error.message);
    res.status(502).json({ message: "Could not reach the payment service. Please try again in a moment." });
  }
};

// POST /api/admin/orders/:id/check-payment   (admin) "Check with SSLCommerz"
// The admin asks SSLCommerz about an unpaid order's payment attempts. A successful payment is
// confirmed exactly like one SSLCommerz reports itself (validated, amount checked, paid once).
export const adminRecheckPayment = async (req, res) => {
  try {
    if (!paymentsReady()) return res.status(503).json({ message: "Online payment is not set up on this server yet." });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id" });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    let result = order.status === "paid" ? "already-paid" : "not-found";
    if (order.status !== "paid" && order.tranIds.length) result = await checkWithGateway(order, "admin");
    await audit(req, { action: "order.payment-checked", targetType: "order", targetId: order._id, summary: `Checked "${order.itemTitle}" with SSLCommerz: ${result}` });
    res.json({ result, order: await Order.findById(order._id).lean() });
  } catch (error) {
    console.error("Admin payment recheck error:", error.message);
    res.status(502).json({ message: "Could not reach SSLCommerz. Please try again in a moment." });
  }
};

// POST /api/admin/payments/test-gateway   (admin) "Test SSLCommerz connection"
// Asks SSLCommerz to open a 10 BDT payment page with this server's settings and reports its
// answer, so a wrong store ID/password or a test/live mix-up can be seen without the server logs.
// Nothing is charged and no order is made: the page is opened only, never paid. Secrets are never
// sent back, only whether they are set.
export const testGateway = async (req, res) => {
  const settings = {
    store: process.env.SSLCOMMERZ_LIVE === "true" ? "live" : "test",
    storeIdSet: Boolean(String(process.env.SSLCOMMERZ_STORE_ID || "").trim()),
    storePasswordSet: Boolean(String(process.env.SSLCOMMERZ_STORE_PASSWORD || "").trim()),
    publicApiUrl: publicApi(),
  };
  if (!paymentsReady()) {
    return res.json({ ok: false, settings, reason: "SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD are not both set on this server." });
  }
  try {
    const back = `${publicApi()}/api/payments/sslcommerz/return?result=cancelled&order=000000000000000000000000`;
    const session = await gateway.createSession({
      total_amount: "10.00", currency: "BDT", tran_id: `GLBTEST${Date.now().toString(36)}`.slice(0, 30),
      success_url: back, fail_url: back, cancel_url: back, ipn_url: `${publicApi()}/api/payments/sslcommerz/ipn`,
      cus_name: "Connection test", cus_email: "test@example.com", cus_add1: "Dhaka", cus_city: "Dhaka", cus_postcode: "1000",
      cus_country: "Bangladesh", cus_phone: "01700000000", shipping_method: "NO",
      product_name: "Connection test", product_category: "Test", product_profile: "non-physical-goods",
    });
    const ok = session?.status === "SUCCESS" && /^https:\/\//.test(session.GatewayPageURL || "");
    await audit(req, { action: "payments.gateway-test", targetType: "order", summary: `Tested the SSLCommerz connection (${settings.store} store): ${ok ? "OK" : "refused"}` });
    res.json({ ok, settings, reason: ok ? "" : String(session?.failedreason || session?.status || "No answer from SSLCommerz").slice(0, 300) });
  } catch (error) {
    res.json({ ok: false, settings, reason: `Could not reach SSLCommerz: ${error.message}`.slice(0, 300) });
  }
};

import mongoose from "mongoose";
import ServicePrice from "../models/servicePrice.js";
import Offer, { runningOffers } from "../models/offer.js";
import Order, { ORDER_STATUSES, PAYABLE_STATUSES } from "../models/order.js";
import { SERVICE_TYPES } from "../models/documentRequest.js";
import User from "../models/user.js";
import { offerSchema, refundApproveSchema, refundDeclineSchema, refundRequestSchema, refundSchema, servicePriceSchema } from "../validators/paymentValidators.js";
import { isTestMoney, markOrderTarget, refundEligibility } from "../utils/payments.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { text } from "../utils/requestHelpers.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import { receiptEmailText, refundEmailText } from "../utils/receipt.js";
import { audit } from "../utils/audit.js";

// "BDT 1,500" (whole units, same format as the website)
const money = (amount, currency) => `${currency} ${Number(amount).toLocaleString("en-US")}`;

const firstIssue = (result) => result.error.issues[0].message;
const invalidId = (res, what = "order") => res.status(400).json({ message: `Invalid ${what} id` });

// A paid order as JSON, with the Refund Policy check ("full" = the work has not started yet,
// "review" = it has; see refundEligibility). Other orders are returned unchanged.
async function withRefundCheck(order) {
  const json = order.toJSON();
  if (order.status === "paid") json.refundCheck = await refundEligibility(order);
  return json;
}

// ---------- PUBLIC ----------

// GET /api/pricing -> active prices, so the request form can show the cost before submitting.
export const getPublicPricing = async (req, res) => {
  try {
    const [prices, offers] = await Promise.all([
      ServicePrice.find({ isActive: true }).select("serviceType title description amount urgentSurcharge currency"),
      runningOffers().select("title description percentOff services startsAt endsAt"),
    ]);
    res.json({ prices, offers, testMode: isTestMoney() });
  } catch (error) {
    console.error("Public pricing error:", error.message);
    res.status(500).json({ message: "Could not load prices" });
  }
};

// ---------- USER (protected: own orders only) ----------

// GET /api/orders
export const listMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("documentRequest", "title status")
      .populate("enquiry", "reference service");
    res.json({ orders, testMode: isTestMoney() });
  } catch (error) {
    console.error("List my orders error:", error.message);
    res.status(500).json({ message: "Could not load your orders" });
  }
};

// GET /api/orders/:id
export const getMyOrder = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id })
      .populate("documentRequest", "title status serviceType documentType")
      .populate("enquiry", "reference service");
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json({ order: await withRefundCheck(order), testMode: isTestMoney() });
  } catch (error) {
    console.error("Get my order error:", error.message);
    res.status(500).json({ message: "Could not load the order" });
  }
};

// ---------- ADMIN (protected by protect + adminOnly) ----------

// GET /api/admin/pricing -> one entry per service (unsaved services come back as null)
export const listAdminPricing = async (req, res) => {
  try {
    const prices = await ServicePrice.find();
    const byService = Object.fromEntries(prices.map((p) => [p.serviceType, p]));
    res.json({ services: SERVICE_TYPES.map((serviceType) => ({ serviceType, price: byService[serviceType] || null })), testMode: isTestMoney() });
  } catch (error) {
    console.error("Admin pricing error:", error.message);
    res.status(500).json({ message: "Could not load prices" });
  }
};

// PUT /api/admin/pricing/:serviceType -> create or update that service's price.
// Existing orders keep the amount they were created with.
export const saveServicePrice = async (req, res) => {
  try {
    const { serviceType } = req.params;
    if (!SERVICE_TYPES.includes(serviceType)) return res.status(404).json({ message: "Unknown service" });
    const parsed = servicePriceSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    const before = await ServicePrice.findOne({ serviceType }).lean(); // for the activity log
    const price = await ServicePrice.findOneAndUpdate(
      { serviceType },
      { $set: { ...parsed.data, serviceType, updatedBy: req.user._id } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
    );

    const describe = (p) => (p && p.isActive && p.amount > 0 ? money(p.amount, p.currency) : "free");
    await audit(req, {
      action: "price.update",
      targetType: "price",
      targetId: serviceType,
      summary: `Changed the ${price.title || serviceType} price: ${describe(before)} → ${describe(price)}`,
      details: {
        amountBefore: before?.amount ?? null,
        amountAfter: price.amount,
        urgentSurchargeBefore: before?.urgentSurcharge ?? null,
        urgentSurchargeAfter: price.urgentSurcharge,
        currency: price.currency,
        isActive: price.isActive,
      },
    });
    res.json({ price });
  } catch (error) {
    console.error("Save price error:", error.message);
    res.status(500).json({ message: "Could not save the price" });
  }
};

// ---------- OFFERS (Admin -> Pricing -> Offers) ----------

const describeOffer = (o) =>
  `"${o.title}" (${o.percentOff}% off ${o.services.join(", ")}, ${o.startsAt.toISOString().slice(0, 10)} to ${o.endsAt.toISOString().slice(0, 10)}${o.isActive ? "" : ", paused"})`;

// GET /api/admin/offers -> every offer, newest-ending first
export const listAdminOffers = async (req, res) => {
  try {
    const offers = await Offer.find().sort({ endsAt: -1 }).limit(200);
    res.json({ offers });
  } catch (error) {
    console.error("List offers error:", error.message);
    res.status(500).json({ message: "Could not load offers" });
  }
};

// POST /api/admin/offers
export const createOffer = async (req, res) => {
  try {
    const parsed = offerSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const offer = await Offer.create({ ...parsed.data, createdBy: req.user._id });
    await audit(req, { action: "offer.create", targetType: "offer", targetId: offer._id, summary: `Created the offer ${describeOffer(offer)}`, details: { percentOff: offer.percentOff, services: offer.services } });
    res.status(201).json({ offer });
  } catch (error) {
    console.error("Create offer error:", error.message);
    res.status(500).json({ message: "Could not save the offer" });
  }
};

// PUT /api/admin/offers/:id -> replace the offer's details. Existing orders keep their amount.
export const updateOffer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res, "offer");
    const parsed = offerSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const offer = await Offer.findByIdAndUpdate(req.params.id, { $set: parsed.data }, { returnDocument: "after", runValidators: true });
    if (!offer) return res.status(404).json({ message: "Offer not found" });
    await audit(req, { action: "offer.update", targetType: "offer", targetId: offer._id, summary: `Updated the offer ${describeOffer(offer)}`, details: { percentOff: offer.percentOff, services: offer.services, isActive: offer.isActive } });
    res.json({ offer });
  } catch (error) {
    console.error("Update offer error:", error.message);
    res.status(500).json({ message: "Could not save the offer" });
  }
};

// DELETE /api/admin/offers/:id -> orders that used it keep their discount (it is copied onto them).
export const deleteOffer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res, "offer");
    const offer = await Offer.findByIdAndDelete(req.params.id);
    if (!offer) return res.status(404).json({ message: "Offer not found" });
    await audit(req, { action: "offer.delete", targetType: "offer", targetId: offer._id, summary: `Deleted the offer ${describeOffer(offer)}` });
    res.json({ message: "Offer deleted" });
  } catch (error) {
    console.error("Delete offer error:", error.message);
    res.status(500).json({ message: "Could not delete the offer" });
  }
};

// GET /api/admin/orders?status=&search=&page=
export const listAdminOrders = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 15;
    const status = text(req.query.status);
    const search = text(req.query.search);

    const filter = {};
    if (ORDER_STATUSES.includes(status)) filter.status = status;
    // Refund work for the admin: requests to decide, and approved ones whose money is still to be sent.
    if (status === "refund-requested") Object.assign(filter, { status: "paid", "refundRequest.status": "requested" });
    if (status === "refund-approved") Object.assign(filter, { status: "paid", "refundRequest.status": "approved" });
    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      const users = await User.find({ $or: [{ fullName: pattern }, { email: pattern }] }).select("_id").lean();
      filter.$or = [{ itemTitle: pattern }, { paymentRef: pattern }, ...(users.length ? [{ user: { $in: users.map((u) => u._id) } }] : [])];
    }

    const [orders, total, statusCounts, refundRequests, refundsToSend, revenue] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("user", "fullName email")
        .populate("documentRequest", "title status")
        .populate("enquiry", "reference service"),
      Order.countDocuments(filter),
      Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Order.countDocuments({ status: "paid", "refundRequest.status": "requested" }),
      Order.countDocuments({ status: "paid", "refundRequest.status": "approved" }),
      // Money actually kept: paid orders only (refunded ones are excluded), per currency.
      Order.aggregate([{ $match: { status: "paid" } }, { $group: { _id: "$currency", amount: { $sum: "$amount" } } }]),
    ]);

    const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    for (const row of statusCounts) counts[row._id] = row.count;
    counts["refund-requested"] = refundRequests;
    counts["refund-approved"] = refundsToSend;

    res.json({
      orders: await Promise.all(orders.map(withRefundCheck)),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      counts,
      revenue: revenue.map((r) => ({ currency: r._id, amount: r.amount })),
      testMode: isTestMoney(),
    });
  } catch (error) {
    console.error("Admin orders error:", error.message);
    res.status(500).json({ message: "Could not load orders" });
  }
};

// POST /api/admin/orders/:id/refund   body: { reason }
export const refundOrder = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
    const parsed = refundSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    // Atomic: only a PAID order can be refunded, and only once.
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, status: "paid" },
      { $set: { status: "refunded", refundedAt: new Date(), refundReason: parsed.data.reason, refundRef: parsed.data.refundRef } },
      { returnDocument: "after" }
    ).populate("user", "fullName email");
    if (!order) {
      const exists = await Order.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? "Only paid orders can be refunded." : "Order not found" });
    }

    if (order.refundRequest?.status === "requested") {
      // Refunding straight away also approves the customer's open request.
      await Order.updateOne({ _id: order._id }, { $set: { "refundRequest.status": "approved", "refundRequest.decidedAt": new Date() } });
      order.refundRequest.status = "approved";
    }
    await markOrderTarget(order, "refunded");
    if (order.user?._id) {
      await notify(order.user._id, {
        type: "payment-refund",
        title: (t) => t("payment.refund.title", { amount: money(order.amount, order.currency) }),
        message: (t) => t("payment.refund.message", {
          amount: money(order.amount, order.currency), item: order.itemTitle,
                    reason: order.refundReason ? t("payment.refund.reason", { reason: order.refundReason }) : "",
        }),
        link: `/checkout/${order._id}`,
        email: true,
        emailMessage: refundEmailText(order),
      });
    }
    await audit(req, { action: "order.refund", targetType: "order", targetId: order._id, summary: `Refunded ${money(order.amount, order.currency)} for "${order.itemTitle}"`, details: { amount: order.amount, currency: order.currency, reason: order.refundReason, refundRef: order.refundRef } });
    // With SSLCommerz, the money is returned in the SSLCommerz merchant panel; this records it.
    res.json({ message: "Refund recorded", order });
  } catch (error) {
    console.error("Refund error:", error.message);
    res.status(500).json({ message: "Could not refund the order" });
  }
};

// POST /api/orders/:id/refund-request   body: { reason }
// The customer asks for their money back. An admin then refunds it (Admin -> Orders -> Refund)
// or declines with a reason. One open request at a time; a declined request can be asked again.
export const requestRefund = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
    const parsed = refundRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, status: "paid", "refundRequest.status": { $nin: ["requested", "approved"] } },
      { $set: { refundRequest: { status: "requested", reason: parsed.data.reason, requestedAt: new Date(), decidedAt: null, declineReason: "" } } },
      { returnDocument: "after" }
    );
    if (!order) {
      const mine = await Order.findOne({ _id: req.params.id, user: req.user._id }).select("status refundRequest").lean();
      if (!mine) return res.status(404).json({ message: "Order not found" });
      if (mine.status !== "paid") return res.status(409).json({ message: "Only paid orders can be refunded." });
      if (mine.refundRequest?.status === "approved") return res.status(409).json({ message: "Your refund is already approved and on its way." });
      return res.status(409).json({ message: "You have already asked for a refund of this order." });
    }

    const amount = money(order.amount, order.currency);
    await notify(req.user._id, {
      type: "payment-refund",
      title: (t) => t("refund.requested.title", { amount }),
      message: (t) => t("refund.requested.message", { item: order.itemTitle }),
      link: `/checkout/${order._id}`,
      email: true,
    });
    await notifyAdmins({
      type: "payment-refund",
      title: (t) => t("admin.refund.title", { amount }),
      message: (t) => t("admin.refund.message", { name: req.user.fullName, item: order.itemTitle, reason: order.refundRequest.reason }),
      link: "/admin/orders?status=refund-requested",
    }, { email: true });
    await audit(req, { action: "order.refund-request", targetType: "order", targetId: order._id, summary: `Asked for a refund of ${amount} for "${order.itemTitle}"` });
    res.json({ message: "Refund requested", order });
  } catch (error) {
    console.error("Refund request error:", error.message);
    res.status(500).json({ message: "Could not send the refund request" });
  }
};

// POST /api/admin/orders/:id/refund-approve   body: { note }
// Step 1 of a customer's refund: the admin agrees to it. The order stays "paid" while the admin
// sends the money back in the SSLCommerz merchant panel; step 2 is POST .../refund, which records it.
export const approveRefund = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
    const parsed = refundApproveSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    // Atomic: only an open request on a paid order can be approved, and only once.
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, status: "paid", "refundRequest.status": "requested" },
      { $set: { "refundRequest.status": "approved", "refundRequest.decidedAt": new Date(), "refundRequest.approvalNote": parsed.data.note } },
      { returnDocument: "after" }
    );
    if (!order) {
      const exists = await Order.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? "This order has no open refund request." : "Order not found" });
    }
    const amount = money(order.amount, order.currency);
    if (order.user) {
      await notify(order.user, {
        type: "payment-refund",
        title: (t) => t("refund.approved.title", { amount }),
        message: (t) => t("refund.approved.message", {
          amount, item: order.itemTitle,
          note: parsed.data.note ? t("refund.approved.note", { note: parsed.data.note }) : "",
        }),
        link: `/checkout/${order._id}`,
        email: true,
      });
    }
    await audit(req, { action: "order.refund-approve", targetType: "order", targetId: order._id, summary: `Approved the refund of ${amount} for "${order.itemTitle}"`, details: { note: parsed.data.note } });
    res.json({ message: "Refund approved", order: await withRefundCheck(order) });
  } catch (error) {
    console.error("Refund approve error:", error.message);
    res.status(500).json({ message: "Could not approve the refund" });
  }
};

// POST /api/admin/orders/:id/refund-decline   body: { reason }
export const declineRefund = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
    const parsed = refundDeclineSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, status: "paid", "refundRequest.status": "requested" },
      { $set: { "refundRequest.status": "declined", "refundRequest.decidedAt": new Date(), "refundRequest.declineReason": parsed.data.reason } },
      { returnDocument: "after" }
    );
    if (!order) {
      const exists = await Order.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? "This order has no open refund request." : "Order not found" });
    }
    if (order.user) {
      await notify(order.user, {
        type: "payment-refund",
        title: (t) => t("refund.declined.title", { item: order.itemTitle }),
        message: (t) => t("refund.declined.message", { item: order.itemTitle, reason: parsed.data.reason }),
        link: `/checkout/${order._id}`,
        email: true,
      });
    }
    await audit(req, { action: "order.refund-decline", targetType: "order", targetId: order._id, summary: `Declined the refund request for "${order.itemTitle}"`, details: { reason: parsed.data.reason } });
    res.json({ message: "Refund request declined", order });
  } catch (error) {
    console.error("Decline refund error:", error.message);
    res.status(500).json({ message: "Could not decline the refund request" });
  }
};

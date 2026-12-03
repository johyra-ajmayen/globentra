import express from "express";
import { rateLimit } from "express-rate-limit";
import { sslcommerzIpn, sslcommerzReturn } from "../controllers/gatewayController.js";

// Addresses SSLCommerz calls (Module 28). No login: SSLCommerz's servers and the returning browser
// cannot send our token, so these handlers trust NOTHING they receive and confirm every payment
// with SSLCommerz's own validation service. SSLCommerz posts ordinary web-form data.
const router = express.Router();
router.use(express.urlencoded({ extended: false, limit: "100kb" }));

// Each call makes us ask SSLCommerz, so keep it to a sensible rate per address.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false,
  message: "Too many requests",
});

router.post("/sslcommerz/ipn", limiter, sslcommerzIpn);
router.get("/sslcommerz/return", limiter, sslcommerzReturn);
router.post("/sslcommerz/return", limiter, sslcommerzReturn);

export default router;

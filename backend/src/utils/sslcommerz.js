// SSLCommerz: the payment gateway used for real payments in Bangladesh (Module 28).
// Docs: https://developer.sslcommerz.com/doc/v4/
//
// Settings (backend environment, never in the code):
//   PAYMENT_PROVIDER=sslcommerz
//   SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD   from your SSLCommerz account
//   SSLCOMMERZ_LIVE=true                             only for the LIVE store (real money);
//                                                    otherwise the free test store is used
//   PUBLIC_API_URL                                   this backend's public address, e.g.
//                                                    https://globentra-api.onrender.com
//                                                    (SSLCommerz calls us back there)
//
// Safety rules from the SSLCommerz docs, all followed in controllers/paymentController.js:
// - never trust what the browser brings back; confirm every payment with SSLCommerz's
//   validation service (server to server),
// - check the transaction ID, the amount and the currency against our own order,
// - accept only the statuses VALID / VALIDATED.

export const isLiveStore = () => process.env.SSLCOMMERZ_LIVE === "true";
const base = () => (isLiveStore() ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com");
const credentials = () => ({
  store_id: process.env.SSLCOMMERZ_STORE_ID || "",
  store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
});
const TIMEOUT_MS = 20000;

async function readJson(response, what) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`SSLCommerz ${what}: unexpected answer (HTTP ${response.status})`);
  }
}

// The three SSLCommerz services we use. Tests replace these with fakes (never the real gateway).
export const gateway = {
  // Starts a payment session. Returns { status: "SUCCESS" | "FAILED", GatewayPageURL, failedreason, sessionkey }.
  async createSession(fields) {
    const response = await fetch(`${base()}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ ...credentials(), ...fields }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return readJson(response, "session");
  },

  // Confirms one payment by its val_id. Returns { status: "VALID" | "VALIDATED" | "INVALID_TRANSACTION", tran_id, amount, ... }.
  async validate(valId) {
    const query = new URLSearchParams({ val_id: valId, ...credentials(), v: "1", format: "json" });
    const response = await fetch(`${base()}/validator/api/validationserverAPI.php?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return readJson(response, "validation");
  },

  // Looks up the payments made with one of our transaction IDs.
  // Returns { APIConnect: "DONE" | ..., no_of_trans_found, element: [ { status, tran_id, val_id, amount, ... } ] }.
  async queryByTranId(tranId) {
    const query = new URLSearchParams({ tran_id: tranId, ...credentials(), v: "1", format: "json" });
    const response = await fetch(`${base()}/validator/api/merchantTransIDvalidationAPI.php?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return readJson(response, "transaction query");
  },
};

export const SSLCOMMERZ_MIN_AMOUNT = 10; // BDT, per the docs ("from 10.00 BDT to 500000.00 BDT")
export const SSLCOMMERZ_MAX_AMOUNT = 500000;

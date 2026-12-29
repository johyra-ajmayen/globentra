import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, X } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { formatMoney, gatewayMethodName, orderStatusLabels, orderStatusTone } from "../../lib/money";

// "Test SSLCommerz connection": asks SSLCommerz to open a 10 BDT test page with the server's
// settings and shows its answer (nothing is charged, no order is made).
function GatewayTest() {
  const [state, setState] = useState({ busy: false, result: null, error: "" });
  async function run() {
    setState({ busy: true, result: null, error: "" });
    try {
      setState({ busy: false, result: await api("/admin/payments/test-gateway", { method: "POST" }), error: "" });
    } catch (err) {
      setState({ busy: false, result: null, error: err.message });
    }
  }
  const r = state.result;
  return (
    <section aria-label="SSLCommerz connection" className="mb-4 rounded-xl border border-line bg-surface p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink">Payments go through <strong>SSLCommerz</strong>. If customers can't reach the payment page, test the connection.</p>
        <button type="button" onClick={run} disabled={state.busy}
          className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 font-medium text-ink hover:border-brand-text disabled:opacity-50">
          {state.busy ? "Testing…" : "Test SSLCommerz connection"}
        </button>
      </div>
      {state.error && <p role="alert" className="mt-2 text-danger-text">{state.error}</p>}
      {r && (
        <div role="status" className="mt-3 space-y-1">
          <p className={r.ok ? "font-semibold text-brand-text" : "font-semibold text-danger-text"}>
            {r.ok ? "Connected: SSLCommerz opened a payment page with these settings." : `SSLCommerz refused: ${r.reason}`}
          </p>
          <p className="text-ink-muted">
            Store: {r.settings.store === "live" ? "LIVE (real money)" : "test"} · Store ID {r.settings.storeIdSet ? "set" : "missing"} ·
            Store password {r.settings.storePasswordSet ? "set" : "missing"} · Callback address: {r.settings.publicApiUrl || "missing"}
          </p>
          {!r.ok && (
            <p className="text-ink-muted">
              Most often: the store ID or password is wrong, or a test-store login is used with SSLCOMMERZ_LIVE=true (or a live
              store without it). Use the <em>Store ID</em> and <em>Store Password (API/Secret Key)</em> from SSLCommerz&apos;s email, not
              the merchant panel login.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// Refunds go in two steps: approve the customer's request ("Refund requests"), send the money back
// in the SSLCommerz merchant panel, then record it here with SSLCommerz's refund reference ("Refunds to send").
const STATUS_FILTERS = ["", "refund-requested", "refund-approved", "pending", "paid", "failed", "cancelled", "refunded"];
const FILTER_LABELS = { ...orderStatusLabels, "refund-requested": "Refund requests", "refund-approved": "Refunds to send" };
// What the Refund Policy says for a paid order (worked out by the server).
const POLICY_CHECK = {
  full: { text: "Policy: full refund (work not started)", tone: "text-brand-text" },
  review: { text: "Policy: work already started, normally no refund", tone: "text-ink-muted" },
};
const ORDER_STATUS_KEYS = Object.keys(orderStatusLabels);
// Older orders paid on the built-in checkout (until December 2026) say mobile/card/bank.
const METHOD_NAMES = { mobile: "Mobile banking", card: "Card", bank: "Internet banking" };
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminOrders() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(() => (STATUS_FILTERS.includes(searchParams.get("status")) ? searchParams.get("status") : ""));
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // the search actually sent (after a short pause in typing)
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${status}|${query}|${page}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  // Recording a refund as sent: which order, SSLCommerz's refund reference, and a reason.
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundForm, setRefundForm] = useState({ refundRef: "", reason: "" });
  const [refunding, setRefunding] = useState(false);
  // Approving a customer's refund request, with an optional note the customer will read.
  const [approving, setApproving] = useState({ id: null, note: "", busy: false });
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  // Declining a refund request: which order, and the reason the customer will read.
  const [declining, setDeclining] = useState({ id: null, reason: "", busy: false });
  const [checking, setChecking] = useState(null); // the order being checked with SSLCommerz

  // Wait until typing pauses before searching (fewer requests to the server).
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    if (query) params.set("search", query);
    api(`/admin/orders?${params}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, page, status, query]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const orders = data?.orders || [];

  function openRefund(order) {
    const asked = ["requested", "approved"].includes(order.refundRequest?.status);
    setRefundForm({ refundRef: "", reason: asked ? "Refund request approved" : "" });
    setRefundTarget(order);
  }

  // An unpaid order: ask SSLCommerz directly whether it was paid (e.g. the customer paid but its
  // message to our server was lost). The server marks it paid only on SSLCommerz's own answer.
  const CHECK_RESULTS = {
    paid: "SSLCommerz confirms the payment. The order is now paid and the customer was told.",
    "already-paid": "This order was already paid.",
    "not-found": "SSLCommerz has no completed payment for this order yet.",
  };
  async function checkPayment(order) {
    setActionError("");
    setNotice("");
    setChecking(order._id);
    try {
      const res = await api(`/admin/orders/${order._id}/check-payment`, { method: "POST" });
      setNotice(CHECK_RESULTS[res.result] || `SSLCommerz answered: ${res.result}. The order was not changed.`);
      if (res.result === "paid") setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setChecking(null);
  }

  async function confirmRefund() {
    setActionError("");
    setRefunding(true);
    try {
      const body = { refundRef: refundForm.refundRef.trim(), reason: refundForm.reason.trim() || "Refunded by GLOBENTRA" };
      const res = await api(`/admin/orders/${refundTarget._id}/refund`, { method: "POST", body });
      setNotice(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setRefunding(false);
    setRefundTarget(null);
  }

  async function sendApprove(e) {
    e.preventDefault();
    setActionError("");
    setApproving((a) => ({ ...a, busy: true }));
    try {
      const res = await api(`/admin/orders/${approving.id}/refund-approve`, { method: "POST", body: { note: approving.note } });
      setNotice(`${res.message}. Now send the money back in the SSLCommerz merchant panel, then press "Record refund as sent" (under "Refunds to send").`);
      setApproving({ id: null, note: "", busy: false });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
      setApproving((a) => ({ ...a, busy: false }));
    }
  }

  async function sendDecline(e) {
    e.preventDefault();
    setActionError("");
    setDeclining((d) => ({ ...d, busy: true }));
    try {
      const res = await api(`/admin/orders/${declining.id}/refund-decline`, { method: "POST", body: { reason: declining.reason } });
      setNotice(res.message);
      setDeclining({ id: null, reason: "", busy: false });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
      setDeclining((d) => ({ ...d, busy: false }));
    }
  }

  return (
    <div>
      <GatewayTest />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Orders &amp; payments</h1>
          <p className="text-sm text-ink-muted">
            Revenue (paid, not refunded):{" "}
            <strong className="text-ink">
              {data?.revenue?.length ? data.revenue.map((r) => formatMoney(r.amount, r.currency)).join(" + ") : formatMoney(0)}
            </strong>
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <label htmlFor="order-search" className="sr-only">Search orders</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="order-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Customer, item or reference"
            className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-9 text-sm text-ink outline-none placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>
      </div>


      {/* Status filter with counts */}
      <div role="group" aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s || "all"}
            type="button"
            onClick={() => { setStatus(s); setPage(1); }}
            aria-pressed={status === s}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              status === s ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"
            }`}
          >
            {s ? FILTER_LABELS[s] : "All"}
            {data?.counts && <span className="ml-1 tabular-nums">({s ? data.counts[s] ?? 0 : ORDER_STATUS_KEYS.reduce((a, k) => a + (data.counts[k] || 0), 0)})</span>}
          </button>
        ))}
      </div>

      {notice && <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}
      {(result.error || actionError) && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{actionError || result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && !data && (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-line" />)}</div>
      )}

      {data && orders.length === 0 && !loading && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">No orders found</p>
          <p className="mt-1 text-sm text-ink-muted">
            {query || status ? "Try another filter or search." : "Orders appear when customers request a paid service. Set prices on the Pricing page."}
          </p>
        </div>
      )}

      {orders.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface ${loading ? "opacity-60" : ""}`}>
          {orders.map((order) => (
            <li key={order._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="truncate text-sm font-medium text-ink">{order.itemTitle}</p>
                <p className="truncate text-xs text-ink-muted">
                  {order.user?.fullName || "Deleted user"}{order.user?.email ? ` (${order.user.email})` : ""} · {fmtDate(order.createdAt)}
                  {order.paymentRef && <> · <span className="font-mono">{order.paymentRef}</span></>}
                  {order.paymentMethod && ` · ${METHOD_NAMES[order.paymentMethod] || gatewayMethodName(order.paymentMethod)}`}
                  {order.paymentAccount && ` (${order.paymentAccount})`}
                  {order.riskLevel === 1 && <> · <strong className="text-danger-text">flagged as risky by SSLCommerz, check before starting work</strong></>}
                  {order.enquiry?.reference && ` · enquiry ${order.enquiry.reference}`}
                  {!order.documentRequest && !order.enquiry && " · request deleted"}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-ink">{formatMoney(order.amount, order.currency)}</span>
              <Badge tone={orderStatusTone[order.status]}>{orderStatusLabels[order.status]}</Badge>
              {order.status === "pending" && (
                <button type="button" onClick={() => checkPayment(order)} disabled={checking === order._id}
                  className="text-sm font-medium text-brand-text hover:underline disabled:opacity-60">
                  {checking === order._id ? "Checking…" : "Check with SSLCommerz"}
                </button>
              )}
              <span className="w-20 text-right">
                {order.status === "paid" && !["requested", "approved"].includes(order.refundRequest?.status) && (
                  <button onClick={() => openRefund(order)} className="text-sm font-medium text-danger-text hover:underline">Refund</button>
                )}
              </span>
              {order.status === "refunded" && order.refundRef && (
                <p className="basis-full text-xs text-ink-muted">Refunded {order.refundedAt && fmtDate(order.refundedAt)} · SSLCommerz refund reference <span className="font-mono">{order.refundRef}</span></p>
              )}
              {order.status === "paid" && order.refundRequest?.status === "approved" && (
                <div className="basis-full rounded-lg border border-brand/40 bg-brand-soft px-3 py-2 text-sm text-ink">
                  <p>
                    <strong>Refund approved</strong> {order.refundRequest.decidedAt && `on ${fmtDate(order.refundRequest.decidedAt)}`}: send{" "}
                    {formatMoney(order.amount, order.currency)} back in the SSLCommerz merchant panel (Transactions → find{" "}
                    <span className="font-mono">{order.paymentRef || "the payment"}</span> → Refund), then record it here.
                  </p>
                  <button type="button" onClick={() => openRefund(order)} className="mt-2 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">Record refund as sent</button>
                </div>
              )}
              {order.status === "paid" && order.refundRequest?.status === "requested" && (
                <div className="basis-full rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink">
                  <p><strong>Refund requested</strong> {order.refundRequest.requestedAt && `on ${fmtDate(order.refundRequest.requestedAt)}`}: “{order.refundRequest.reason}”</p>
                  {POLICY_CHECK[order.refundCheck] && <p className={`mt-1 text-xs font-medium ${POLICY_CHECK[order.refundCheck].tone}`}>{POLICY_CHECK[order.refundCheck].text}</p>}
                  {approving.id === order._id ? (
                    <form onSubmit={sendApprove} className="mt-2 flex flex-wrap items-end gap-2">
                      <label className="min-w-0 flex-1 basis-64">
                        <span className="text-xs font-medium text-ink-muted">Note for the customer (optional)</span>
                        <input value={approving.note} onChange={(e) => setApproving((a) => ({ ...a, note: e.target.value }))} maxLength={300}
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
                      </label>
                      <button type="submit" disabled={approving.busy} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">{approving.busy ? "Approving…" : "Approve refund"}</button>
                      <button type="button" onClick={() => setApproving({ id: null, note: "", busy: false })} className="rounded-lg border border-line px-3 py-2 text-sm text-ink">Cancel</button>
                    </form>
                  ) : declining.id === order._id ? (
                    <form onSubmit={sendDecline} className="mt-2 flex flex-wrap items-end gap-2">
                      <label className="min-w-0 flex-1 basis-64">
                        <span className="text-xs font-medium text-ink-muted">Reason the customer will read</span>
                        <input value={declining.reason} onChange={(e) => setDeclining((d) => ({ ...d, reason: e.target.value }))} required minLength={5} maxLength={500}
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
                      </label>
                      <button type="submit" disabled={declining.busy} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">{declining.busy ? "Sending…" : "Send decline"}</button>
                      <button type="button" onClick={() => setDeclining({ id: null, reason: "", busy: false })} className="rounded-lg border border-line px-3 py-2 text-sm text-ink">Cancel</button>
                    </form>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={() => { setDeclining({ id: null, reason: "", busy: false }); setApproving({ id: order._id, note: "", busy: false }); }} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">Approve…</button>
                      <button type="button" onClick={() => { setApproving({ id: null, note: "", busy: false }); setDeclining({ id: order._id, reason: "", busy: false }); }} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:border-brand-text">Decline</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Previous</button>
          <span className="text-ink-muted">Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Next</button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Record refund as sent?"
        message={refundTarget ? (
          <>
            <p>
              {formatMoney(refundTarget.amount, refundTarget.currency)} for “{refundTarget.itemTitle}” will be marked as refunded, the customer
              gets the refund email, and they lose access to the returned document. This only records it in GLOBENTRA: send the money back
              first in your SSLCommerz merchant panel.
            </p>
            <label className="mt-3 block">
              <span className="text-xs font-medium text-ink">SSLCommerz refund reference (optional)</span>
              <input value={refundForm.refundRef} onChange={(e) => setRefundForm((f) => ({ ...f, refundRef: e.target.value }))} maxLength={60}
                placeholder="e.g. the refund_ref_id SSLCommerz shows" className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40 font-mono" />
            </label>
            <label className="mt-2 block">
              <span className="text-xs font-medium text-ink">Reason the customer will read</span>
              <input value={refundForm.reason} onChange={(e) => setRefundForm((f) => ({ ...f, reason: e.target.value }))} maxLength={300}
                placeholder="e.g. We could not deliver on time" className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
            </label>
          </>
        ) : ""}
        confirmLabel="Record refund"
        danger
        busy={refunding}
        onConfirm={confirmRefund}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}

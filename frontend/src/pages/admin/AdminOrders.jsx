import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, X } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { formatMoney, orderStatusLabels, orderStatusTone } from "../../lib/money";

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
            Store: {r.settings.store === "live" ? "LIVE (real money)" : "test (sandbox)"} · Store ID {r.settings.storeIdSet ? "set" : "missing"} ·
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

const STATUS_FILTERS = ["", "refund-requested", "pending", "paid", "failed", "cancelled", "refunded"];
const FILTER_LABELS = { ...orderStatusLabels, "refund-requested": "Refund requests" };
const ORDER_STATUS_KEYS = Object.keys(orderStatusLabels);
// The ways to pay on GLOBENTRA's own checkout page; SSLCommerz's names (e.g. "BKASH-BKash") show as they are.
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
  const [refundTarget, setRefundTarget] = useState(null);
  const [refunding, setRefunding] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  // Declining a refund request: which order, and the reason the customer will read.
  const [declining, setDeclining] = useState({ id: null, reason: "", busy: false });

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

  async function confirmRefund() {
    setActionError("");
    setRefunding(true);
    try {
      const reason = refundTarget.refundRequest?.status === "requested" ? "Refund request approved" : "Refunded by admin";
      const res = await api(`/admin/orders/${refundTarget._id}/refund`, { method: "POST", body: { reason } });
      setNotice(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setRefunding(false);
    setRefundTarget(null);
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
      {data?.checkout === "sslcommerz" && <GatewayTest />}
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
                  {order.paymentMethod && ` · ${METHOD_NAMES[order.paymentMethod] || order.paymentMethod}`}
                  {order.paymentAccount && ` (${order.paymentAccount})`}
                  {order.riskLevel === 1 && <> · <strong className="text-danger-text">flagged as risky by SSLCommerz, check before starting work</strong></>}
                  {order.enquiry?.reference && ` · enquiry ${order.enquiry.reference}`}
                  {!order.documentRequest && !order.enquiry && " · request deleted"}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-ink">{formatMoney(order.amount, order.currency)}</span>
              <Badge tone={orderStatusTone[order.status]}>{orderStatusLabels[order.status]}</Badge>
              <span className="w-20 text-right">
                {order.status === "paid" && order.refundRequest?.status !== "requested" && (
                  <button onClick={() => setRefundTarget(order)} className="text-sm font-medium text-danger-text hover:underline">Refund</button>
                )}
              </span>
              {order.status === "paid" && order.refundRequest?.status === "requested" && (
                <div className="basis-full rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink">
                  <p><strong>Refund requested</strong> {order.refundRequest.requestedAt && `on ${fmtDate(order.refundRequest.requestedAt)}`}: “{order.refundRequest.reason}”</p>
                  {declining.id === order._id ? (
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
                      <button type="button" onClick={() => setRefundTarget(order)} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">Approve refund</button>
                      <button type="button" onClick={() => setDeclining({ id: order._id, reason: "", busy: false })} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:border-brand-text">Decline</button>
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
        title="Refund this order?"
        message={refundTarget ? `${formatMoney(refundTarget.amount, refundTarget.currency)} for "${refundTarget.itemTitle}" will be marked as refunded, and the customer will lose access to the returned document.${data?.checkout === "sslcommerz" ? " This only records the refund in GLOBENTRA: send the money back first in your SSLCommerz merchant panel (Transactions → Refund)." : ""}` : ""}
        confirmLabel="Refund"
        danger
        busy={refunding}
        onConfirm={confirmRefund}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}

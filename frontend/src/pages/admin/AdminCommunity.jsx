import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ExternalLink, GraduationCap, Trash2, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";

// Admin -> Community (Phase 3, task 15). Every question, success story and answer waits here
// until an admin publishes it. Admins always see who wrote it, even when it is posted anonymously.
// Alumni badges are given in Admin -> Users.

const FILTERS = [
  { id: "pending", label: "Waiting for review" },
  { id: "published", label: "Published" },
  { id: "rejected", label: "Rejected" },
];
const fmt = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminCommunity() {
  const [status, setStatus] = useState("pending");
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${status}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const [busyId, setBusyId] = useState("");
  const [rejecting, setRejecting] = useState(null); // { what, id, reason }
  const [toDelete, setToDelete] = useState(null); // { what, item }
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let ignore = false;
    api(`/admin/community?status=${status}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, status]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const posts = data?.posts || [];
  const answers = data?.answers || [];
  const pendingTotal = data ? data.pending.posts + data.pending.answers : 0;

  async function moderate(what, id, body) {
    setActionError("");
    setBusyId(id);
    try {
      await api(`/admin/community/${what}/${id}`, { method: "PATCH", body });
      setRejecting(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setBusyId("");
  }

  async function confirmDelete() {
    setActionError("");
    try {
      await api(`/admin/community/${toDelete.what}/${toDelete.item._id}`, { method: "DELETE" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setToDelete(null);
  }

  // Publish / Reject / Delete buttons, and the reason box while rejecting.
  function actions(what, item) {
    const busy = busyId === item._id;
    const isRejecting = rejecting?.id === item._id;
    return (
      <div className="mt-3">
        <div className="flex flex-wrap gap-2">
          {item.status !== "published" && (
            <button type="button" disabled={busy} onClick={() => moderate(what, item._id, { status: "published" })} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              <CheckCircle2 size={15} aria-hidden="true" /> Publish
            </button>
          )}
          {item.status !== "rejected" && !isRejecting && (
            <button type="button" disabled={busy} onClick={() => setRejecting({ what, id: item._id, reason: "" })} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-brand-soft disabled:opacity-60">
              <XCircle size={15} aria-hidden="true" /> {item.status === "published" ? "Unpublish" : "Reject"}
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => setToDelete({ what, item })} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-danger-text hover:bg-danger-bg disabled:opacity-60">
            <Trash2 size={15} aria-hidden="true" /> Delete
          </button>
        </div>
        {isRejecting && (
          <form
            onSubmit={(e) => { e.preventDefault(); moderate(what, item._id, { status: "rejected", reason: rejecting.reason.trim() }); }}
            className="mt-3 rounded-lg border border-line bg-page p-3"
          >
            <label htmlFor={`reason-${item._id}`} className="block text-sm font-medium text-ink">Reason (sent to the author, optional)</label>
            <input
              id={`reason-${item._id}`}
              value={rejecting.reason}
              maxLength={300}
              onChange={(e) => setRejecting((r) => ({ ...r, reason: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
            />
            <div className="mt-2 flex gap-2">
              <button type="submit" disabled={busy} className="rounded-lg bg-danger-text px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
                {item.status === "published" ? "Unpublish" : "Reject"}
              </button>
              <button type="button" onClick={() => setRejecting(null)} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink">Cancel</button>
            </div>
          </form>
        )}
      </div>
    );
  }

  function author(item) {
    const a = item.author;
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span className="font-medium text-ink">{a ? a.fullName : "Deleted account"}</span>
        {a?.email && <span>{a.email}</span>}
        {a?.alumniOf && <Badge tone="brand"><GraduationCap size={12} aria-hidden="true" /> Alumni · {a.alumniOf}</Badge>}
        {item.anonymous && <Badge tone="muted">Shown as anonymous</Badge>}
        <span>{fmt(item.createdAt)}</span>
      </p>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">Community</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Questions, success stories and answers from members. Nothing is public until you publish it.
        Remove phone numbers, ID numbers, payment details and advertising by rejecting with a reason.
        Give alumni badges in <Link to="/admin/users" className="font-medium text-brand-text underline">Users</Link>.
      </p>

      <div role="group" aria-label="Filter community posts" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={status === f.id}
            onClick={() => { setStatus(f.id); setRejecting(null); }}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${status === f.id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}
          >
            {f.label}
            {f.id === "pending" && data && <span className="ml-1 tabular-nums">({pendingTotal})</span>}
          </button>
        ))}
      </div>

      {(result.error || actionError) && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{actionError || result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && !data && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-lg bg-line" />)}</div>}

      {data && (
        <div className={`space-y-8 ${loading ? "opacity-60" : ""}`}>
          <section aria-labelledby="posts-heading">
            <h2 id="posts-heading" className="mb-2 text-lg font-semibold text-ink">Questions and stories <span className="tabular-nums text-ink-muted">({posts.length})</span></h2>
            {posts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">Nothing here.</p>
            ) : (
              <ul className="space-y-3">
                {posts.map((p) => (
                  <li key={p._id} className="rounded-xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={p.kind === "story" ? "warm" : "brand"}>{p.kind === "story" ? "Success story" : "Question"}</Badge>
                      {p.country && <Badge tone="muted">{p.country}</Badge>}
                      {p.status === "published" && (
                        <Link to={`/community/${p._id}`} className="inline-flex items-center gap-1 text-xs font-medium text-brand-text underline">
                          View on the site <ExternalLink size={12} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                    <h3 className="mt-2 font-semibold text-ink">{p.title}</h3>
                    {author(p)}
                    {p.programme && <p className="mt-1 text-xs text-ink-muted">Programme: {p.programme}</p>}
                    <p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line break-words text-sm leading-6 text-ink">{p.body}</p>
                    {p.rejectReason && <p className="mt-2 text-xs text-danger-text">Reason given: {p.rejectReason}</p>}
                    {actions("posts", p)}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="answers-heading">
            <h2 id="answers-heading" className="mb-2 text-lg font-semibold text-ink">Answers <span className="tabular-nums text-ink-muted">({answers.length})</span></h2>
            {answers.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">Nothing here.</p>
            ) : (
              <ul className="space-y-3">
                {answers.map((a) => (
                  <li key={a._id} className="rounded-xl border border-line bg-surface p-4">
                    <p className="text-xs text-ink-muted">
                      Answer to:{" "}
                      {a.post ? <span className="font-medium text-ink">{a.post.title}</span> : <span>(question deleted)</span>}
                      {a.post && a.post.status !== "published" && <span> · the question is not published yet</span>}
                    </p>
                    {author(a)}
                    <p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line break-words text-sm leading-6 text-ink">{a.body}</p>
                    {a.rejectReason && <p className="mt-2 text-xs text-danger-text">Reason given: {a.rejectReason}</p>}
                    {actions("answers", a)}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        title={toDelete?.what === "posts" ? "Delete this post?" : "Delete this answer?"}
        message={toDelete?.what === "posts" ? "The post and all its answers are removed for good." : "The answer is removed for good."}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

import { useEffect, useState } from "react";
import { GraduationCap, MailCheck, MailQuestion, Search, UserCog, X } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import AlumniDialog from "../../components/admin/AlumniDialog";
import StaffDialog from "../../components/admin/StaffDialog";
import { SERVICE_ADMIN_NAMES } from "../../lib/services";

// "2026-11-17T..." -> "17 Nov 2026"
const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Whether the person confirmed their email address (Module 9). Text, not colour alone.
function VerifiedBadge({ verified }) {
  return (
    <Badge tone={verified ? "brand" : "muted"}>
      {verified ? <MailCheck size={12} aria-hidden="true" /> : <MailQuestion size={12} aria-hidden="true" />}
      {verified ? "Email verified" : "Not verified"}
    </Badge>
  );
}

// Community alumni badge (Phase 3, task 15): shows the country, or offers to add one.
function AlumniButton({ u, onClick }) {
  return (
    <button
      onClick={() => onClick(u)}
      aria-label={u.alumniOf ? `Alumni badge of ${u.fullName}: ${u.alumniOf}. Change` : `Give ${u.fullName} an alumni badge`}
      className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-brand-soft"
    >
      <GraduationCap size={12} aria-hidden="true" /> {u.alumniOf ? `Alumni · ${u.alumniOf}` : "Alumni"}
    </button>
  );
}

// The role, and for staff the services they handle.
function RoleBadge({ u }) {
  if (u.role !== "staff") return <Badge tone={u.role === "admin" ? "brand" : "muted"}>{u.role === "applicant" ? "member" : u.role}</Badge>;
  return <Badge tone="brand">staff · {(u.staffServices || []).map((k) => SERVICE_ADMIN_NAMES[k] || k).join(", ")}</Badge>;
}

// Staff access (members and staff; admins already see everything).
function StaffButton({ u, onClick }) {
  if (u.role === "admin") return null;
  return (
    <button
      onClick={() => onClick(u)}
      aria-label={u.role === "staff" ? `Change the staff access of ${u.fullName}` : `Make ${u.fullName} a staff member`}
      className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-brand-soft"
    >
      <UserCog size={12} aria-hidden="true" /> {u.role === "staff" ? "Staff access" : "Make staff"}
    </button>
  );
}

// The Activate / Deactivate button. Your own account shows "You" (the backend blocks it too).
function ActionButton({ u, isMe, onClick }) {
  if (isMe) return <span className="text-xs text-ink-muted">You</span>;
  return (
    <button
      onClick={() => onClick(u)}
      className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
        u.isActive
          ? "border-danger-text/40 text-danger-text hover:bg-danger-bg"
          : "border-brand-text/40 text-brand-text hover:bg-brand-soft"
      }`}
    >
      {u.isActive ? "Deactivate" : "Activate"}
    </button>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth(); // the admin who is logged in

  const [data, setData] = useState({ users: [], total: 0, page: 1, pages: 1 });
  const [search, setSearch] = useState("");   // what is typed in the box
  const [query, setQuery] = useState("");     // what we actually send (after a short pause)
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // change it to reload the list

  const [target, setTarget] = useState(null); // the user we are asking to confirm about
  const [busy, setBusy] = useState(false);    // true while the status change is saving
  const [notice, setNotice] = useState("");   // success message
  const [alumniTarget, setAlumniTarget] = useState(null); // the user whose alumni badge is being edited
  const [staffTarget, setStaffTarget] = useState(null);   // the user whose staff access is being edited

  // DEBOUNCE: wait 350ms after the last keystroke before searching,
  // so we don't call the server on every single letter.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1); // a new search starts from page 1
    }, 350);
    return () => clearTimeout(timer); // typing again cancels the previous timer
  }, [search]);

  // Load the list whenever the page number, the search or reloadKey changes
  useEffect(() => {
    let ignore = false; // if the user changes page quickly, we ignore the old answer

    async function loadUsers() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        const result = await api(`/admin/users?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadUsers();
    return () => { ignore = true; };
  }, [page, query, reloadKey]);

  // The success message disappears by itself after 3.5 seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // The admin confirmed: call the backend, then update just that user in the list
  const handleConfirm = async () => {
    setBusy(true);
    try {
      const result = await api(`/admin/users/${target._id}/status`, { method: "PATCH" });
      setData((d) => ({
        ...d,
        users: d.users.map((u) => (u._id === result.user._id ? result.user : u)),
      }));
      setNotice(`${result.user.fullName} was ${result.user.isActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
    setTarget(null); // close the dialog
  };

  // The alumni badge was saved: update that user in the list
  const handleAlumniSaved = (updated) => {
    setData((d) => ({ ...d, users: d.users.map((u) => (u._id === updated._id ? { ...u, alumniOf: updated.alumniOf } : u)) }));
    setNotice(updated.alumniOf ? `${updated.fullName} now has the alumni badge (${updated.alumniOf}).` : `The alumni badge of ${updated.fullName} was removed.`);
    setAlumniTarget(null);
  };

  const handleStaffSaved = (updated) => {
    setData((d) => ({ ...d, users: d.users.map((u) => (u._id === updated._id ? { ...u, role: updated.role, staffServices: updated.staffServices } : u)) }));
    setNotice(updated.role === "staff"
      ? `${updated.fullName} is now staff for: ${(updated.staffServices || []).map((k) => SERVICE_ADMIN_NAMES[k] || k).join(", ")}.`
      : `${updated.fullName} is a member account again.`);
    setStaffTarget(null);
  };

  const { users } = data;
  const isEmpty = !loading && users.length === 0;

  return (
    <div>
      {/* Heading + search */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Users</h1>
          <p className="text-sm text-ink-muted">
            {data.total} {data.total === 1 ? "user" : "users"}
            {query && ` matching "${query}"`}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <Search size={16} aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="user-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email"
            className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-9 text-sm text-ink outline-none placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Success message (role="status" is announced politely by screen readers) */}
      {notice && (
        <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>
      )}

      {/* Error message with a retry button */}
      {error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* First load: grey placeholder rows */}
      {loading && users.length === 0 && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-line" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {isEmpty && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">No users found</p>
          <p className="mt-1 text-sm text-ink-muted">
            {query ? "Try a different name or email." : "Users will appear here when people register."}
          </p>
          {query && (
            <button onClick={() => setSearch("")} className="mt-3 text-sm font-medium text-brand-text hover:underline">
              Clear search
            </button>
          )}
        </div>
      )}

      {users.length > 0 && (
        // Slightly faded while a new page is loading
        <div className={loading ? "opacity-60 transition" : "transition"}>

          {/* TABLE: tablets and larger */}
          <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-page text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">User</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Joined</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-page/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{u.fullName}</p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3"><RoleBadge u={u} /></td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap gap-1.5">
                        <Badge tone={u.isActive ? "muted" : "danger"}>{u.isActive ? "Active" : "Deactivated"}</Badge>
                        <VerifiedBadge verified={u.emailVerified} />
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex flex-wrap items-center justify-end gap-2">
                        <AlumniButton u={u} onClick={setAlumniTarget} />
                        <StaffButton u={u} onClick={setStaffTarget} />
                        <ActionButton u={u} isMe={u._id === me?._id} onClick={setTarget} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* CARDS: phones. A table is too wide for a small screen, so each user becomes a card. */}
          <ul className="space-y-2 md:hidden">
            {users.map((u) => (
              <li key={u._id} className="rounded-xl border border-line bg-surface p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{u.fullName}</p>
                    <p className="truncate text-xs text-ink-muted">{u.email}</p>
                  </div>
                  <ActionButton u={u} isMe={u._id === me?._id} onClick={setTarget} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <RoleBadge u={u} />
                  <Badge tone={u.isActive ? "muted" : "danger"}>{u.isActive ? "Active" : "Deactivated"}</Badge>
                  <VerifiedBadge verified={u.emailVerified} />
                  <AlumniButton u={u} onClick={setAlumniTarget} />
                  <StaffButton u={u} onClick={setStaffTarget} />
                  <span className="text-xs text-ink-muted">Joined {formatDate(u.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-ink-muted">Page {data.page} of {data.pages}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page <= 1 || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= data.pages || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <StaffDialog key={staffTarget?._id || "staff-closed"} user={staffTarget} onSaved={handleStaffSaved} onClose={() => setStaffTarget(null)} />
      <AlumniDialog key={alumniTarget?._id || "closed"} user={alumniTarget} onSaved={handleAlumniSaved} onClose={() => setAlumniTarget(null)} />

      {/* The confirm popup. It shows when "target" is a user. */}
      <ConfirmDialog
        open={!!target}
        busy={busy}
        danger={target?.isActive}
        title={target?.isActive ? "Deactivate this account?" : "Activate this account?"}
        message={
          target?.isActive
            ? `${target?.fullName} will no longer be able to sign in. You can activate the account again at any time.`
            : `${target?.fullName} will be able to sign in again.`
        }
        confirmLabel={target?.isActive ? "Deactivate" : "Activate"}
        onConfirm={handleConfirm}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
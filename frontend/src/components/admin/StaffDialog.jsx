import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { SERVICES, SERVICE_ADMIN_NAMES } from "../../lib/services";

// Admin -> Users: make someone a staff member for some services, change their services, or make
// them a customer account again. A staff member sees ONLY the service requests of the services
// ticked here, and nothing else in the admin area (the server enforces it). They must turn on
// two-step sign-in before the team area opens.
// user: the user to edit (null = closed). onSaved(updatedUser) after a change. Give it
// key={user?._id} so it starts fresh for each person.
export default function StaffDialog({ user, onSaved, onClose }) {
  const ref = useRef(null);
  const isStaff = user?.role === "staff";
  const [services, setServices] = useState(isStaff ? user.staffServices || [] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (user && !dialog.open) dialog.showModal();
    if (!user && dialog.open) dialog.close();
  }, [user]);

  async function save(body) {
    setBusy(true);
    setError("");
    try {
      const result = await api(`/admin/users/${user._id}/staff`, { method: "PATCH", body });
      onSaved(result.user);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const toggle = (kind) => setServices((cur) => (cur.includes(kind) ? cur.filter((k) => k !== kind) : [...cur, kind]));

  return (
    <dialog
      ref={ref}
      aria-labelledby="staff-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      {user && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!services.length) { setError("Tick at least one service."); return; }
            save({ staff: true, services });
          }}
          className="p-5"
        >
          <h2 id="staff-title" className="text-lg font-semibold">Staff access</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {user.fullName} will see only the service requests of the services you tick: messages, private files and notes
            included. Nothing else in the admin area. They need two-step sign-in first.
          </p>
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Services they handle</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {SERVICES.map(({ kind }) => (
                <label key={kind} className="flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm">
                  <input type="checkbox" checked={services.includes(kind)} onChange={() => toggle(kind)} className="h-4 w-4 accent-brand" />
                  {SERVICE_ADMIN_NAMES[kind]}
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {isStaff && (
              <button type="button" disabled={busy} onClick={() => save({ staff: false })} className="mr-auto rounded-lg border border-danger-text/40 px-3 py-2 text-sm font-medium text-danger-text hover:bg-danger-bg disabled:opacity-60">
                Remove staff access
              </button>
            )}
            <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-brand-soft">Cancel</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">Save</button>
          </div>
        </form>
      )}
    </dialog>
  );
}

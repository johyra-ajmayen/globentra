import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";

// Admin -> Users: give or remove a community alumni badge (Phase 3, task 15).
// "Alumni · studied in Germany" then shows next to the person's community posts and answers.
// user: the user to edit (null = closed). onSaved(updatedUser) after a change.
// Give it key={user?._id} so it starts fresh for each person.
export default function AlumniDialog({ user, onSaved, onClose }) {
  const ref = useRef(null);
  const [country, setCountry] = useState(user?.alumniOf || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (user && !dialog.open) dialog.showModal();
    if (!user && dialog.open) dialog.close();
  }, [user]);

  async function save(alumniOf) {
    setBusy(true);
    setError("");
    try {
      const result = await api(`/admin/users/${user._id}/alumni`, { method: "PATCH", body: { alumniOf } });
      onSaved(result.user);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="alumni-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      {user && (
        <form onSubmit={(e) => { e.preventDefault(); save(country.trim()); }} className="p-5">
          <h2 id="alumni-title" className="text-lg font-semibold">Alumni badge</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {user.fullName} studied abroad? Their community posts and answers then show
            “Alumni · studied in …”. Only give it when you have checked it.
          </p>
          <label htmlFor="alumni-country" className="mt-4 block text-sm font-medium">Country they studied in</label>
          <input
            id="alumni-country"
            value={country}
            maxLength={60}
            required
            onChange={(e) => setCountry(e.target.value)}
            placeholder="e.g. Germany"
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
          />
          {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {user.alumniOf && (
              <button type="button" disabled={busy} onClick={() => save("")} className="mr-auto rounded-lg border border-danger-text/40 px-3 py-2 text-sm font-medium text-danger-text hover:bg-danger-bg disabled:opacity-60">
                Remove badge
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

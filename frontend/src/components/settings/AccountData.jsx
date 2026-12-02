import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Download, Loader2, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import ProtectedDownload from "../ProtectedDownload";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// "Your data": download everything GLOBENTRA stores about you, or delete your account.
export default function AccountData() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  // Native <dialog>: Escape closes it and keyboard focus stays inside.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    if (deleting) return;
    setOpen(false);
    setPassword("");
    setConfirm("");
    setError("");
  }

  async function handleDelete(e) {
    e.preventDefault();
    setError("");
    if (confirm !== "DELETE") return setError("Type DELETE (in capital letters) to confirm.");
    setDeleting(true);
    try {
      await api("/account", { method: "DELETE", body: { password, confirm } });
      logout();
      navigate("/login", { replace: true, state: { accountDeleted: true } });
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Download your data</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-muted">
            A file with your profile, saved opportunities, applications, document requests, orders and notifications.
          </p>
        </div>
        <ProtectedDownload
          apiPath="/account/export"
          fileName={`globentra-my-data-${today}.json`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-ink hover:bg-brand-soft"
        >
          <Download size={15} aria-hidden="true" /> Download my data
        </ProtectedDownload>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <div>
          <p className="text-sm font-medium text-danger-text">Delete your account</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-muted">
            Removes your account, applications, saved items, document requests and uploaded files. This cannot be undone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-danger-text/40 px-3.5 py-2 text-sm font-medium text-danger-text hover:bg-danger-bg"
        >
          <Trash2 size={15} aria-hidden="true" /> Delete account
        </button>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-account-title"
        onCancel={(e) => { e.preventDefault(); close(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-raised p-0 text-ink shadow-xl backdrop:bg-black/50"
      >
        <form onSubmit={handleDelete} className="p-6" noValidate>
          <h2 id="delete-account-title" className="font-sans text-lg font-semibold text-ink">Delete your account?</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">
            <li>Your applications, saved opportunities, document requests and uploaded files are deleted.</li>
            <li>Unpaid orders are cancelled. Paid orders are kept as anonymous financial records.</li>
            <li>You'll be signed out, and this cannot be undone.</li>
          </ul>
          <p className="mt-3 text-sm text-ink-muted">Tip: download your data first if you want a copy.</p>

          <div className="mt-5 space-y-3">
            <div>
              <label htmlFor="delete-password" className="mb-1 block text-sm font-medium text-ink">Your password</label>
              <input id="delete-password" type="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="delete-confirm" className="mb-1 block text-sm font-medium text-ink">Type DELETE to confirm</label>
              <input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off" spellCheck={false} className={inputClass} />
            </div>
          </div>

          {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} disabled={deleting}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60">
              Keep my account
            </button>
            <button type="submit" disabled={deleting || !password || confirm !== "DELETE"}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              {deleting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Delete permanently
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

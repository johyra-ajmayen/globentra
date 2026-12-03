import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Download, Loader2, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import ProtectedDownload from "../ProtectedDownload";
import { useLanguage } from "../../context/LanguageContext";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// "Your data": download everything GLOBENTRA stores about you, or delete your account.
export default function AccountData() {
  const { logout } = useAuth();
  const { t } = useLanguage();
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
    if (confirm !== "DELETE") return setError(t("data.typeDeleteError"));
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
          <p className="text-sm font-medium text-ink">{t("data.download")}</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-muted">
            {t("data.downloadText")}
          </p>
        </div>
        <ProtectedDownload
          apiPath="/account/export"
          fileName={`globentra-my-data-${today}.json`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-ink hover:bg-brand-soft"
        >
          <Download size={15} aria-hidden="true" /> {t("data.downloadButton")}
        </ProtectedDownload>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <div>
          <p className="text-sm font-medium text-danger-text">{t("data.delete")}</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-muted">
            {t("data.deleteText")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-danger-text/40 px-3.5 py-2 text-sm font-medium text-danger-text hover:bg-danger-bg"
        >
          <Trash2 size={15} aria-hidden="true" /> {t("data.deleteButton")}
        </button>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-account-title"
        onCancel={(e) => { e.preventDefault(); close(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-raised p-0 text-ink shadow-xl backdrop:bg-black/50"
      >
        <form onSubmit={handleDelete} className="p-6" noValidate>
          <h2 id="delete-account-title" className="font-sans text-lg font-semibold text-ink">{t("data.dialogTitle")}</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">
            <li>{t("data.point1")}</li>
            <li>{t("data.point2")}</li>
            <li>{t("data.point3")}</li>
          </ul>
          <p className="mt-3 text-sm text-ink-muted">{t("data.tip")}</p>

          <div className="mt-5 space-y-3">
            <div>
              <label htmlFor="delete-password" className="mb-1 block text-sm font-medium text-ink">{t("data.password")}</label>
              <input id="delete-password" type="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="delete-confirm" className="mb-1 block text-sm font-medium text-ink">{t("data.typeDelete")}</label>
              <input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off" spellCheck={false} className={inputClass} />
            </div>
          </div>

          {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} disabled={deleting}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60">
              {t("data.keep")}
            </button>
            <button type="submit" disabled={deleting || !password || confirm !== "DELETE"}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              {deleting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              {t("data.deleteForever")}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

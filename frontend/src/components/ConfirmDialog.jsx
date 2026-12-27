import { useEffect, useId, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";

// A reusable "Are you sure?" popup.
// open: show or hide    danger: red confirm button    busy: waiting for the server
export default function ConfirmDialog({
  open, title, message, confirmLabel = "",
  danger = false, busy = false, onConfirm, onCancel,
}) {
  const ref = useRef(null); // handle on the <dialog> element
  const titleId = useId(); // the dialog is announced by its title
  const { t } = useLanguage();

  // The browser needs showModal() / close() calls, so we sync them with the "open" prop
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal(); // modal = dims the page and traps focus
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc key: stop the browser closing it by itself, let our state decide
      onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}
      // Click on the dark backdrop closes it (the click target is the dialog itself)
      onClick={(e) => { if (e.target === ref.current && !busy) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-raised p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="p-5">
        <h2 id={titleId} className="font-sans text-lg font-semibold">{title}</h2>
        {/* A div, so a message may hold a small form (e.g. the reasons of a report). */}
        <div className="mt-2 text-sm leading-6 text-ink-muted">{message}</div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-60 ${
              danger ? "bg-red-600 hover:bg-red-700" : "bg-brand hover:bg-brand-hover"
            }`}
          >
            {busy ? t("common.wait") : confirmLabel || t("common.confirm")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
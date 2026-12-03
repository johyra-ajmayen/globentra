import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage } from "../../context/LanguageContext";

// On/off switch for notification EMAILS. In-app notifications (the bell) are always on,
// and security emails (password reset, verification) are always sent.
export default function NotificationSettings() {
  const [enabled, setEnabled] = useState(null); // null = still loading
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  useEffect(() => {
    api("/notifications/preferences").then((d) => setEnabled(d.emailNotifications)).catch(() => setEnabled(true));
  }, []);

  async function toggle() {
    const next = !enabled;
    setSaving(true);
    setMessage({ tone: "", text: "" });
    try {
      const d = await api("/notifications/preferences", { method: "PATCH", body: { emailNotifications: next } });
      setEnabled(d.emailNotifications);
      setMessage({ tone: "ok", text: d.emailNotifications ? t("emailPref.on") : t("emailPref.off") });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
    setSaving(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="email-notifications-label" className="text-sm font-medium text-ink">{t("emailPref.label")}</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-muted">
            {t("emailPref.text")}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(enabled)}
          aria-labelledby="email-notifications-label"
          onClick={toggle}
          disabled={enabled === null || saving}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${enabled ? "bg-brand" : "bg-line"}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${enabled ? "translate-x-5" : "translate-x-0.5"}`} />
        </button>
      </div>
      {message.text && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`mt-2 text-xs ${message.tone === "error" ? "text-danger-text" : "text-ink-muted"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

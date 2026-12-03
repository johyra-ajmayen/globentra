import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import FormField from "../FormField";
import { inputClass } from "../../lib/formStyles";
import { useLanguage } from "../../context/LanguageContext";

export default function ProfileForm() {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState(user.fullName);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Nothing to save if the name was not changed
  const unchanged = fullName.trim() === user.fullName;

  // Typing clears any old error or success message
  const handleChange = (e) => {
    setFullName(e.target.value);
    setError("");
    setSaved(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) return setError(t("profile.nameShort"));

    setSaving(true);
    setError("");
    try {
      const data = await api("/auth/profile", { method: "PATCH", body: { fullName } });
      updateUser(data.user);        // updates the navbar and everything that shows the name
      setFullName(data.user.fullName);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormField id="fullName" label={t("auth.fullName")} error={error}>
        <input
          id="fullName"
          value={fullName}
          onChange={handleChange}
          autoComplete="name"
          maxLength={80}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "fullName-error" : undefined}
          className={inputClass(error)}
        />
      </FormField>

      <FormField id="email" label={t("auth.email")} hint={t("profile.emailHint")}>
        <input id="email" value={user.email} disabled readOnly className={inputClass(false)} />
      </FormField>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || unchanged}
          className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? t("profile.saving") : t("profile.save")}
        </button>
        {saved && <p role="status" className="text-sm text-brand-text">{t("profile.saved")}</p>}
      </div>
    </form>
  );
}
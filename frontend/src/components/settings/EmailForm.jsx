import { useState } from "react";
import { MailCheck } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import FormField from "../FormField";
import { inputClass } from "../../lib/formStyles";
import { useLanguage } from "../../context/LanguageContext";

const emptyForm = { newEmail: "", emailPassword: "" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Friendly checks before we contact the server (the backend checks again)
function validate(form, currentEmail, t) {
  const errors = {};
  const email = form.newEmail.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) errors.newEmail = t("emailChange.err.email");
  else if (email === currentEmail) errors.newEmail = t("emailChange.err.same");
  if (!form.emailPassword) errors.emailPassword = t("emailChange.err.password");
  return errors;
}

// Changing the email: we send a link to the NEW address. The account only switches once that link
// is opened (pages/ConfirmEmailChangePage.jsx), so a typo can never lock anyone out.
export default function EmailForm() {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setServerError("");
    setNotice("");
  };

  const bind = (name, type, autoComplete) => ({
    id: name,
    name,
    type,
    value: form[name],
    onChange: handleChange,
    autoComplete,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    className: inputClass(errors[name]),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    setNotice("");
    const found = validate(form, user.email, t);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    setSaving(true);
    try {
      const data = await api("/auth/email-change", {
        method: "POST",
        body: { newEmail: form.newEmail.trim(), currentPassword: form.emailPassword },
      });
      updateUser(data.user);
      setForm(emptyForm); // the "Waiting for confirmation" box below now says where the link went
    } catch (err) {
      setServerError(err.message);
    }
    setSaving(false);
  };

  const cancel = async () => {
    setServerError("");
    try {
      const data = await api("/auth/email-change", { method: "DELETE" });
      updateUser(data.user);
      setNotice(t("emailChange.cancelled"));
    } catch (err) {
      setServerError(err.message);
    }
  };

  if (!user) return null; // only shown to signed-in people (the settings page waits for them)

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        {t("emailChange.current")}: <strong className="break-all text-ink">{user.email}</strong>
      </p>

      {/* Always in the page, so screen readers announce the box when it appears after sending */}
      <div aria-live="polite">
        {user.pendingEmail && (
          <div className="rounded-lg border border-line bg-brand-soft px-3 py-2 text-sm text-brand-text">
            <p className="flex gap-2">
              <MailCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{t("emailChange.pending", { email: user.pendingEmail })}</span>
            </p>
            <button type="button" onClick={cancel} className="mt-2 text-sm font-semibold underline underline-offset-2 hover:no-underline">
              {t("emailChange.cancel")}
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="newEmail" label={t("emailChange.new")} error={errors.newEmail}>
          <input {...bind("newEmail", "email", "email")} />
        </FormField>
        <FormField id="emailPassword" label={t("emailChange.password")} error={errors.emailPassword} hint={t("emailChange.passwordHint")}>
          <input {...bind("emailPassword", "password", "current-password")} />
        </FormField>

        {serverError && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{serverError}</p>}
        {notice && <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}

        <button type="submit" disabled={saving}
          className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
          {saving ? t("emailChange.sending") : t("emailChange.submit")}
        </button>
      </form>
    </div>
  );
}

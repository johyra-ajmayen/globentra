import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import FormField from "../FormField";
import { inputClass } from "../../lib/formStyles";

const emptyForm = { currentPassword: "", newPassword: "", confirmPassword: "" };

// Friendly checks before we contact the server (the backend checks again)
function validate(form) {
  const errors = {};
  if (!form.currentPassword) errors.currentPassword = "Enter your current password";
  if (form.newPassword.length < 8) errors.newPassword = "New password must be at least 8 characters";
  else if (form.newPassword === form.currentPassword) errors.newPassword = "New password must be different from the current one";
  if (form.confirmPassword !== form.newPassword) errors.confirmPassword = "The two passwords do not match";
  return errors;
}

export default function PasswordForm() {
  const { replaceToken } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setServerError("");
    setSuccess(false);
  };

  // Everything one password input needs
  const bind = (name, autoComplete) => ({
    id: name,
    name,
    type: showPasswords ? "text" : "password",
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
    setSuccess(false);

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(Object.keys(found)[0])?.focus(); // jump to the first problem
      return;
    }

    setSaving(true);
    try {
      const data = await api("/auth/password", {
        method: "PATCH",
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      });
      replaceToken(data.token); // keep THIS device logged in with the fresh token
      setForm(emptyForm);
      setSuccess(true);
    } catch (err) {
      setServerError(err.message);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormField id="currentPassword" label="Current password" error={errors.currentPassword}>
        <input {...bind("currentPassword", "current-password")} />
      </FormField>

      <FormField id="newPassword" label="New password" error={errors.newPassword} hint="At least 8 characters.">
        <input {...bind("newPassword", "new-password")} />
      </FormField>

      <FormField id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
        <input {...bind("confirmPassword", "new-password")} />
      </FormField>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
        <input type="checkbox" checked={showPasswords} onChange={(e) => setShowPasswords(e.target.checked)} className="accent-brand" />
        Show passwords
      </label>

      {serverError && (
        <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{serverError}</p>
      )}
      {success && (
        <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
          Password changed. You have been signed out of your other devices.
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
      >
        {saving ? "Updating..." : "Update password"}
      </button>
    </form>
  );
}
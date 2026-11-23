import { useState } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import FormField from "../FormField";
import { inputClass } from "../../lib/formStyles";

export default function ProfileForm() {
  const { user, updateUser } = useAuth();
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
    if (fullName.trim().length < 2) return setError("Full name must be at least 2 characters");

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
      <FormField id="fullName" label="Full name" error={error}>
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

      <FormField id="email" label="Email" hint="Your email is your login, so it cannot be changed here yet.">
        <input id="email" value={user.email} disabled readOnly className={inputClass(false)} />
      </FormField>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || unchanged}
          className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
        {saved && <p role="status" className="text-sm text-brand-text">Saved.</p>}
      </div>
    </form>
  );
}
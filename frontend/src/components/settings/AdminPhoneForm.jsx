import { useState } from "react";
import { Smartphone } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import FormField from "../FormField";
import { inputClass } from "../../lib/formStyles";
import { useLanguage } from "../../context/LanguageContext";

// Bangladesh mobile: 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX (the server checks again).
const BD_MOBILE = /^(?:\+?880|0)?1[3-9]\d{8}$/;
const emptyForm = { phone: "", phonePassword: "", authCode: "", smsCode: "" };

// Admins: a verified phone number. An admin email change then also needs a 6-digit code sent to it
// by SMS (EmailForm.jsx), so a stolen password alone cannot move the admin account to another email.
// Step 1: number + password (+ authenticator code when replacing a verified number) -> a code is texted.
// Step 2: the code -> the number is saved.
export default function AdminPhoneForm() {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState("number"); // "number" | "code"
  const [serverError, setServerError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const replacing = Boolean(user?.phone);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setServerError("");
  };
  const bind = (name, type, autoComplete, extra = {}) => ({
    id: name, name, type, value: form[name], onChange: handleChange, autoComplete,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    className: inputClass(errors[name]),
    ...extra,
  });
  const showErrors = (found) => {
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) document.getElementById(firstKey)?.focus();
    return Boolean(firstKey);
  };

  async function sendCode(e) {
    e.preventDefault();
    setNotice("");
    const found = {};
    if (!BD_MOBILE.test(form.phone.replace(/[\s()-]/g, ""))) found.phone = t("phone.err.number");
    if (!form.phonePassword) found.phonePassword = t("phone.err.password");
    if (replacing && !/^\S{6,20}$/.test(form.authCode.trim())) found.authCode = t("phone.err.authCode");
    if (showErrors(found)) return;
    setBusy(true);
    try {
      const data = await api("/auth/phone", {
        method: "POST",
        body: { phone: form.phone.trim(), currentPassword: form.phonePassword, ...(replacing && { authCode: form.authCode.trim() }) },
      });
      setNotice(data.message);
      setStep("code");
      setTimeout(() => document.getElementById("smsCode")?.focus(), 0);
    } catch (err) {
      setServerError(err.message);
    }
    setBusy(false);
  }

  async function verify(e) {
    e.preventDefault();
    setNotice("");
    if (showErrors(/^\d{6}$/.test(form.smsCode.trim()) ? {} : { smsCode: t("phone.err.code") })) return;
    setBusy(true);
    try {
      const data = await api("/auth/phone/verify", { method: "POST", body: { code: form.smsCode.trim() } });
      updateUser(data.user);
      setForm(emptyForm);
      setStep("number");
      setNotice(t("phone.verified"));
    } catch (err) {
      setServerError(err.message);
    }
    setBusy(false);
  }

  if (!user) return null;

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <Smartphone size={16} aria-hidden="true" className="shrink-0 text-brand-text" />
        {user.phone ? <span>{t("phone.current")}: <strong className="text-ink">{user.phone}</strong></span> : t("phone.none")}
      </p>

      {step === "number" ? (
        <form onSubmit={sendCode} noValidate className="space-y-4">
          <FormField id="phone" label={replacing ? t("phone.newNumber") : t("phone.number")} error={errors.phone} hint={t("phone.numberHint")}>
            <input {...bind("phone", "tel", "tel", { inputMode: "tel", placeholder: "01712 345678" })} />
          </FormField>
          <FormField id="phonePassword" label={t("phone.password")} error={errors.phonePassword}>
            <input {...bind("phonePassword", "password", "current-password")} />
          </FormField>
          {replacing && (
            <FormField id="authCode" label={t("phone.authCode")} error={errors.authCode} hint={t("phone.authCodeHint")}>
              <input {...bind("authCode", "text", "one-time-code", { inputMode: "numeric" })} />
            </FormField>
          )}
          <Messages serverError={serverError} notice={notice} />
          <button type="submit" disabled={busy}
            className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
            {busy ? t("phone.sending") : t("phone.send")}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} noValidate className="space-y-4">
          <FormField id="smsCode" label={t("phone.code")} error={errors.smsCode}>
            <input {...bind("smsCode", "text", "one-time-code", { inputMode: "numeric", maxLength: 6 })} />
          </FormField>
          <Messages serverError={serverError} notice={notice} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy}
              className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
              {t("phone.verify")}
            </button>
            <button type="button" onClick={() => { setStep("number"); setNotice(""); setServerError(""); }}
              className="text-sm font-semibold text-brand-text underline underline-offset-2 hover:no-underline">
              {t("phone.back")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Messages({ serverError, notice }) {
  return (
    <>
      {serverError && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{serverError}</p>}
      {notice && <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}
    </>
  );
}

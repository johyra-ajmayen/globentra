import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { CheckCircle2, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";

// Two-step sign-in settings (feature 2, optional for admins and staff): turn it on with an authenticator app, see the
// recovery codes once, create new ones, or turn it off (password + code).

const inputCls = "w-full rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/40";
const btn = "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60";

function QrCode({ text, label }) {
  // Drawn in the browser from the setup link (nothing is sent anywhere); a GIF data address.
  const src = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createDataURL(5, 2);
  }, [text]);
  return <img src={src} alt={label} className="h-44 w-44 rounded-lg border border-line bg-white p-1" />;
}

function RecoveryCodes({ codes, onDone }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* the codes are on screen anyway */ }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([`GLOBENTRA recovery codes (each works once)\n\n${text}\n`], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "globentra-recovery-codes.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="rounded-xl border border-warm bg-warm/30 p-4">
      <p className="text-sm font-semibold text-ink">{t("tfs.codesTitle")}</p>
      <p className="mt-1 text-xs leading-5 text-ink">{t("tfs.codesText")}</p>
      <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-sm text-ink" aria-label={t("tfs.codesTitle")}>
        {codes.map((c) => <li key={c} className="rounded bg-surface px-2 py-1 text-center">{c}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={`${btn} border border-line bg-surface text-ink hover:bg-brand-soft`}>
          {copied ? <CheckCircle2 size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? t("tfs.copied") : t("tfs.copy")}
        </button>
        <button type="button" onClick={download} className={`${btn} border border-line bg-surface text-ink hover:bg-brand-soft`}>
          <Download size={14} aria-hidden="true" /> {t("tfs.download")}
        </button>
        <button type="button" onClick={onDone} className={`${btn} bg-brand text-white hover:bg-brand-hover`}>{t("tfs.saved")}</button>
      </div>
    </div>
  );
}

export default function TwoFactorSettings() {
  const { user, updateUser, replaceToken } = useAuth();
  const { t } = useLanguage();
  const [setup, setSetup] = useState(null);      // { secret, otpauthUrl } while turning on
  const [codes, setCodes] = useState(null);      // recovery codes to show once
  const [panel, setPanel] = useState("");        // "off" | "renew" while one of those forms is open
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  const run = async (fn) => {
    setBusy(true);
    setMessage({ tone: "", text: "" });
    try { await fn(); } catch (err) { setMessage({ tone: "error", text: err.message }); }
    setBusy(false);
  };
  const reset = () => { setCode(""); setPassword(""); setPanel(""); };

  const start = () => run(async () => setSetup(await api("/auth/2fa/setup", { method: "POST" })));
  const enable = (e) => { e.preventDefault(); run(async () => {
    const d = await api("/auth/2fa/enable", { method: "POST", body: { code: code.trim() } });
    replaceToken(d.token); // other devices were signed out; this one stays signed in
    updateUser(d.user);
    setSetup(null); setCodes(d.recoveryCodes); reset();
    setMessage({ tone: "ok", text: t("tfs.onNow") });
  }); };
  const disable = (e) => { e.preventDefault(); run(async () => {
    const d = await api("/auth/2fa/disable", { method: "POST", body: { password, code: code.trim() } });
    updateUser(d.user); reset();
    setMessage({ tone: "ok", text: t("tfs.offNow") });
  }); };
  const renew = (e) => { e.preventDefault(); run(async () => {
    const d = await api("/auth/2fa/recovery-codes", { method: "POST", body: { code: code.trim() } });
    setCodes(d.recoveryCodes); reset();
  }); };

  const codeInput = (
    <div>
      <label htmlFor="tfs-code" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("tfs.codeLabel")}</label>
      <input id="tfs-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={11} className={`${inputCls} max-w-48 font-mono tracking-widest`} />
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-ink">
        <ShieldCheck size={18} className={user.twoFactorEnabled ? "text-brand-text" : "text-ink-muted"} aria-hidden="true" />
        <strong>{user.twoFactorEnabled ? t("tfs.on") : t("tfs.off")}</strong>
      </p>

      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

      {!user.twoFactorEnabled && !setup && (
        <button type="button" onClick={start} disabled={busy} className={`${btn} bg-brand text-white hover:bg-brand-hover`}>
          {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {t("tfs.turnOn")}
        </button>
      )}

      {setup && (
        <form onSubmit={enable} className="space-y-4 rounded-xl border border-line bg-page p-4">
          <p className="text-sm text-ink">{t("tfs.step1")}</p>
          <div className="flex flex-wrap items-center gap-4">
            <QrCode text={setup.otpauthUrl} label={t("tfs.qrAlt")} />
            <div className="min-w-0 text-sm">
              <p className="text-ink-muted">{t("tfs.cantScan")}</p>
              <p className="mt-1 break-all font-mono text-base tracking-wider text-ink">{setup.secret.match(/.{1,4}/g).join(" ")}</p>
            </div>
          </div>
          <p className="text-sm text-ink">{t("tfs.step2")}</p>
          {codeInput}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || code.trim().length < 6} className={`${btn} bg-brand text-white hover:bg-brand-hover`}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {t("tfs.confirm")}
            </button>
            <button type="button" onClick={() => { setSetup(null); reset(); }} className={`${btn} text-ink-muted hover:bg-line`}>{t("tfs.cancel")}</button>
          </div>
        </form>
      )}

      {user.twoFactorEnabled && !panel && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPanel("renew")} className={`${btn} border border-line text-ink hover:bg-brand-soft`}>{t("tfs.newCodes")}</button>
          <button type="button" onClick={() => setPanel("off")} className={`${btn} border border-line text-danger-text hover:bg-danger-bg`}>{t("tfs.turnOff")}</button>
        </div>
      )}

      {panel === "renew" && (
        <form onSubmit={renew} className="space-y-3 rounded-xl border border-line bg-page p-4">
          <p className="text-sm text-ink">{t("tfs.renewText")}</p>
          {codeInput}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || code.trim().length < 6} className={`${btn} bg-brand text-white hover:bg-brand-hover`}>{t("tfs.newCodes")}</button>
            <button type="button" onClick={reset} className={`${btn} text-ink-muted hover:bg-line`}>{t("tfs.cancel")}</button>
          </div>
        </form>
      )}

      {panel === "off" && (
        <form onSubmit={disable} className="space-y-3 rounded-xl border border-line bg-page p-4">
          <p className="text-sm text-ink">{t("tfs.offText")}</p>
          <div>
            <label htmlFor="tfs-password" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("tfs.password")}</label>
            <input id="tfs-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} max-w-xs`} />
          </div>
          {codeInput}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !password || code.trim().length < 6} className={`${btn} bg-danger-text text-white hover:opacity-90`}>{t("tfs.turnOff")}</button>
            <button type="button" onClick={reset} className={`${btn} text-ink-muted hover:bg-line`}>{t("tfs.cancel")}</button>
          </div>
        </form>
      )}

      {message.text && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm ${message.tone === "error" ? "text-danger-text" : "text-brand-text"}`}>{message.text}</p>
      )}
    </div>
  );
}

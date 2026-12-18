import { useState } from "react";
import TwoFactorSignIn from "../components/TwoFactorSignIn";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { LogoMark } from "../components/Logo";
import LanguageToggle from "../components/LanguageToggle";
import { isTeam, teamHome } from "../lib/roles";
import { useLanguage } from "../context/LanguageContext";

// One shared style for all input boxes, using our colour roles (works in light and dark)
const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// initialMode decides which tab is open first: "login" or "register"
export default function AuthPage({ initialMode = "login" }) {
  const { login, register, googleSignIn, sessionExpired } = useAuth(); // functions and state from our AuthContext
  const { t } = useLanguage();
  const navigate = useNavigate();        // lets us move to another page by code
    const location = useLocation();
  const from = location.state?.from; // the page we came from, if any
  // useState stores data that can change; React redraws the page when it changes
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");              // message shown above the button
  const [signInFailed, setSignInFailed] = useState(false); // offers "reset your password" under the error
  const [submitting, setSubmitting] = useState(false); // true while waiting for the server
  const [challenge, setChallenge] = useState(""); // two-step sign-in: password OK, code needed

  const isRegister = mode === "register";

  // Runs on every keystroke: copies what the user typed into our form state.
  // e.target.name is the input's name ("email"), e.target.value is what was typed.
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Switching tabs also clears any old error
  const switchMode = (newMode) => {
    setMode(newMode);
    setError("");
  };

  // Admins go to the admin area. Everyone else returns to where they came from,
  // or to their own dashboard.
  const finish = (user) => navigate(isTeam(user) ? teamHome(user) : from ? `${from.pathname}${from.search}` : "/dashboard");

  // Runs when the user clicks the submit button
  const handleSubmit = async (e) => {
    e.preventDefault(); // stops the browser from reloading the page
    setError("");
    setSignInFailed(false);

    // Quick friendly checks (the backend checks again, this is only for convenience)
    if (isRegister && form.fullName.trim().length < 2) return setError(t("auth.err.name"));
    if (!form.email.includes("@")) return setError(t("auth.err.email"));
    if (isRegister && form.password.length < 8) return setError(t("auth.err.short"));
    if (isRegister && form.password.length > 72) return setError(t("auth.err.long"));
    if (isRegister && form.fullName.trim().length > 80) return setError(t("auth.err.nameLong"));

    setSubmitting(true);
    try {
      // Call the backend through AuthContext
      const user = isRegister
        ? await register(form.fullName, form.email, form.password)
        : await login(form.email, form.password);
      if (user.twoFactorRequired) return setChallenge(user.challenge); // ask for the code next
      // A new account first gets the short, skippable profile step (pages/WelcomePage.jsx).
      if (isRegister && user.role !== "admin") return navigate("/welcome", { state: { from } });
      finish(user);
    } catch (err) {
      setError(err.message); // e.g. "Invalid email or password"
      if (!isRegister) setSignInFailed(true);
    } finally {
      setSubmitting(false); // runs whether it worked or failed
    }
  };

  // Google picked an account: the server checks Google's token, then it works like a password sign-in.
  const handleGoogle = async (credential) => {
    setError("");
    setSubmitting(true);
    try {
      const result = await googleSignIn(credential);
      if (result.twoFactorRequired) return setChallenge(result.challenge);
      if (result.created && result.user.role !== "admin") return navigate("/welcome", { state: { from } });
      finish(result.user);
    } catch (err) {
      setError(err.message || t("auth.googleError"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // <main>: the sign-in page has no navbar, so the form itself is the page's main landmark
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-page px-4 py-6">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lg md:grid-cols-5">

        {/* LEFT PANEL: only visible on medium screens and larger */}
        <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-brand p-6 text-white md:col-span-2 md:flex">
          {/* A real university library, softly behind a strong brand-colour layer (white text stays readable) */}
          <img src="/images/places/ireland.webp" alt="" width={1200} height={675} decoding="async"
            className="absolute inset-0 -z-20 h-full w-full object-cover"
            onError={(e) => { e.currentTarget.style.display = "none"; }} />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-brand/90" />
          <div>
            <Link to="/" className="inline-flex items-center gap-2 font-display text-xl font-semibold tracking-wide">
              {/* white backing so the purple logo stays visible on the purple panel */}
              <span className="rounded-xl bg-white p-1"><LogoMark className="h-7 w-7" /></span>
              GLOBENTRA
            </Link>
            <p className="mt-1 text-sm text-warm">{t("auth.tagline")}</p>
          </div>

          <ul className="space-y-3 text-sm">
            <li className="flex gap-2"><span className="text-warm">✓</span> {t("auth.b1")}</li>
            <li className="flex gap-2"><span className="text-warm">✓</span> {t("auth.b2")}</li>
            <li className="flex gap-2"><span className="text-warm">✓</span> {t("auth.b3")}</li>
          </ul>
        </div>

        {/* RIGHT PANEL: the form */}
        <div className="p-6 sm:p-8 md:col-span-3">

          {/* Tabs: Sign In / Create Account */}
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-page p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => switchMode("login")}
              aria-pressed={!isRegister}
              className={`rounded-md py-2 transition ${!isRegister ? "bg-surface text-brand-text shadow-sm" : "text-ink-muted"}`}
            >
              {t("auth.signIn")}
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              aria-pressed={isRegister}
              className={`rounded-md py-2 transition ${isRegister ? "bg-surface text-brand-text shadow-sm" : "text-ink-muted"}`}
            >
              {t("auth.createAccount")}
            </button>
          </div>

          {challenge ? (
            <TwoFactorSignIn challenge={challenge} onDone={(user) => finish(user)} onCancel={() => { setChallenge(""); setForm((f) => ({ ...f, password: "" })); }} />
          ) : (<>
          <h1 className="text-2xl font-semibold text-ink">
            {isRegister ? t("auth.startJourney") : t("auth.welcomeBack")}
          </h1>
          <p className="mb-4 text-sm text-ink-muted">
            {isRegister ? t("auth.registerText") : t("auth.signInText")}
          </p>

          <form onSubmit={handleSubmit} className="space-y-3">

            {/* Full name only appears on the Create Account tab.
                htmlFor + id link the label to its input, so clicking the label focuses the box. */}
            {isRegister && (
              <div>
                <label htmlFor="fullName" className="mb-1 block text-sm font-medium text-ink">
                  {t("auth.fullName")}
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder={t("auth.fullNamePlaceholder")}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-medium text-ink">
                {t("auth.email")}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-ink">
                  {t("auth.password")}
                </label>
                {!isRegister && (
                  // The typed email goes along, so it does not have to be typed again.
                  <Link to="/forgot-password" state={{ email: form.email }} className="-my-1 py-1 text-sm font-medium text-brand-text hover:underline">
                    {t("auth.forgot")}
                  </Link>
                )}
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={form.password}
                  onChange={handleChange}
                  placeholder={isRegister ? t("auth.newPasswordPlaceholder") : t("auth.passwordPlaceholder")}
                  className={`${inputClass} pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-brand-text"
                >
                  {showPassword ? t("auth.hide") : t("auth.show")}
                </button>
              </div>
            </div>

            {/* Error message: only drawn when there is one.
                role="alert" makes screen readers announce it immediately. */}
            {location.state?.accountDeleted && !error && (
              <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
                {t("auth.deleted")}
              </p>
            )}
            {sessionExpired && !error && !location.state?.accountDeleted && (
              <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
                {t("auth.expired")}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
                {error}
              </p>
            )}
            {error && signInFailed && !isRegister && (
              <p className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-muted">
                {t("auth.forgotHelp")}{" "}
                <Link to="/forgot-password" state={{ email: form.email }} className="font-semibold text-brand-text hover:underline">
                  {t("auth.forgotReset")}
                </Link>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-brand py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
            >
              {submitting ? t("auth.wait") : isRegister ? t("auth.createAccount") : t("auth.signIn")}
            </button>
            {isRegister && (
              <p className="text-center text-xs leading-5 text-ink-muted">
                {t("legal.agreeAccount")}{" "}
                <Link to="/terms" className="font-medium text-brand-text hover:underline">{t("footer.terms")}</Link>{" "}
                {t("legal.and")}{" "}
                <Link to="/privacy" className="font-medium text-brand-text hover:underline">{t("footer.privacy")}</Link>.
              </p>
            )}
          </form>
          <GoogleSignInButton onCredential={handleGoogle} mode={isRegister ? "signup" : "signin"} />
          </>)}

          <Link to="/" className="mt-4 block text-center text-sm text-ink-muted hover:text-brand-text">
            {t("auth.backHome")}
          </Link>
          {/* This page has no top bar, so the language switch is here */}
          <div className="mt-3 flex justify-center"><LanguageToggle /></div>
        </div>
      </div>
    </main>
  );
}
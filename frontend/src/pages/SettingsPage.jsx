import { Sun, Moon, Languages } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGES } from "../i18n/translate";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Badge from "../components/Badge";
import ProfileForm from "../components/settings/ProfileForm";
import PasswordForm from "../components/settings/PasswordForm";
import VerifyEmailBanner from "../components/VerifyEmailBanner";
import NotificationSettings from "../components/settings/NotificationSettings";
import AccountData from "../components/settings/AccountData";

// One settings block: a short explanation on the left, the form in a card on the right
function Section({ title, description, children }) {
  return (
    <section className="grid gap-3 py-6 md:grid-cols-3 md:gap-8">
      <div>
        <h2 className="font-sans text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-5 md:col-span-2">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t, lang, setLang } = useLanguage();

  // The theme context only has a toggle, so we switch only if the choice differs from the current theme
  const choose = (wanted) => {
    if (theme !== wanted) toggleTheme();
  };

  const themeChoices = [
    { value: "light", label: t("settings.light"), icon: Sun },
    { value: "dark", label: t("settings.dark"), icon: Moon },
  ];

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold text-ink">{t("settings.title")}</h1>
        <Badge tone={user.role === "admin" ? "brand" : "muted"}>
          {user.role === "admin" ? t("settings.admin") : t("settings.applicant")}
        </Badge>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{t("settings.intro")}</p>

      <VerifyEmailBanner className="mt-5" />

      <div className="mt-4 divide-y divide-line">
        <Section title={t("settings.profile")} description={t("settings.profileText")}>
          <ProfileForm />
          <p className="mt-3 text-xs text-ink-muted">
            {t("settings.emailLine", { email: user.email, state: user.emailVerified ? t("settings.verified") : t("settings.notVerified") })}
          </p>
        </Section>

        <Section title={t("settings.password")} description={t("settings.passwordText")}>
          <PasswordForm />
        </Section>

        <Section title={t("settings.notifications")} description={t("settings.notificationsText")}>
          <NotificationSettings />
        </Section>

        <Section title={t("settings.data")} description={t("settings.dataText")}>
          <AccountData />
        </Section>

        <Section title={t("settings.language")} description={t("settings.languageText")}>
          <div role="group" aria-label={t("settings.language")} className="grid grid-cols-2 gap-3">
            {Object.entries(LANGUAGES).map(([code, { label }]) => (
              <button
                key={code}
                lang={code}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-medium transition ${
                  lang === code ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink hover:border-brand-text"
                }`}
              >
                <Languages size={18} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("settings.appearance")} description={t("settings.appearanceText")}>
          <div role="group" aria-label={t("settings.theme")} className="grid grid-cols-2 gap-3">
            {themeChoices.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => choose(value)}
                aria-pressed={theme === value}
                className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-medium transition ${
                  theme === value
                    ? "border-brand-text bg-brand-soft text-brand-text"
                    : "border-line text-ink hover:border-brand-text"
                }`}
              >
                <Icon size={18} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
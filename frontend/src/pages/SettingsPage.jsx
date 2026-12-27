import { Bell, Compass, Database, GraduationCap, KeyRound, Languages, Mail, Moon, Palette, ShieldCheck, Smartphone, Sun, UserRound } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGES } from "../i18n/translate";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import ProfileForm from "../components/settings/ProfileForm";
import StudyProfileForm from "../components/settings/StudyProfileForm";
import ServiceInterestsForm from "../components/settings/ServiceInterestsForm";
import { wantsStudy } from "../lib/services";
import { isTeam } from "../lib/roles";
import TwoFactorSettings from "../components/settings/TwoFactorSettings";
import PasswordForm from "../components/settings/PasswordForm";
import EmailForm from "../components/settings/EmailForm";
import AdminPhoneForm from "../components/settings/AdminPhoneForm";
import VerifyEmailBanner from "../components/VerifyEmailBanner";
import NotificationSettings from "../components/settings/NotificationSettings";
import AccountData from "../components/settings/AccountData";

// One settings block: an icon, a short explanation on the left, the form in a card on the right
function Section({ title, description, children, id, icon: Icon }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-24 gap-3 py-6 md:grid-cols-3 md:gap-8">
      <div className="flex items-start gap-3 md:block">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text md:mb-3">
          <Icon size={19} />
        </span>
        <div>
          <h2 id={`${id}-title`} className="font-sans text-base font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-ink-muted">{description}</p>
        </div>
      </div>
      <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-sm md:col-span-2">{children}</div>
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

  const isAdmin = user.role === "admin";
  const team = isTeam(user); // admins and staff can turn on two-step sign-in
  // The sections, in order; the quick links at the top jump to them.
  const sections = [
    { id: "profile", icon: UserRound, title: t("settings.profile") },
    { id: "services", icon: Compass, title: t("settings.services") },
    // The study profile only matters to people who want to study abroad (or haven't chosen yet).
    ...(wantsStudy(user) ? [{ id: "study-profile", icon: GraduationCap, title: t("settings.studyProfile") }] : []),
    { id: "change-email", icon: Mail, title: t("settings.email") },
    { id: "password", icon: KeyRound, title: t("settings.password") },
    ...(team ? [{ id: "two-step", icon: ShieldCheck, title: t("tfs.title") }] : []),
    ...(isAdmin ? [{ id: "admin-phone", icon: Smartphone, title: t("phone.title") }] : []),
    { id: "notifications", icon: Bell, title: t("settings.notifications") },
    { id: "your-data", icon: Database, title: t("settings.data") },
    { id: "language", icon: Languages, title: t("settings.language") },
    { id: "appearance", icon: Palette, title: t("settings.appearance") },
  ];
  const icon = (id) => sections.find((s) => s.id === id).icon;
  const initial = (user.fullName || user.email || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-[#5B3E96] shadow-md">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold md:text-4xl">{t("settings.title")}</h1>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
                {isAdmin ? t("settings.admin") : user.role === "staff" ? t("settings.staff") : t("settings.applicant")}
              </span>
            </div>
            <p className="mt-1 break-words text-sm font-medium text-white/90">{user.fullName} · {user.email}</p>
            <p className="mt-1 text-sm text-white/85">{t("settings.intro")}</p>
          </div>
        </div>
      </section>

      <nav aria-label={t("settings.jumpTo")} className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {sections.map(({ id, icon: Icon, title }) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:border-brand-text hover:text-brand-text">
                <Icon size={14} aria-hidden="true" className="text-brand-text" /> {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <VerifyEmailBanner className="mt-5" />

      <div className="mt-4 divide-y divide-line">
        <Section id="profile" icon={icon("profile")} title={t("settings.profile")} description={t("settings.profileText")}>
          <ProfileForm />
          <p className="mt-3 text-xs text-ink-muted">
            {t("settings.emailLine", { email: user.email, state: user.emailVerified ? t("settings.verified") : t("settings.notVerified") })}
          </p>
        </Section>

        <Section id="services" icon={icon("services")} title={t("settings.services")} description={t("settings.servicesText")}>
          <ServiceInterestsForm />
        </Section>

        {/* Feature 1: what the student is looking for ("/settings#study-profile" opens it) */}
        {wantsStudy(user) && (
          <Section id="study-profile" icon={icon("study-profile")} title={t("settings.studyProfile")} description={t("settings.studyProfileText")}>
            <StudyProfileForm />
          </Section>
        )}

        {/* "/settings#change-email" opens it */}
        <Section id="change-email" icon={icon("change-email")} title={t("settings.email")} description={t("settings.emailText")}>
          <EmailForm />
        </Section>

        <Section id="password" icon={icon("password")} title={t("settings.password")} description={t("settings.passwordText")}>
          <PasswordForm />
        </Section>

        {/* Feature 2: two-step sign-in for admins and staff ("/settings#two-step") */}
        {team && (
          <Section id="two-step" icon={icon("two-step")} title={t("tfs.title")} description={t("tfs.description")}>
            <TwoFactorSettings />
          </Section>
        )}

        {/* Admins: the phone that receives the SMS code for an email change ("/settings#admin-phone") */}
        {isAdmin && (
          <Section id="admin-phone" icon={icon("admin-phone")} title={t("phone.title")} description={t("phone.text")}>
            <AdminPhoneForm />
          </Section>
        )}

        <Section id="notifications" icon={icon("notifications")} title={t("settings.notifications")} description={t("settings.notificationsText")}>
          <NotificationSettings />
        </Section>

        <Section id="your-data" icon={icon("your-data")} title={t("settings.data")} description={t("settings.dataText")}>
          <AccountData />
        </Section>

        <Section id="language" icon={icon("language")} title={t("settings.language")} description={t("settings.languageText")}>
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

        <Section id="appearance" icon={icon("appearance")} title={t("settings.appearance")} description={t("settings.appearanceText")}>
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

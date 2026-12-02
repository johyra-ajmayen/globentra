import { Sun, Moon } from "lucide-react";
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

  // The theme context only has a toggle, so we switch only if the choice differs from the current theme
  const choose = (wanted) => {
    if (theme !== wanted) toggleTheme();
  };

  const themeChoices = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
  ];

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold text-ink">Profile & settings</h1>
        <Badge tone={user.role === "admin" ? "brand" : "muted"}>
          {user.role === "admin" ? "Administrator" : "Applicant"}
        </Badge>
      </div>
      <p className="mt-1 text-sm text-ink-muted">Manage your account details, password and appearance.</p>

      <VerifyEmailBanner className="mt-5" />

      <div className="mt-4 divide-y divide-line">
        <Section title="Profile" description="Your name appears in the menu and on your documents.">
          <ProfileForm />
          <p className="mt-3 text-xs text-ink-muted">
            Email {user.email} · {user.emailVerified ? "verified" : "not verified yet"}
          </p>
        </Section>

        <Section title="Password" description="Changing your password signs you out of all your other devices.">
          <PasswordForm />
        </Section>

        <Section title="Notifications" description="Choose whether we also email you. Security emails, like password resets, are always sent.">
          <NotificationSettings />
        </Section>

        <Section title="Your data" description="Get a copy of everything GLOBENTRA stores about you, or delete your account.">
          <AccountData />
        </Section>

        <Section title="Appearance" description="Choose how GLOBENTRA looks. Your choice is remembered on this device.">
          <div role="group" aria-label="Theme" className="grid grid-cols-2 gap-3">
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
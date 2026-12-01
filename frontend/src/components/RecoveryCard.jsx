// The centred card used by the account recovery pages (forgot / reset password, verify email).
export default function RecoveryCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="flex justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        {Icon && (
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
            <Icon size={20} aria-hidden="true" />
          </span>
        )}
        <h1 className="mt-4 text-2xl font-semibold text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm leading-6 text-ink-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

import { Navigate, Link } from "react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import TwoFactorSettings from "../components/settings/TwoFactorSettings";
import { isStaff, isTeam, teamHome } from "../lib/roles";

// Phase 0: two-step sign-in is REQUIRED for every admin. An admin without it is sent here from
// any admin page (RequireAuth), and the server refuses the admin API until it is on.
// Admin-only page, so the wording is English (like the rest of the admin area).
export default function AdminTwoStepSetupPage() {
  const { user } = useAuth();
  if (!isTeam(user)) return <Navigate to="/" replace />;
  const staff = isStaff(user);

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
        <ShieldCheck size={24} aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-3xl font-semibold text-ink">Turn on two-step sign-in</h1>
      <p className="mt-3 leading-7 text-ink-muted">
        {staff
          ? "Team accounts can read customers' private requests (medical questions, family plans), so a password alone is not enough."
          : "Admin accounts can see every customer's documents and payments, so a password alone is not enough."}
        {" "}Before you can use the {staff ? "team" : "admin"} area, add GLOBENTRA to an authenticator app on your phone
        (for example Google Authenticator or Microsoft Authenticator). Signing in will then need your password
        and a 6-digit code from the app.
      </p>

      <div className="mt-8 rounded-2xl border border-line bg-surface p-6">
        <TwoFactorSettings />
      </div>

      {user.twoFactorEnabled && (
        <Link
          to={teamHome(user)}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          {staff ? "Continue to the service requests" : "Continue to the admin dashboard"} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

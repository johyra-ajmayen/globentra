import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext";
import BrandLoader from "./BrandLoader";
import { isTeam } from "../lib/roles";

// Wraps pages that need a login. Optional role="admin" also requires that role; role="team" lets
// admins and staff in (staff then only see their service requests: AdminLayout).
// <Outlet /> is the spot where the protected child page is drawn.
export default function RequireAuth({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Still checking the saved login: show the branded loader instead of redirecting too early
  if (loading) return <BrandLoader fullscreen />;

  // Not logged in: go to the login page
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in but the wrong role (e.g. a student opening /admin): go home
  if (role && (role === "team" ? !isTeam(user) : user.role !== role)) {
    return <Navigate to="/" replace />;
  }

  // Admins must turn on two-step sign-in before using the admin area (Phase 0). The server
  // enforces this too; this only sends them to the setup page instead of showing errors.
  if ((role === "admin" || role === "team") && !user.twoFactorEnabled) {
    return <Navigate to="/admin-setup" replace />;
  }

  return <Outlet />;
}
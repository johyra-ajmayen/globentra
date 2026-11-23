import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext";

// Wraps pages that need a login. Optional role="admin" also requires that role.
// <Outlet /> is the spot where the protected child page is drawn.
export default function RequireAuth({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Still checking the saved login: show a placeholder instead of redirecting too early
  if (loading) {
    return <div className="p-10 text-center text-sm text-ink-muted animate-pulse">Loading...</div>;
  }

  // Not logged in: go to the login page
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in but the wrong role (e.g. a student opening /admin): go home
  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
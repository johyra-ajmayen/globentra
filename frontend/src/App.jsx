import { Routes, Route } from "react-router";
import Homepage from "./pages/Homepage";
import AuthPage from "./pages/AuthPage";
import ComingSoon from "./pages/ComingSoon";
import OpportunitiesPage from "./pages/OpportunitiesPage";
import OpportunityDetail from "./pages/OpportunityDetail";
import RequireAuth from "./components/RequireAuth";
import PublicLayout from "./layouts/PublicLayout";
import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminOpportunities from "./pages/admin/AdminOpportunities";
import OpportunityForm from "./pages/admin/OpportunityForm";
import AdminPlaceholder from "./pages/admin/AdminPlaceholder";
import SavedPage from "./pages/SavedPage";
import SettingsPage from "./pages/SettingsPage";
function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Homepage />} />
      <Route path="/login" element={<AuthPage initialMode="login" />} />
      <Route path="/register" element={<AuthPage initialMode="register" />} />

      {/* Public pages that share the navbar + footer frame */}
      <Route element={<PublicLayout />}>
        <Route path="/opportunities" element={<OpportunitiesPage />} />
        <Route path="/opportunities/:id" element={<OpportunityDetail />} />
      </Route>
            {/* Pages for any logged-in user (students and admins) */}
      <Route element={<RequireAuth />}>
        <Route element={<PublicLayout />}>
          <Route path="/saved" element={<SavedPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      {/* Admin area */}
      <Route element={<RequireAuth role="admin" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="opportunities" element={<AdminOpportunities />} />
          <Route path="opportunities/new" element={<OpportunityForm />} />
          <Route path="opportunities/:id/edit" element={<OpportunityForm />} />
          <Route path="*" element={<AdminPlaceholder />} />
        </Route>
      </Route>

      {/* Any address we have not built yet */}
      <Route path="*" element={<ComingSoon />} />
    </Routes>
  );
}

export default App;
import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router";
import RequireAuth from "./components/RequireAuth";
import BrandLoader from "./components/BrandLoader";
import RouteAnnouncer from "./components/RouteAnnouncer";
import AssistantWidget from "./components/assistant/AssistantWidget";
import ScrollManager from "./components/ScrollManager";
import LanguageAccountSync from "./components/LanguageAccountSync";
import PublicLayout from "./layouts/PublicLayout";
import Homepage from "./pages/Homepage"; // loaded straight away: it is the first page most visitors see
const AdminOpportunityDetail = lazy(() => import("./pages/admin/AdminOpportunityDetail"));
// lazy() = "download this page's code only when someone actually opens it".
// Every page is a separate small file, so the first visit loads much less.
const AuthPage = lazy(() => import("./pages/AuthPage"));
const OpportunitiesPage = lazy(() => import("./pages/OpportunitiesPage"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const ServicesPage = lazy(() => import("./pages/ServicesPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const CountryPage = lazy(() => import("./pages/CountryPage"));
const DestinationsPage = lazy(() => import("./pages/DestinationsPage"));
const ReceiptPage = lazy(() => import("./pages/ReceiptPage"));
const RecommendationsPage = lazy(() => import("./pages/RecommendationsPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const OpportunityDetail = lazy(() => import("./pages/OpportunityDetail"));
const SavedPage = lazy(() => import("./pages/SavedPage"));
const SearchAlertsPage = lazy(() => import("./pages/SearchAlertsPage"));
const ConsultationsPage = lazy(() => import("./pages/ConsultationsPage"));
const EnquiriesPage = lazy(() => import("./pages/EnquiriesPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const WelcomePage = lazy(() => import("./pages/WelcomePage"));
const ApplicationsPage = lazy(() => import("./pages/ApplicationsPage"));
const AfterOfferPage = lazy(() => import("./pages/AfterOfferPage"));
const OrdersPage = lazy(() => import("./pages/OrdersPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const AssistantPage = lazy(() => import("./pages/AssistantPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const ConfirmEmailChangePage = lazy(() => import("./pages/ConfirmEmailChangePage"));
const AdminDevInbox = lazy(() => import("./pages/admin/AdminDevInbox"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const AdminActivity = lazy(() => import("./pages/admin/AdminActivity"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const DocumentsPage = lazy(() => import("./pages/DocumentsPage"));
const DocumentStudioPage = lazy(() => import("./pages/DocumentStudioPage"));
const GuidancePage = lazy(() => import("./pages/GuidancePage"));
const CostPlannerPage = lazy(() => import("./pages/CostPlannerPage"));
const InterviewPracticePage = lazy(() => import("./pages/InterviewPracticePage"));
const SupportPage = lazy(() => import("./pages/SupportPage"));
const CommunityPage = lazy(() => import("./pages/CommunityPage"));
const CommunityPostPage = lazy(() => import("./pages/CommunityPostPage"));
const CommunityNewPage = lazy(() => import("./pages/CommunityNewPage"));
const PhotoCreditsPage = lazy(() => import("./pages/PhotoCreditsPage"));
const ComingSoon = lazy(() => import("./pages/ComingSoon"));
const DemoApplyPage = lazy(() => import("./pages/DemoApplyPage"));

const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminCountryGuides = lazy(() => import("./pages/admin/AdminCountryGuides"));
const AdminCountryGuideForm = lazy(() => import("./pages/admin/AdminCountryGuideForm"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminOpportunities = lazy(() => import("./pages/admin/AdminOpportunities"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminHomepage = lazy(() => import("./pages/admin/AdminHomepage"));
const AdminDocuments = lazy(() => import("./pages/admin/AdminDocuments"));
const AdminGuidance = lazy(() => import("./pages/admin/AdminGuidance"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminPricing = lazy(() => import("./pages/admin/AdminPricing"));
const AdminMessages = lazy(() => import("./pages/admin/AdminMessages"));
const AdminConsultations = lazy(() => import("./pages/admin/AdminConsultations"));
const AdminInterviewQuestions = lazy(() => import("./pages/admin/AdminInterviewQuestions"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const AdminAiAssistant = lazy(() => import("./pages/admin/AdminAiAssistant"));
const AdminServiceWaitlist = lazy(() => import("./pages/admin/AdminServiceWaitlist"));
const AdminWorkBoard = lazy(() => import("./pages/admin/AdminWorkBoard"));
const AdminServiceOptions = lazy(() => import("./pages/admin/AdminServiceOptions"));
const AdminCommunity = lazy(() => import("./pages/admin/AdminCommunity"));
const AdminSiteInfo = lazy(() => import("./pages/admin/AdminSiteInfo"));
const OpportunityForm = lazy(() => import("./pages/admin/OpportunityForm"));
const AdminPlaceholder = lazy(() => import("./pages/admin/AdminPlaceholder"));
const AdminTwoStepSetupPage = lazy(() => import("./pages/AdminTwoStepSetupPage"));

function App() {
  return (
    // Suspense shows the fallback (our loader) while a lazy page is still downloading
    <Suspense fallback={<BrandLoader fullscreen />}>
      {/* Page titles, screen-reader page announcements and focus on page change */}
      <RouteAnnouncer />
      <LanguageAccountSync />
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Homepage />} />
        <Route path="/login" element={<AuthPage initialMode="login" />} />
        <Route path="/register" element={<AuthPage initialMode="register" />} />
        {/* The pretend university portal of the fictional demo listings (its own look, no navbar) */}
        <Route path="/apply/:key" element={<DemoApplyPage />} />
        <Route path="/demo-apply/:key" element={<DemoApplyPage />} /> {/* the older address */}

        {/* Public pages that share the navbar + footer frame */}
        <Route element={<PublicLayout />}>
          <Route path="/opportunities" element={<OpportunitiesPage />} />
          <Route path="/opportunities/:id" element={<OpportunityDetail />} />
          <Route path="/document-templates" element={<DocumentsPage />} />
          <Route path="/guidance" element={<GuidancePage />} />
          <Route path="/cost-planner" element={<CostPlannerPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/community/:id" element={<CommunityPostPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/destinations" element={<DestinationsPage />} />
          <Route path="/destinations/:country" element={<CountryPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:kind" element={<ServicesPage />} />
          <Route path="/privacy" element={<LegalPage page="privacy" />} />
          <Route path="/terms" element={<LegalPage page="terms" />} />
          <Route path="/refund-policy" element={<LegalPage page="refund" />} />
          <Route path="/photo-credits" element={<PhotoCreditsPage />} />
          {/* Account recovery: opened from email links, so no login is required */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/confirm-email-change" element={<ConfirmEmailChangePage />} />
        </Route>

        {/* Pages for any logged-in user (students and admins) */}
        <Route element={<RequireAuth />}>
          {/* The payment page opens on its own, without the site's header, like a payment gateway */}
          <Route element={<PublicLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/applications/:id/after-offer" element={<AfterOfferPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/checkout/:orderId" element={<CheckoutPage />} />
            <Route path="/orders/:orderId/receipt" element={<ReceiptPage />} />
            <Route path="/recommendations" element={<RecommendationsPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="/alerts" element={<SearchAlertsPage />} />
            <Route path="/consultations" element={<ConsultationsPage />} />
            <Route path="/enquiries" element={<EnquiriesPage />} />
            <Route path="/enquiries/:reference" element={<EnquiriesPage />} />
            <Route path="/interview-practice" element={<InterviewPracticePage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/support/:id" element={<SupportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/community/new" element={<CommunityNewPage />} />
            {/* Admins without two-step sign-in are sent here from every admin page (Phase 0) */}
            <Route path="/admin-setup" element={<AdminTwoStepSetupPage />} />
            {/* Document Studio — full service hub for logged-in users */}
            <Route path="/document-studio" element={<DocumentStudioPage />} />
          </Route>
        </Route>

        {/* Admin area (staff: only Service requests, see AdminLayout) */}
        <Route element={<RequireAuth role="team" />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="opportunities" element={<AdminOpportunities />} />
            <Route path="opportunities/new" element={<OpportunityForm />} />
            <Route path="opportunities/:id" element={<AdminOpportunityDetail />} />
            <Route path="opportunities/:id/edit" element={<OpportunityForm />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="homepage" element={<AdminHomepage />} />
            <Route path="documents" element={<AdminDocuments />} />
            <Route path="guidance" element={<AdminGuidance />} />
            <Route path="country-guides" element={<AdminCountryGuides />} />
            <Route path="country-guides/:id" element={<AdminCountryGuideForm />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="pricing" element={<AdminPricing />} />
            <Route path="messages" element={<AdminMessages />} />
            <Route path="consultations" element={<AdminConsultations />} />
            <Route path="interview-questions" element={<AdminInterviewQuestions />} />
            <Route path="support" element={<AdminSupport />} />
            <Route path="ai" element={<AdminAiAssistant />} />
            <Route path="service-waitlist" element={<AdminServiceWaitlist />} />
            <Route path="work" element={<AdminWorkBoard />} />
            <Route path="work/:service" element={<AdminWorkBoard />} />
            <Route path="service-options" element={<AdminServiceOptions />} />
            <Route path="community" element={<AdminCommunity />} />
            <Route path="site-info" element={<AdminSiteInfo />} />
            <Route path="dev-inbox" element={<AdminDevInbox />} />
            <Route path="activity" element={<AdminActivity />} />
            <Route path="*" element={<AdminPlaceholder />} />
          </Route>
        </Route>

        {/* Any address we have not built yet */}
        <Route path="*" element={<ComingSoon />} />
      </Routes>
      {/* The floating AI assistant (hides itself in the admin area, on sign-in pages and on /assistant) */}
      <AssistantWidget />
      <ScrollManager />
    </Suspense>
  );
}

export default App;
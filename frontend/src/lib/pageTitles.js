import { matchPath } from "react-router";

export const SITE_NAME = "GLOBENTRA";
export const HOME_TITLE = "GLOBENTRA — Your Gateway to Global Opportunities";

// The browser-tab title of every page (WCAG 2.4.2 "Page Titled"). More specific paths come first.
// Pages that know a better title once their data loads (an opportunity's name) set it themselves
// with usePageTitle().
const TITLES = [
  ["/", null], // the homepage keeps the full brand title
  ["/login", "Sign in"],
  ["/register", "Create your account"],
  ["/forgot-password", "Forgot password"],
  ["/reset-password", "Choose a new password"],
  ["/verify-email", "Verify your email"],
  ["/confirm-email-change", "Confirm your new email"],
  ["/opportunities", "Explore opportunities"],
  ["/opportunities/:id", "Opportunity"],
  ["/document-templates", "Free templates"],
  ["/guidance", "FAQs & guidance"],
  ["/cost-planner", "Cost planner"],
  ["/community", "Community"],
  ["/community/new", "Write a community post"],
  ["/community/:id", "Community post"],
  ["/pricing", "Pricing"],
  ["/about", "About GLOBENTRA"],
  ["/destinations", "Countries"],
  ["/destinations/:country", "Country"],
  ["/contact", "Contact us"],
  ["/services/:kind", "Services"],
  ["/services", "Services"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Service"],
  ["/refund-policy", "Refund Policy"],
  ["/photo-credits", "Photo credits"],
  ["/apply/:key", "Application portal"],
  ["/demo-apply/:key", "Application portal"],
  ["/dashboard", "My dashboard"],
  ["/applications", "My applications"],
  ["/applications/:id/after-offer", "After your offer"],
  ["/saved", "Saved opportunities"],
  ["/alerts", "Search alerts"],
  ["/consultations", "Book a consultation"],
  ["/enquiries/:reference", "Enquiry"],
  ["/enquiries", "My enquiries"],
  ["/interview-practice", "Visa interview practice"],
  ["/support/new", "Open a support ticket"],
  ["/support/:id", "Support ticket"],
  ["/support", "Help and support"],
  ["/document-studio", "Document Studio"],
  ["/orders", "Payments & receipts"],
  ["/checkout/:orderId", "Checkout"],
  ["/orders/:orderId/receipt", "Receipt"],
  ["/recommendations", "Recommended for you"],
  ["/assistant", "AI guide"],
  ["/notifications", "Notifications"],
  ["/settings", "Profile & settings"],
  ["/admin", "Admin dashboard"],
  ["/admin/users", "Admin · Users"],
  ["/admin/activity", "Admin · Activity log"],
  ["/admin/messages", "Admin · Messages"],
  ["/admin/consultations", "Admin · Consultations"],
  ["/admin/interview-questions", "Admin · Interview questions"],
  ["/admin/support", "Admin · Support tickets"],
  ["/admin/ai", "Admin · AI assistant"],
  ["/admin/service-waitlist", "Admin · Service requests"],
  ["/admin/work", "Admin · Work board"],
  ["/admin/work/:service", "Admin · Work board"],
  ["/admin/service-options", "Admin · Service options"],
  ["/admin/community", "Admin · Community"],
  ["/admin/site-info", "Admin · Site & contact info"],
  ["/admin/opportunities", "Admin · Opportunities"],
  ["/admin/opportunities/new", "Admin · New opportunity"],
  ["/admin/opportunities/:id/edit", "Admin · Edit opportunity"],
  ["/admin/opportunities/:id", "Admin · Opportunity"],
  ["/admin/categories", "Admin · Categories"],
  ["/admin/homepage", "Admin · Homepage"],
  ["/admin/documents", "Admin · Documents"],
  ["/admin/guidance", "Admin · FAQs & guidance"],
  ["/admin/orders", "Admin · Payments & refunds"],
  ["/admin/pricing", "Admin · Pricing"],
  ["/admin/dev-inbox", "Admin · Email"],
];

// "Explore opportunities" -> "Explore opportunities · GLOBENTRA"; no name -> the homepage title.
export const fullTitle = (name) => (name ? `${name} · ${SITE_NAME}` : HOME_TITLE);

// The page name for a path, e.g. "/opportunities/abc" -> "Opportunity". Unknown paths -> "Page not found".
export function pageNameFor(pathname) {
  for (const [pattern, name] of TITLES) {
    if (matchPath({ path: pattern, end: true }, pathname)) return name;
  }
  return pathname.startsWith("/admin") ? "Admin" : "Page not found";
}

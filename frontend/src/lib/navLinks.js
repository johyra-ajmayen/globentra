import { Inbox, LayoutDashboard, ListChecks, Bookmark, FileText, CreditCard, Settings, BellRing, Calculator, Target, Video, Mic, LifeBuoy } from "lucide-react";

// Links in the top bar. "key" is the translation key (i18n/en.js, bn.js); "label" is the English text.
// The AI assistant has ONE entry point: the chat head on every page, which also opens the full
// /assistant page (Phase 1, task 9). There is no separate top-bar or menu link for it.
export const publicLinks = [
  // The six services (medical, travel, jobs, academic, relocation and study) come first: GLOBENTRA
  // is for every journey abroad, not only studying.
  { label: "Services", key: "nav.services", to: "/services" },
  { label: "Explore Opportunities", key: "nav.explore", to: "/opportunities" },
  // Free downloads for everyone. Paid help with documents (reviews, corrections, writing) is the
  // Document Studio, in the user menu; the two are named differently on purpose.
  { label: "Free Templates", key: "nav.templates", to: "/document-templates" },
  // What each Document Studio service costs (prices from Admin -> Pricing).
  { label: "Pricing", key: "nav.pricing", to: "/pricing" },
  // Success stories and alumni Q&A, checked by admins (Phase 3, task 15).
  { label: "Community", key: "nav.community", to: "/community" },
];

// The free enquiry form (pages/ServicesPage.jsx, section "ask"): the top bar's main button.
export const ASK_FOR_HELP = "/services#ask";

// Links for a logged-in user (user menu and the phone menu), in labelled groups.
export const userLinkGroups = [
  {
    key: "user.groupPlan", // finding and tracking opportunities
    links: [
      { label: "My Dashboard", key: "user.dashboard", to: "/dashboard", icon: LayoutDashboard },
      // Free requests for help with treatment, travel, jobs, academic careers or relocation, as cases.
      { label: "My enquiries", key: "user.enquiries", to: "/enquiries", icon: Inbox },
      { label: "Recommended for you", key: "user.recommendations", to: "/recommendations", icon: Target },
      { label: "My Applications", key: "user.applications", to: "/applications", icon: ListChecks },
      { label: "Saved Opportunities", key: "user.saved", to: "/saved", icon: Bookmark },
      { label: "Search Alerts", key: "user.alerts", to: "/alerts", icon: BellRing },
      // A free video call with an advisor, in a time the admin opened (Phase 5).
      { label: "Book a consultation", key: "user.consultations", to: "/consultations", icon: Video },
      // How much studying abroad will cost, in taka (Phase 5); also in the footer for visitors.
      { label: "Cost planner", key: "user.costPlanner", to: "/cost-planner", icon: Calculator },
      // Practise the questions visa officers ask, with feedback on each answer (Phase 5).
      { label: "Interview practice", key: "user.interview", to: "/interview-practice", icon: Mic },
    ],
  },
  {
    key: "user.groupDocs", // paid help with documents, and its orders
    links: [
      { label: "Document Studio", key: "user.studio", to: "/document-studio", icon: FileText },
      { label: "Payments & receipts", key: "user.orders", to: "/orders", icon: CreditCard },
    ],
  },
  {
    key: "user.groupAccount",
    links: [
      { label: "Profile & Settings", key: "user.settings", to: "/settings", icon: Settings },
      // Ask the team for help and talk with them on the site (Phase 5).
      { label: "Help & support", key: "user.support", to: "/support", icon: LifeBuoy },
    ],
  },
];

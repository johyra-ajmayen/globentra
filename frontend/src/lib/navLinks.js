import { LayoutDashboard, ListChecks, Bookmark, FileText, CreditCard, Settings, Sparkles, BellRing, Target } from "lucide-react";

// Links in the top bar. "key" is the translation key (i18n/en.js, bn.js); "label" is the English text.
// "to" opens another page. "href" scrolls to a section of the homepage.
export const publicLinks = [
  { label: "Explore Opportunities", key: "nav.explore", to: "/opportunities" },
  { label: "AI Assistant", key: "nav.ai", href: "/#ai-assistant" },
  // Public page with downloadable templates. The full Document Studio (reviews) is in the user menu
  // and linked from the templates page, so the two names never point at different pages.
  { label: "Document Templates", key: "nav.templates", to: "/document-templates" },
  // What each Document Studio service costs (prices from Admin -> Pricing).
  { label: "Pricing", key: "nav.pricing", to: "/pricing" },
];
// Links for a logged-in user (shown in the user menu)
export const userLinks = [
  { label: "My Dashboard", key: "user.dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Recommended for you", key: "user.recommendations", to: "/recommendations", icon: Target },
  { label: "My Applications", key: "user.applications", to: "/applications", icon: ListChecks },
  { label: "Saved Opportunities", key: "user.saved", to: "/saved", icon: Bookmark },
  { label: "Search Alerts", key: "user.alerts", to: "/alerts", icon: BellRing },
  // Document Studio: full hub where users can browse templates, submit requests and track reviews.
  { label: "Document Studio", key: "user.studio", to: "/document-studio", icon: FileText },
  { label: "AI Guide", key: "user.aiGuide", to: "/assistant", icon: Sparkles },
  { label: "Orders & Payments", key: "user.orders", to: "/orders", icon: CreditCard },
  { label: "Profile & Settings", key: "user.settings", to: "/settings", icon: Settings },
];
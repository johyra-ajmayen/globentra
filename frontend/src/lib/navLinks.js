import { LayoutDashboard, ListChecks, Bookmark, FileText, CreditCard, Settings, Sparkles, BellRing } from "lucide-react";

// Links in the top bar.
// "to" opens another page. "href" scrolls to a section of the homepage.
export const publicLinks = [
  { label: "Explore Opportunities", to: "/opportunities" },
  { label: "AI Assistant", href: "/#ai-assistant" },
  // Public page with downloadable templates. The full Document Studio (reviews) is in the user menu
  // and linked from the templates page, so the two names never point at different pages.
  { label: "Document Templates", to: "/document-templates" },
];
// Links for a logged-in user (shown in the user menu)
export const userLinks = [
  { label: "My Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "My Applications", to: "/applications", icon: ListChecks },
  { label: "Saved Opportunities", to: "/saved", icon: Bookmark },
  { label: "Search Alerts", to: "/alerts", icon: BellRing },
  // Document Studio: full hub where users can browse templates, submit requests and track reviews.
  { label: "Document Studio", to: "/document-studio", icon: FileText },
  { label: "AI Guide", to: "/assistant", icon: Sparkles },
  { label: "Orders & Payments", to: "/orders", icon: CreditCard },
  { label: "Profile & Settings", to: "/settings", icon: Settings },
];
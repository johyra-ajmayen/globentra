import { LayoutDashboard, ListChecks, Bookmark, FileText, CreditCard, Settings } from "lucide-react";

// Public links: they scroll to sections of the homepage
export const publicLinks = [
  { label: "Explore Opportunities", href: "/#opportunities" },
  { label: "AI Assistant", href: "/#ai-assistant" },
  { label: "Document Templates", href: "/document-templates" },
  { label: "FAQs & Guidance", href: "/guidance" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
];

// Links for a logged-in applicant (each page is built in a later step)
export const userLinks = [
  { label: "My Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "My Applications", to: "/applications", icon: ListChecks },
  { label: "Saved Opportunities", to: "/saved", icon: Bookmark },
  { label: "My Documents", to: "/documents", icon: FileText },
  { label: "Orders & Payments", to: "/orders", icon: CreditCard },
  { label: "Profile & Settings", to: "/settings", icon: Settings },
];
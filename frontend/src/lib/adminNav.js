import { LayoutDashboard, Users, GraduationCap, FileText, HelpCircle, CreditCard, Tag, LayoutTemplate } from "lucide-react";

export const adminNav = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true }],
  },
  {
    title: "People",
    items: [{ label: "Users", to: "/admin/users", icon: Users }],
  },
  {
    title: "Content",
    items: [
      { label: "Opportunities", to: "/admin/opportunities", icon: GraduationCap },
      { label: "Categories", to: "/admin/categories", icon: Tag },
      { label: "Homepage", to: "/admin/homepage", icon: LayoutTemplate },
      { label: "Document Templates", to: "/admin/documents", icon: FileText },
      { label: "FAQs & Guidance", to: "/admin/guidance", icon: HelpCircle },
    ],
  },
  {
    title: "Business",
    items: [
      { label: "Orders & Payments", to: "/admin/orders", icon: CreditCard },
      { label: "Pricing", to: "/admin/pricing", icon: Tag },
    ],
  },
];
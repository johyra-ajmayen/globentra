import { ClipboardList, LayoutDashboard, Users, GraduationCap, FileText, HelpCircle, Globe2, CreditCard, Tag, LayoutTemplate, Inbox, History, Mail, Building2, MessagesSquare, Video, Mic, LifeBuoy, Bot, Package } from "lucide-react";

export const adminNav = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
      { label: "Work board", to: "/admin/work", icon: ClipboardList },
    ],
  },
  {
    title: "People",
    items: [
      { label: "Users", to: "/admin/users", icon: Users },
      { label: "Activity log", to: "/admin/activity", icon: History },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Opportunities", to: "/admin/opportunities", icon: GraduationCap },
      { label: "Categories", to: "/admin/categories", icon: Tag },
      { label: "Homepage", to: "/admin/homepage", icon: LayoutTemplate },
      { label: "Document Templates", to: "/admin/documents", icon: FileText },
      { label: "FAQs & Guidance", to: "/admin/guidance", icon: HelpCircle },
      { label: "Country guides", to: "/admin/country-guides", icon: Globe2 },
      { label: "Community", to: "/admin/community", icon: MessagesSquare },
      { label: "Interview questions", to: "/admin/interview-questions", icon: Mic },
      { label: "Service options", to: "/admin/service-options", icon: Package },
    ],
  },
  {
    title: "Business",
    items: [
      { label: "Payments & refunds", to: "/admin/orders", icon: CreditCard },
      { label: "Pricing", to: "/admin/pricing", icon: Tag },
    ],
  },
  {
    title: "Contact",
    items: [
      { label: "Support tickets", to: "/admin/support", icon: LifeBuoy },
      { label: "Messages", to: "/admin/messages", icon: Mail },
      { label: "Consultations", to: "/admin/consultations", icon: Video },
      { label: "Service requests", to: "/admin/service-waitlist", icon: Inbox },
      { label: "Site & contact info", to: "/admin/site-info", icon: Building2 },
    ],
  },
  {
    title: "AI",
    // Which AI answers students (Demo, Gemini, Claude, ChatGPT), its keys (yes/no) and a test chat.
    items: [{ label: "AI assistant", to: "/admin/ai", icon: Bot }],
  },
  {
    title: "Email",
    // How emails are sent (Gmail or test mode), a test email, recently sent emails, and the test inbox in test mode.
    items: [{ label: "Email", to: "/admin/dev-inbox", icon: Inbox }],
  },
];
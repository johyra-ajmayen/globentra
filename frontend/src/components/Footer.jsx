import { Link } from "react-router";
import Logo from "./Logo";

// Footer link groups as data, same pattern as the sections above
const groups = [
  {
    title: "Explore",
    links: [
      { label: "Scholarships", to: "/opportunities?type=scholarship" },
      { label: "Universities", to: "/opportunities?type=university" },
      { label: "Study Destinations", to: "/opportunities?type=destination" },
    ],
  },
  {
    title: "Tools",
    links: [
      { label: "AI Assistant", to: "/assistant" },
      { label: "Document Templates", to: "/document-templates" },
      { label: "FAQs & Guidance", to: "/guidance" },
      { label: "Application Tracker", to: "/applications" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign In", to: "/login" },
      { label: "Create Account", to: "/register" },
      { label: "Pricing", to: "/pricing" },
    ],
  },
];

const Footer = () => {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-10">

        <div className="grid gap-8 md:grid-cols-4">
          {/* Brand column */}
          <div>
            <Link to="/" className="font-display text-2xl font-semibold text-brand-text">
              <Logo />
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-6 text-ink-muted">
              Your Gateway to Global Opportunities.
            </p>
          </div>

          {/* Link columns */}
          {groups.map((group) => (
            <div key={group.title}>
              {/* h2: the footer's sections sit directly under the page title in the outline */}
              <h2 className="font-sans text-sm font-semibold text-ink">{group.title}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="text-ink-muted transition hover:text-brand-text">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-8 flex flex-col gap-2 border-t border-line pt-5 text-xs text-ink-muted md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} GLOBENTRA. All rights reserved.</p>
          <p>Always confirm requirements and deadlines on the official university or scholarship website.</p>
          <Link to="/photo-credits" className="transition hover:text-brand-text">Photo credits</Link>
        </div>

      </div>
    </footer>
  );
};

export default Footer;
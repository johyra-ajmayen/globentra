import { Link } from "react-router";
import { ArrowRight, GraduationCap, BookOpen, MapPin, Send } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import Photo from "../Photo";
import Reveal from "../Reveal";

// Decorative floating symbols (hidden from screen readers). Only on the right, and only on wide
// screens: on the left they sat on top of the heading and buttons (longer in Bangla).
const floaters = [
  { icon: GraduationCap, className: "right-24 top-8 animate-float", delay: "0s" },
  { icon: BookOpen, className: "right-8 top-16 animate-float-slow", delay: "1.2s" },
  { icon: MapPin, className: "right-6 bottom-8 animate-float", delay: "2s" },
  { icon: Send, className: "right-24 bottom-14 animate-float-slow", delay: "0.6s" },
];

export default function FinalCta() {
  const { user } = useAuth(); // logged-in visitors should not be asked to create an account again
  const { t } = useLanguage();

  return (
    <section className="bg-page px-6 py-12 md:py-16">
      <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl">

        {/* Background illustration. If it is missing, the solid purple placeholder shows instead. */}
        <Photo
          src="/images/graduation.svg"
          alt=""
          width={1600}
          height={1067}
          className="absolute inset-0"
          placeholderClass="bg-brand"
          iconClass="text-white/20"
        />

        {/* Dark fade on the left keeps the white text readable on ANY background */}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-[#282333]/90 via-[#282333]/65 to-[#282333]/20" />

        {/* Floating academic symbols (decorative) */}
        {floaters.map(({ icon: Icon, className, delay }, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{ animationDelay: delay }}
            className={`absolute hidden h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white/80 backdrop-blur-sm lg:flex ${className}`}
          >
            <Icon size={20} />
          </span>
        ))}

        <div className="relative max-w-xl px-6 py-12 text-white sm:px-12 md:py-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-warm">{t("final.eyebrow")}</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold md:text-4xl">
            {t("final.heading")}
          </h2>
          <p className="mt-3 leading-7 text-white/80">
            {user ? t("final.textUser") : t("final.textVisitor")}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={user ? "/opportunities" : "/register"}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-medium text-[#282333] transition hover:bg-warm"
            >
              {user ? t("common.browse") : t("common.createAccount")}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            {!user && (
              <Link
                to="/opportunities"
                className="rounded-full border border-white/60 px-6 py-3 font-medium text-white transition hover:bg-white/10"
              >
                {t("common.browse")}
              </Link>
            )}
          </div>
        </div>

      </Reveal>
    </section>
  );
}
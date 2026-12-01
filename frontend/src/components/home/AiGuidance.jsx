import { Link } from "react-router";
import { MessageCircle, ShieldCheck, FileText, ListChecks, Send, Sparkles } from "lucide-react";
import Reveal from "../Reveal";
import Badge from "../Badge";
import { useAuth } from "../../context/AuthContext";

// Example questions students might ask (shown as plain labels, not buttons)
const questions = [
  "What documents do I need for a master's application?",
  "How do I start my statement of purpose?",
  "Can you improve the grammar in my draft?",
  "How do I keep track of several deadlines?",
];

// What the guide does. The last point is a promise we must keep when the AI is built.
const features = [
  { icon: ListChecks, text: "Explains the application process step by step" },
  { icon: FileText, text: "Helps you improve your drafts and grammar" },
  { icon: ShieldCheck, text: "Never invents requirements, deadlines or visa rules" },
];

// The student's message and the guide's message
function UserBubble({ children }) {
  return (
    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-sm text-white">
      {children}
    </div>
  );
}
function GuideBubble({ children }) {
  return (
    <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-page px-3.5 py-2 text-sm leading-6 text-ink">
      {children}
    </div>
  );
}

const AiGuidance = () => {
  const { user } = useAuth();
  return (
    // id lets the hero button and the navbar link scroll here
    <section id="ai-assistant" className="bg-page py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-2 lg:gap-14">

        {/* LEFT: the message */}
        <Reveal>
          <div className="flex items-center gap-3">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">AI guidance</p>
            <Badge tone="warm">Demo</Badge>
          </div>

          <h2 className="mt-3 text-balance text-3xl font-semibold text-ink md:text-4xl">
            Study-abroad questions, answered clearly.
          </h2>
          <p className="mt-3 max-w-lg leading-7 text-ink-muted">
            Ask about scholarships, applications and documents in plain language. Your guide explains
            the process and always points you to the official source for requirements and deadlines.
          </p>

          <ul className="mt-5 space-y-2.5">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-ink">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                  <Icon size={15} aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <p className="mt-6 text-sm font-medium text-ink">Students ask things like:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {questions.map((q) => (
              <li key={q} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-muted">
                {q}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {/* Signed-in users go straight to the guide; visitors create a free account first. */}
            <Link to={user ? "/assistant" : "/register"} className="rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover">
              {user ? "Try the AI guide" : "Create a free account"}
            </Link>
            <Link to="/opportunities" className="rounded-full border border-brand-text px-6 py-3 font-medium text-brand-text transition hover:bg-brand-soft">
              Browse opportunities
            </Link>
            <Link to="/guidance" className="text-sm font-medium text-brand-text hover:underline">
              Read FAQs &amp; guidance
            </Link>
          </div>
        </Reveal>

        {/* RIGHT: the conversation preview. Decoration, so screen readers skip it. */}
        <Reveal delay={150} className="relative isolate">
          {/* A tinted block offset behind the window gives depth without a heavy shadow */}
          <div aria-hidden="true" className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rounded-2xl bg-brand-soft" />

          <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
            {/* Window header */}
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white">
                <MessageCircle size={17} />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink">GLOBENTRA Guide</p>
                <p className="text-xs text-ink-muted">Example conversation</p>
              </div>
              <Sparkles size={16} className="ml-auto text-lavender" aria-hidden="true" />
            </div>

            {/* Messages */}
            <div className="space-y-3 p-4">
              <UserBubble>What should I prepare for a master's scholarship application?</UserBubble>

              <GuideBubble>
                Most programmes ask for a CV, a statement of purpose, academic transcripts, a language
                test result and references. Requirements differ for every programme, so I will always
                point you to the official page for yours.
              </GuideBubble>

              <UserBubble>Can you help me start my statement of purpose?</UserBubble>

              <GuideBubble>
                Of course. Tell me your field, your goals and why you chose this country, and we will
                shape a first draft together.
              </GuideBubble>

              {/* Typing indicator: three dots that bounce one after another */}
              <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-page px-3.5 py-3">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    style={{ animationDelay: `${delay}ms` }}
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-muted motion-reduce:animate-none"
                  />
                ))}
              </div>
            </div>

            {/* Suggested prompts */}
            <div className="flex flex-wrap gap-1.5 px-4 pb-1">
              {["Scholarships for an MSc", "Outline my SOP"].map((s) => (
                <span key={s} className="rounded-full border border-line bg-page px-2.5 py-1 text-[11px] text-ink-muted">{s}</span>
              ))}
            </div>

            {/* Fake input bar */}
            <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
              <span className="text-sm text-ink-muted">Ask about scholarships, documents, deadlines...</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                <Send size={14} />
              </span>
            </div>
          </div>
        </Reveal>

      </div>
    </section>
  );
};

export default AiGuidance;
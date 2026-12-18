import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { ExternalLink, Loader2, LogIn, Minus, RotateCcw, Send, X } from "lucide-react";
import AssistantAvatar from "./AssistantAvatar";
import { AssistantMessage, ChatError, TypingIndicator, UserBubble } from "./ChatMessages";
import Badge from "../Badge";
import { AI_NAMES, MAX_LENGTH, useAssistantChat } from "../../lib/assistantChat";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";

// The floating "GLOBENTRA AI Assistant": a chat head at the bottom right that opens a small chat
// window (full screen on phones). It shares its conversation with the /assistant page.
// Not shown in the admin area, on the sign-in pages, on /assistant itself, or on the demo
// university portal (which plays a separate website).
const HIDDEN = [/^\/admin(\/|$)/, /^\/login$/, /^\/register$/, /^\/assistant$/, /^\/(demo-)?apply\//];
// Pages with a phone "apply" bar along the bottom: the chat head moves up above it.
const RAISED = [/^\/opportunities\/[^/]+$/];
const SEEN_KEY = "globentra_assistant_seen"; // the chat head stops pulsing once opened (this tab)

const isPhone = () => typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches;

// On phones: would the chat head, where it sits, cover a button, link or field of the page? It
// looks at a few points inside its circle (16px from the right; 16px from the bottom, or 96px
// above an Apply bar) and what the page shows on top there, the widget itself left out.
const INTERACTIVE = "a, button, input, select, textarea, [tabindex='0']";
function headWouldCover(widget, raised) {
  if (!document.elementsFromPoint) return false;
  const cx = document.documentElement.clientWidth - 16 - 28;
  const cy = window.innerHeight - (raised ? 96 : 16) - 28;
  const points = [[0, 0], [0, -24], [0, 24], [-24, 0], [24, 0], [-17, -17], [17, -17], [-17, 17], [17, 17]];
  return points.some(([dx, dy]) => {
    const top = document.elementsFromPoint(cx + dx, cy + dy).find((el) => !widget?.contains(el));
    const target = top?.closest(INTERACTIVE);
    return Boolean(target && !target.closest("[aria-hidden='true']"));
  });
}
function readSeen() {
  try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch { return false; }
}

export default function AssistantWidget() {
  const { pathname } = useLocation();
  const hidden = HIDDEN.some((re) => re.test(pathname));
  const raised = RAISED.some((re) => re.test(pathname));
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const [unread, setUnread] = useState(false);
  const [input, setInput] = useState("");
  const [askSignIn, setAskSignIn] = useState(false);
  const { user } = useAuth();
  const { t, n } = useLanguage();
  const chat = useAssistantChat({ active: everOpened });
  const { messages, sending, error, failed, status, send, retry, newConversation } = chat;

  const panelId = useId();
  const titleId = useId();
  const headRef = useRef(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const count = useRef(messages.length);

  // An answer that arrives while the window is minimised shows a dot on the chat head.
  useEffect(() => {
    const grew = messages.length > count.current;
    count.current = messages.length;
    if (grew && !open && messages[messages.length - 1]?.role === "assistant") setUnread(true);
  }, [messages, open]);

  // Keep the newest message in view.
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView?.({ block: "end" });
  }, [open, messages, sending, askSignIn]);

  // On phones the chat head slides away while the person scrolls down (so it never sits on top of
  // what they are reading or tapping), and comes back when they scroll up or reach the end. It also
  // stays away while a button, link or field of the page is right under it (checked as the page
  // scrolls and changes), so it never blocks a tap. It always shows while it has keyboard focus.
  const rootRef = useRef(null);
  const [scrolledAway, setScrolledAway] = useState(false);
  const [inTheWay, setInTheWay] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (hidden) return undefined;
    let last = window.scrollY;
    let frame = 0;
    const check = () => { frame = 0; setInTheWay(isPhone() && headWouldCover(rootRef.current, raised)); };
    const checkSoon = () => { if (!frame) frame = requestAnimationFrame(check); };
    const onScroll = () => {
      checkSoon();
      const y = window.scrollY;
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
      if (!isPhone() || atEnd) { setScrolledAway(false); last = y; return; }
      if (Math.abs(y - last) < 8) return;
      setScrolledAway(y > last && y > 80);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", checkSoon);
    const timer = setInterval(checkSoon, 700); // pages that finish loading or open a section
    checkSoon();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", checkSoon);
      clearInterval(timer);
      cancelAnimationFrame(frame);
    };
  }, [hidden, raised, pathname]);
  const tucked = !focused && (scrolledAway || inTheWay);

  // On phones the window covers the page: stop the page behind it from scrolling.
  useEffect(() => {
    if (!open || hidden || !isPhone()) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, [open, hidden]);

  // Escape minimises the open window, wherever keyboard focus is at that moment (also right
  // after opening, before focus has moved into the message box).
  useEffect(() => {
    if (!open || hidden) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setOpen(false);
      setTimeout(() => headRef.current?.focus(), 0);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, hidden]);

  if (hidden) return null;

  function openPanel() {
    setOpen(true);
    setEverOpened(true);
    setUnread(false);
    if (!seen) {
      setSeen(true);
      try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* the pulse just returns next visit */ }
    }
    setTimeout(() => inputRef.current?.focus(), 30);
  }
  // Minimise keeps everything, including an unsent question; close also clears the draft.
  function minimise() {
    setOpen(false);
    setTimeout(() => headRef.current?.focus(), 0);
  }
  function close() {
    setInput("");
    setAskSignIn(false);
    minimise();
  }
  function startOver() {
    newConversation();
    setInput("");
    setAskSignIn(false);
    inputRef.current?.focus();
  }

  async function submit(text) {
    if (!text.trim() || sending) return;
    // Visitors see the welcome and the suggestions; asking needs a (free) account, which keeps the
    // AI's usage limits per person.
    if (!user) { setInput(text); setAskSignIn(true); return; }
    setInput("");
    const ok = await send(text);
    if (!ok) setInput(text.trim());
    inputRef.current?.focus();
  }

  const position = raised ? "bottom-24 lg:bottom-6" : "bottom-4 sm:bottom-6";
  // Only a live AI is labelled at the top (no "Demo" label, on request).
  const statusBadge = status.live
    ? <Badge tone="brand">{t("chat.liveBadge", { ai: AI_NAMES[status.provider] || "AI" })}</Badge>
    : null;

  return (
    <div ref={rootRef} className="print:hidden">
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}          className={`fixed inset-0 z-60 flex flex-col bg-page animate-chat-in sm:inset-auto sm:right-6 sm:h-[min(620px,calc(100dvh-8rem))] sm:w-100 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-line sm:shadow-2xl ${raised ? "sm:bottom-40 lg:bottom-24" : "sm:bottom-24"}`}
        >
          {/* Header */}
          <div className="flex items-center gap-3 bg-linear-to-r from-brand to-[#5B3E96] px-4 py-3 text-white">
            <AssistantAvatar className="h-10 w-10 ring-2 ring-white/40 rounded-full" />
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="truncate font-sans text-sm font-semibold">{t("chat.widgetName")}</h2>
              <p className="truncate text-[11px] text-white/85">{t("chat.subtitle")}</p>
            </div>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={startOver} aria-label={t("chat.new")} title={t("chat.new")}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
                <RotateCcw size={16} aria-hidden="true" />
              </button>
              <button type="button" onClick={minimise} aria-label={t("chat.minimise")} title={t("chat.minimise")}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
                <Minus size={18} aria-hidden="true" />
              </button>
              <button type="button" onClick={close} aria-label={t("chat.close")} title={t("chat.close")}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Mode + the honesty line */}
          <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2 text-[11px] leading-4 text-ink-muted">
            {statusBadge}
            <span className="min-w-0 flex-1">{t("chat.privacyShort")}</span>
            <Link to="/assistant" onClick={() => setOpen(false)} className="inline-flex shrink-0 items-center gap-1 font-medium text-brand-text hover:underline">
              {t("chat.fullPage")} <ExternalLink size={11} aria-hidden="true" />
            </Link>
          </div>
          {status.busy && (
            <p role="status" className="border-b border-warm bg-warm/30 px-4 py-2 text-[11px] leading-4 text-ink">{t("chat.busy")}</p>
          )}

          {/* The conversation */}
          <div role="log" aria-live="polite" aria-label={t("chat.log")} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            {messages.map((message, idx) =>
              message.role === "user" ? (
                <UserBubble key={idx} message={message} />
              ) : (
                <AssistantMessage key={idx} message={message} isLast={idx === messages.length - 1 && !sending && !askSignIn}
                  onSuggestion={submit} disabled={sending || !status.available} demo={status.demo}
                  onLinkClick={() => { if (isPhone()) setOpen(false); }} />
              )
            )}
            {sending && <TypingIndicator />}
            {askSignIn && !user && (
              <div className="rounded-2xl border border-brand-text/30 bg-brand-soft p-4 text-sm text-ink">
                <p className="font-semibold">{t("chat.signInTitle")}</p>
                <p className="mt-1 text-xs leading-5 text-ink-muted">{t("chat.signInText")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/login" state={{ from: { pathname } }} onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover">
                    <LogIn size={13} aria-hidden="true" /> {t("nav.signIn")}
                  </Link>
                  <Link to="/register" onClick={() => setOpen(false)}
                    className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand-text">
                    {t("nav.getStarted")}
                  </Link>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && <div className="px-4 pb-2"><ChatError error={error} canRetry={Boolean(failed)} onRetry={() => { setInput(""); retry(); }} /></div>}
          {!status.available && (
            <p role="status" className="px-4 pb-2 text-xs text-ink-muted">{t("chat.unavailable")}</p>
          )}

          {/* Composer */}
          <form onSubmit={(e) => { e.preventDefault(); submit(input); }} className="border-t border-line bg-surface px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
            <label htmlFor={`${panelId}-input`} className="sr-only">{t("chat.question")}</label>
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-page p-1.5 focus-within:border-brand-text focus-within:ring-2 focus-within:ring-lavender/40">
              <textarea
                id={`${panelId}-input`}
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={MAX_LENGTH}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  // Enter sends; Shift+Enter makes a new line.
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
                }}
                placeholder={t("chat.placeholder")}
                disabled={!status.available}
                className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-ink outline-none field-sizing-content placeholder:text-ink-muted"
              />
              <button type="submit" disabled={sending || !input.trim() || !status.available} aria-label={t("chat.send")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-hover disabled:opacity-50">
                {sending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
              </button>
            </div>
            <p className="mt-1 flex justify-between px-1 text-[10px] text-ink-muted">
              <span>{t("chat.keys")}</span>
              <span className="tabular-nums">{n(input.length)} / {n(MAX_LENGTH)}</span>
            </p>
          </form>
        </section>
      )}

      {/* The chat head. Hidden on phones while the full-screen window is open. */}
      <button
        ref={headRef}
        type="button"
        onClick={() => (open ? minimise() : openPanel())}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        aria-label={open ? t("chat.minimise") : unread ? `${t("chat.open")} · ${t("chat.newAnswer")}` : t("chat.open")}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`group fixed right-4 z-50 h-14 w-14 rounded-full shadow-lg shadow-brand/30 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lavender/60 sm:right-6 ${position} ${open ? "hidden sm:block" : ""} ${tucked && !open ? "pointer-events-none translate-y-28 opacity-0" : ""}`}
      >
        {!seen && !open && <span aria-hidden="true" className="absolute inset-0 rounded-full bg-brand animate-chat-pulse" />}
        <AssistantAvatar className="relative h-14 w-14" animated={!open} />
        {unread && !open && (
          <span aria-hidden="true" className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-brand bg-warm" />
        )}
      </button>
    </div>
  );
}

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { applicationStatusOptions } from "../../lib/applicationOptions";
import { useLanguage } from "../../context/LanguageContext";

// The coloured dot of each status (the status name is always written next to it, so the meaning
// never depends on colour alone).
const STATUS_DOT = {
  planning: "bg-lavender",
  preparing: "bg-[#c98a1b]", // a deeper amber than the warm badge, so the small dot stays visible
  submitted: "bg-brand",
  interview: "bg-brand",
  offer: "bg-brand",
  rejected: "bg-danger-text",
  withdrawn: "bg-ink-muted",
};

// The pill colours of the button, matching the status badges.
const PILL = {
  muted: "border-line bg-page text-ink",
  warm: "border-transparent bg-warm/40 text-ink",
  brand: "border-transparent bg-brand-soft text-brand-text",
  danger: "border-transparent bg-danger-bg text-danger-text",
};
const toneOf = Object.fromEntries(applicationStatusOptions.map((o) => [o.value, o.tone]));

const MENU_WIDTH = 256; // px (w-64)

// A modern status menu for an application card (replaces the browser's plain <select>).
// It follows the "listbox" pattern, so it works with a keyboard and screen readers:
// Enter/Space or the arrow keys open it; arrows, Home and End move; Enter or Space chooses;
// Escape or Tab closes it. The list is drawn on top of the page (a portal), so a card's edges can
// never cut it off, and it opens upwards when there is no room below. It is placed inside the
// page's <main> (not loose in <body>), so screen readers still find it in the page's landmarks.
export default function StatusPicker({ value, onChange, label, disabled = false, busy = false }) {
  const { t } = useLanguage();
  const id = useId();
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState(null); // where the list is drawn on screen
  const [host, setHost] = useState(null); // the element the list is drawn into

  const current = applicationStatusOptions.findIndex((o) => o.value === value);

  const measure = useCallback(() => {
    const box = buttonRef.current?.getBoundingClientRect();
    if (!box) return;
    const listHeight = listRef.current?.scrollHeight || 360;
    const below = window.innerHeight - box.bottom;
    const up = below < listHeight + 12 && box.top > below;
    const left = Math.min(Math.max(8, box.right - MENU_WIDTH), window.innerWidth - MENU_WIDTH - 8);
    // Never taller than the room on that side: then the list scrolls inside itself.
    const maxHeight = Math.max(160, (up ? box.top : below) - 16);
    setPlace(up ? { left, bottom: window.innerHeight - box.top + 6, maxHeight } : { left, top: box.bottom + 6, maxHeight });
  }, []);

  function openList(start = current) {
    if (disabled) return;
    setActive(start < 0 ? 0 : start);
    setHost(buttonRef.current?.closest("main, dialog") || document.body);
    measure();
    setOpen(true);
  }

  const close = useCallback((focusButton = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }, []);

  function choose(index) {
    const option = applicationStatusOptions[index];
    close();
    if (option && option.value !== value) onChange(option.value);
  }

  // Once open: measure the list (to decide up or down), move the focus into it, and follow the
  // button when the page scrolls or the window changes size.
  useLayoutEffect(() => {
    if (!open) return;
    measure();
    listRef.current?.focus();
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (!listRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) close(false);
    };
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    document.addEventListener("mousedown", onOutside);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [open, measure, close]);

  function onButtonKey(e) {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      openList(current);
    }
  }

  function onListKey(e) {
    const last = applicationStatusOptions.length - 1;
    const keys = {
      ArrowDown: () => setActive((i) => Math.min(i + 1, last)),
      ArrowUp: () => setActive((i) => Math.max(i - 1, 0)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      " ": () => choose(active),
      Escape: () => close(),
    };
    if (e.key === "Tab") return close(false);
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  }

  const tone = toneOf[value] || "muted";
  const listId = `${id}-list`;

  return (
    <>
      <span id={`${id}-label`} className="sr-only">{label}</span>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKey}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${id}-label ${id}-value`}
        className={`group inline-flex min-h-9 items-center gap-2 rounded-full border py-1.5 pl-3 pr-2.5 text-sm font-medium shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 disabled:cursor-wait disabled:opacity-70 ${PILL[tone]}`}
      >
        {busy ? (
          <Loader2 size={12} className="animate-spin" aria-hidden="true" />
        ) : (
          <span className={`h-2.5 w-2.5 rounded-full ring-2 ring-surface ${STATUS_DOT[value] || "bg-ink-muted"}`} aria-hidden="true" />
        )}
        <span id={`${id}-value`}>{t(`appStatus.${value}`)}</span>
        <ChevronDown size={15} aria-hidden="true" className={`opacity-70 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && host && createPortal(
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onListKey}
          style={{ position: "fixed", width: MENU_WIDTH, visibility: place ? "visible" : "hidden", ...place }}
          className="animate-pop-in z-[200] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-raised p-1.5 shadow-2xl ring-1 ring-black/5 focus:outline-none"
        >
          <li role="presentation" className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            {t("apps.changeStatus")}
          </li>
          {applicationStatusOptions.map((option, i) => {
            const selected = option.value === value;
            return (
              <li
                key={option.value}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={selected}
                onClick={() => choose(i)}
                onMouseMove={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 transition-colors ${i === active ? "bg-brand-soft" : ""}`}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[option.value]}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${selected ? "font-semibold text-brand-text" : "font-medium text-ink"}`}>{t(`appStatus.${option.value}`)}</span>
                  <span className="block text-xs text-ink-muted">{t(`appStatusHint.${option.value}`)}</span>
                </span>
                {selected && <Check size={16} className="shrink-0 text-brand-text" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>,
        host
      )}
    </>
  );
}

// The status choice inside the "Add application" form: every option visible as a chip
// (real radio buttons underneath, so the keyboard and screen readers work as usual).
export function StatusChips({ name, value, onChange, labelledBy }) {
  const { t } = useLanguage();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {applicationStatusOptions.map((option) => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            title={t(`appStatusHint.${option.value}`)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lavender/60 ${
              checked ? "border-brand-text bg-brand-soft font-semibold text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text/60"
            }`}
          >
            <input type="radio" name={name} value={option.value} checked={checked} onChange={() => onChange(option.value)} className="sr-only" />
            <span className={`h-2 w-2 rounded-full ${STATUS_DOT[option.value]}`} aria-hidden="true" />
            {t(`appStatus.${option.value}`)}
            {checked && <Check size={14} aria-hidden="true" />}
          </label>
        );
      })}
    </div>
  );
}

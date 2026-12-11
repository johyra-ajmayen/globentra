import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useLanguage } from "../context/LanguageContext";

// The AI assistant's conversation, shared by the /assistant page and the floating chat widget
// (one engine, one history). It lives only in this browser tab (sessionStorage) and is never
// stored on the server; only the role and text of the latest messages are sent with a question.

const STORAGE_KEY = "globentra_assistant_chat";
const CHANGE_EVENT = "globentra-assistant-chat";
const MAX_HISTORY = 11; // the server accepts 12 messages: 11 earlier ones + the new question
export const MAX_LENGTH = 2000;

// "welcome: true": shown in the chosen language (chat.welcome and chat.s1..s4).
export const WELCOME_SUGGESTIONS = ["chat.s1", "chat.s2", "chat.s3", "chat.s4"];
const welcome = () => ({ role: "assistant", welcome: true, content: "", links: [], sources: [], suggestions: [], at: new Date().toISOString() });

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) && saved.length ? saved : [welcome()];
  } catch {
    return [welcome()];
  }
}
function save(messages) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    /* not saved: the chat still works for this visit */
  }
}

// active: false delays the status check (the floating widget asks only once it is opened).
export function useAssistantChat({ active = true } = {}) {
  const { lang } = useLanguage(); // sent with each question, so the guide answers in this language
  const [messages, setMessages] = useState(load);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(""); // the question to send again with "Try again"
  const [status, setStatus] = useState({ demo: true, live: false, available: true });
  const latest = useRef(messages); // the newest list, for sends that finish after a re-render
  useEffect(() => { latest.current = messages; }, [messages]);

  // Demo or Live, which AI, busy? (Shown honestly.)
  const [statusLoaded, setStatusLoaded] = useState(false);
  useEffect(() => {
    if (!active || statusLoaded) return undefined;
    let ignore = false;
    api("/assistant/status")
      .then((s) => { if (!ignore) { setStatus(s); setStatusLoaded(true); } })
      .catch(() => {});
    return () => { ignore = true; };
  }, [active, statusLoaded]);

  // Keep the tab's copy, and follow changes made by the other view (page <-> widget).
  const commit = useCallback((next) => {
    latest.current = next;
    setMessages(next);
    save(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  useEffect(() => {
    const sync = () => setMessages(load());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  const send = useCallback(async (text) => {
    const question = String(text || "").trim().slice(0, MAX_LENGTH);
    if (!question || sending) return false;
    setError("");
    setFailed("");
    const next = [...latest.current, { role: "user", content: question, at: new Date().toISOString() }];
    commit(next);
    setSending(true);
    try {
      const history = next
        .filter((m) => !m.welcome)
        .map(({ role, content }) => ({ role, content: content.slice(0, MAX_LENGTH) }))
        .slice(-(MAX_HISTORY + 1));
      const data = await api("/assistant/chat", { method: "POST", body: { messages: history, language: lang } });
      // The live AI reached its free limit: show "busy" until the page is reloaded.
      if (data.fallbackReason === "quota") setStatus((s) => ({ ...s, busy: true }));
      commit([...latest.current, {
        role: "assistant", content: data.reply, links: data.links || [], sources: data.sources || [],
        suggestions: data.suggestions || [], fallback: Boolean(data.fallback), fallbackReason: data.fallbackReason || "",
        at: new Date().toISOString(),
      }]);
      setSending(false);
      return true;
    } catch (err) {
      // The question is taken back out, and can be sent again with one tap.
      commit(latest.current.slice(0, -1));
      setError(err.message);
      setFailed(question);
      setSending(false);
      return false;
    }
  }, [sending, commit, lang]);

  const retry = useCallback(() => (failed ? send(failed) : Promise.resolve(false)), [failed, send]);

  const newConversation = useCallback(() => {
    setError("");
    setFailed("");
    commit([welcome()]);
  }, [commit]);

  return { messages, sending, error, failed, status, send, retry, newConversation };
}

// The live AIs' names, for the "Live AI · ChatGPT" badge and the notes (status.provider).
export const AI_NAMES = { gemini: "Gemini", claude: "Claude", openai: "ChatGPT" };
export const AI_MAKERS = { gemini: "Google (Gemini)", claude: "Anthropic (Claude)", openai: "OpenAI (ChatGPT)" };

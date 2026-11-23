import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";

// Remembers which opportunities the logged-in student saved,
// so every card and page can show the right bookmark without asking the server again.
const SavedContext = createContext(null);

export function SavedProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // We store the ids together with WHOSE ids they are.
  // If a different person logs in, the old list is simply ignored (no manual reset needed).
  const [store, setStore] = useState({ userId: null, ids: [] });
  const ready = Boolean(userId) && store.userId === userId;
  const savedIds = ready ? store.ids : [];

  // Load the saved ids when someone logs in
  useEffect(() => {
    if (!userId) return;
    let ignore = false;
    api("/saved/ids")
      .then((data) => { if (!ignore) setStore({ userId, ids: data.ids }); })
      .catch(() => {}); // if it fails, bookmarks just look empty
    return () => { ignore = true; };
  }, [userId]);

  // Adds or removes one id from the list
  const update = (id, add) =>
    setStore((s) => {
      const base = s.userId === userId ? s.ids : [];
      return { userId, ids: add ? [...new Set([...base, id])] : base.filter((x) => x !== id) };
    });

  const isSaved = (id) => savedIds.includes(id);

  // OPTIMISTIC UPDATE: change the screen first, then tell the server.
  // If the server says no, we undo the change and pass the error on.
  const toggleSaved = async (id) => {
    const add = !savedIds.includes(id);
    update(id, add);
    try {
      await api(`/saved/${id}`, { method: add ? "POST" : "DELETE" });
    } catch (err) {
      update(id, !add); // roll back
      throw err;
    }
  };

  return (
    <SavedContext.Provider value={{ ready, isSaved, toggleSaved, count: savedIds.length }}>
      {children}
    </SavedContext.Provider>
  );
}

// This hook is intentionally exported alongside the provider for consumers.
// eslint-disable-next-line react-refresh/only-export-components
export const useSaved = () => useContext(SavedContext);
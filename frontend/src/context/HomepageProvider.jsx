import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { HomepageContext } from "./HomepageContext";

// Loads the published homepage configuration once and shares it with the whole app.
export function HomepageProvider({ children }) {
  const [state, setState] = useState({ content: null, featured: [], loading: true });

  useEffect(() => {
    let ignore = false;
    api("/homepage")
      .then((data) => {
        if (ignore) return;
        setState({
          content: data.published ? data.homepage : null,
          featured: data.featured || [],
          loading: false,
        });
      })
      .catch(() => { if (!ignore) setState((s) => ({ ...s, loading: false })); });
    return () => { ignore = true; };
  }, []);

  return <HomepageContext.Provider value={state}>{children}</HomepageContext.Provider>;
}
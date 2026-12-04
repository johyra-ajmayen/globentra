import { useEffect, useState } from "react";
import { api } from "./api";

// The business's contact details (Admin -> Site & contact info), loaded once per visit and shared
// by the footer, the Contact page and the policies. Empty fields mean "not filled in yet".
let cached = null; // the request's promise

export function loadSiteInfo() {
  if (!cached) cached = api("/site-info").catch((error) => { cached = null; throw error; });
  return cached;
}

// After an admin saves new details, and between tests.
export const clearSiteInfoCache = () => { cached = null; };

export function useSiteInfo() {
  const [state, setState] = useState({ loading: true, info: null, complete: false, error: "" });
  useEffect(() => {
    let ignore = false;
    loadSiteInfo()
      .then((data) => { if (!ignore) setState({ loading: false, info: data.info, complete: data.complete, error: "" }); })
      .catch((err) => { if (!ignore) setState({ loading: false, info: null, complete: false, error: err.message }); });
    return () => { ignore = true; };
  }, []);
  return state;
}

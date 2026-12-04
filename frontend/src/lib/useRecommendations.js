import { useEffect, useState } from "react";
import { api } from "./api";

// Loads "recommended for you" (feature 1): { loading, profileSet, items, error }.
export function useRecommendations(limit) {
  const [state, setState] = useState({ loading: true, profileSet: false, items: [], error: "" });
  useEffect(() => {
    let ignore = false;
    api(`/account/recommendations?limit=${limit}`)
      .then((d) => { if (!ignore) setState({ loading: false, profileSet: d.profileSet, items: d.recommendations, error: "" }); })
      .catch((err) => { if (!ignore) setState({ loading: false, profileSet: false, items: [], error: err.message }); });
    return () => { ignore = true; };
  }, [limit]);
  return state;
}

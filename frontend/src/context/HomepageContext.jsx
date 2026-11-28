import { createContext, useContext } from "react";

// The published homepage configuration, shared by every home section.
// While loading (or when the CMS is still a draft / unreachable) the value is null
// and each section falls back to its existing default content.
export const HomepageContext = createContext({ content: null, featured: [], loading: true });

export function useHomepage() {
  return useContext(HomepageContext);
}
import { useEffect } from "react";
import { fullTitle } from "./pageTitles";

// Lets a page use a more specific title once its data has loaded,
// e.g. an opportunity's name instead of the generic "Opportunity".
export function usePageTitle(name) {
  useEffect(() => {
    if (name) document.title = fullTitle(name);
  }, [name]);
}

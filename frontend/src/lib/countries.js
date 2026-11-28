// Maps a country name (as typed by an admin) to a flag emoji and a short label.
// Flags are Unicode emoji, so there are no image files and no copyright concerns.
// If a country is not in the list, we fall back to a neutral globe so the UI never breaks.

const FLAGS = {
  "united kingdom": "🇬🇧",
  uk: "🇬🇧",
  england: "🇬🇧",
  germany: "🇩🇪",
  canada: "🇨🇦",
  "united states": "🇺🇸",
  usa: "🇺🇸",
  "united states of america": "🇺🇸",
  australia: "🇦🇺",
  "new zealand": "🇳🇿",
  france: "🇫🇷",
  italy: "🇮🇹",
  spain: "🇪🇸",
  portugal: "🇵🇹",
  netherlands: "🇳🇱",
  holland: "🇳🇱",
  belgium: "🇧🇪",
  switzerland: "🇨🇭",
  sweden: "🇸🇪",
  norway: "🇳🇴",
  denmark: "🇩🇰",
  finland: "🇫🇮",
  iceland: "🇮🇸",
  ireland: "🇮🇪",
  austria: "🇦🇹",
  poland: "🇵🇱",
  "czech republic": "🇨🇿",
  czechia: "🇨🇿",
  hungary: "🇭🇺",
  romania: "🇷🇴",
  greece: "🇬🇷",
  turkey: "🇹🇷",
  türkiye: "🇹🇷",
  russia: "🇷🇺",
  ukraine: "🇺🇦",
  china: "🇨🇳",
  japan: "🇯🇵",
  "south korea": "🇰🇷",
  korea: "🇰🇷",
  "republic of korea": "🇰🇷",
  india: "🇮🇳",
  pakistan: "🇵🇰",
  bangladesh: "🇧🇩",
  "sri lanka": "🇱🇰",
  nepal: "🇳🇵",
  malaysia: "🇲🇾",
  singapore: "🇸🇬",
  thailand: "🇹🇭",
  vietnam: "🇻🇳",
  indonesia: "🇮🇩",
  philippines: "🇵🇭",
  "hong kong": "🇭🇰",
  taiwan: "🇹🇼",
  "saudi arabia": "🇸🇦",
  "united arab emirates": "🇦🇪",
  uae: "🇦🇪",
  qatar: "🇶🇦",
  israel: "🇮🇱",
  jordan: "🇯🇴",
  lebanon: "🇱🇧",
  egypt: "🇪🇬",
  morocco: "🇲🇦",
  "south africa": "🇿🇦",
  kenya: "🇰🇪",
  ghana: "🇬🇭",
  nigeria: "🇳🇬",
  brazil: "🇧🇷",
  mexico: "🇲🇽",
  argentina: "🇦🇷",
  chile: "🇨🇱",
  colombia: "🇨🇴",
  peru: "🇵🇪",
};

// Returns a flag emoji for a country name, or a neutral globe if we do not know it.
export function flagFor(country) {
  if (!country) return "🌐";
  return FLAGS[country.trim().toLowerCase()] || "🌐";
}

// A friendly short label for a tile (keeps long names tidy).
export function shortCountry(name) {
  return name;
}
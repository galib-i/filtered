const DEFAULT_SETTINGS = {
  enableHideFilters: true,
  negativeBrands: "",
  applyToBrands: true,
  applyToTitles: false,
  enablePartialMatching: false,
  hideWardrobeSpotlight: false,
  showItemTitles: false,
  enableNarrowToTitles: false,
  narrowToTitles: "",
  enableMinLikes: false,
  minLikes: "",
  maxLikes: "",
};

// Split on commas, trim, collapse inner spaces, drop empties, deduplicate and keep first casing
const parseTermsList = (value) => {
  const unique = new Map();
  for (const term of String(value ?? "").split(",")) {
    const cleaned = term.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!unique.has(key)) unique.set(key, cleaned);
  }
  return [...unique.values()];
};

function debounce(func, delay) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      func.apply(this, args);
    }, delay);
  };
}

// Removes duplicates regardless of casing, extra spaces and commas
const cleanTerms = (input) => {
  const unique = new Map();

  for (const term of input.split(",")) {
    const cleaned = term.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!unique.has(key)) unique.set(key, cleaned); // keep first casing
  }

  return [...unique.values()].join(", ");
};

const countTerms = (input) =>
  input && input.trim()
    ? input
        .split(",")
        .map((term) => term.trim())
        // Single characters are ignored by the filters, so don't count them
        .filter((term) => term.length >= 2).length
    : 0;

document.addEventListener("DOMContentLoaded", () => {
  const el = (id) => document.getElementById(id);

  const negativeBrandsTextarea = el("negativeBrands");
  const enableHideFiltersCheckbox = el("enableHideFilters");
  const hideSection = el("hideSection");
  const narrowToTitlesInput = el("narrowToTitles");
  const enableNarrowToTitlesCheckbox = el("enableNarrowToTitles");
  const narrowSection = el("narrowSection");
  const narrowLabel = el("narrowLabel");
  const hideCount = el("hideCount");
  const narrowCount = el("narrowCount");
  const narrowHint = el("narrowHint");
  const enableMinLikesCheckbox = el("enableMinLikes");
  const minLikesInput = el("minLikes");
  const likesSection = el("likesSection");

  const KEYS = Object.keys(DEFAULT_SETTINGS);
  const DEBOUNCE = 300; // ms

  const isCheckbox = (key) => typeof DEFAULT_SETTINGS[key] === "boolean";

  const renderCounts = () => {
    const hiddenTerms = countTerms(negativeBrandsTextarea.value);
    const narrowTerms = countTerms(narrowToTitlesInput.value);

    hideCount.innerText = hiddenTerms;
    hideCount.hidden = hiddenTerms === 0;
    narrowCount.innerText = narrowTerms;
    narrowCount.hidden = narrowTerms === 0;
    narrowHint.innerText = !enableNarrowToTitlesCheckbox.checked
      ? ""
      : narrowTerms === 0
        ? "Nothing narrowed yet"
        : enableHideFiltersCheckbox.checked && hiddenTerms > 0
          ? "Hidden terms are still removed"
          : "Only narrowing to titles";
  };

  const renderHide = () => {
    const enabled = enableHideFiltersCheckbox.checked;
    hideSection.classList.toggle("is-off", !enabled);
    negativeBrandsTextarea.disabled = !enabled;
    renderCounts();
  };

  const renderNarrow = () => {
    const enabled = enableNarrowToTitlesCheckbox.checked;
    narrowSection.classList.toggle("is-off", !enabled);
    narrowToTitlesInput.disabled = !enabled;
    narrowLabel.innerText = enabled ? "Narrow to titles containing" : "Narrow to specific titles";
    renderCounts();
  };

  const renderLikes = () => {
    const enabled = enableMinLikesCheckbox.checked;
    likesSection.classList.toggle("is-off", !enabled);
    minLikesInput.disabled = !enabled;
  };

  // Keeps a plain positive integer
  const cleanLikesInput = () => {
    const digits = minLikesInput.value.replace(/\D.*$/, "").replace(/^0+/, "");
    if (digits !== minLikesInput.value) minLikesInput.value = digits;
  };

  let lastSaved = "";

  const saveSettings = (clean = false) => {
    if (clean) {
      negativeBrandsTextarea.value = cleanTerms(negativeBrandsTextarea.value);
      narrowToTitlesInput.value = cleanTerms(narrowToTitlesInput.value);
    }

    renderCounts();

    const snapshot = {};
    KEYS.forEach((key) => {
      snapshot[key] = isCheckbox(key) ? el(key).checked : el(key).value;
    });

    // Only write when something changed: sync storage allows ~120 writes a minute
    const serialised = JSON.stringify(snapshot);
    if (serialised === lastSaved) return;
    lastSaved = serialised;

    chrome.storage.sync.set(snapshot);
  };

  const dsaveSettings = debounce(saveSettings, DEBOUNCE);

  chrome.storage.sync.get(KEYS, (result) => {
    KEYS.forEach((key) => {
      const value = result[key] ?? DEFAULT_SETTINGS[key];
      if (isCheckbox(key)) el(key).checked = value;
      else el(key).value = value;
    });
    renderHide();
    renderNarrow();
    renderLikes();
    cleanLikesInput();
  });

  // Toggles drive the derived UI, then persist
  document.addEventListener("change", () => {
    renderHide();
    renderNarrow();
    renderLikes();
    saveSettings(true);
  });

  [negativeBrandsTextarea, narrowToTitlesInput].forEach((input) => {
    input.addEventListener("input", () => {
      renderCounts();
      dsaveSettings();
    });

    input.addEventListener("blur", () => {
      saveSettings(true);
    });
  });

  minLikesInput.addEventListener("input", () => {
    cleanLikesInput();
    dsaveSettings();
  });

  minLikesInput.addEventListener("blur", () => {
    cleanLikesInput();
    saveSettings();
  });

  window.addEventListener("blur", () => {
    saveSettings(true);
  });

  negativeBrandsTextarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
});

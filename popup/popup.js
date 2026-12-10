function debounce(func, delay) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      func.apply(this, args);
    }, delay);
  };
}

// String uses parser: no duplicates and first casing only
const cleanTerms = (input) => parseTermsList(input).join(", ");

const countTerms = (input) =>
  parseTermsList(input)
    // Single characters are ignored by the filters, so don't count them
    .filter((term) => term.length >= 2).length;

const t = (key, fallback = "") =>
  (typeof chrome !== "undefined" && chrome.i18n?.getMessage?.(key)) || fallback;

const applyTranslations = () => {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const msg = t(node.dataset.i18n);
    if (msg) node.textContent = msg;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const msg = t(node.dataset.i18nPlaceholder);
    if (msg) node.placeholder = msg;
  });
  document.querySelectorAll("[data-i18n-title]").forEach((node) => {
    const msg = t(node.dataset.i18nTitle);
    if (msg) node.title = msg;
  });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((node) => {
    const msg = t(node.dataset.i18nAriaLabel);
    if (msg) node.setAttribute("aria-label", msg);
  });
};

document.addEventListener("DOMContentLoaded", () => {
  applyTranslations();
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
  const maxLikesInput = el("maxLikes");
  const likesSection = el("likesSection");
  const likesHint = el("likesHint");
  const likesError = el("likesError");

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
        ? t("narrowHintEmpty", "Nothing narrowed yet")
        : enableHideFiltersCheckbox.checked && hiddenTerms > 0
          ? t("narrowHintWithHidden", "Hidden terms are still removed")
          : t("narrowHintOnly", "Only narrowing to titles");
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
    narrowLabel.innerText = enabled
      ? t("narrowToTitlesContaining", "Narrow to titles containing")
      : t("narrowToSpecificTitles", "Narrow to specific titles");
    renderCounts();
  };

  const renderLikes = () => {
    const enabled = enableMinLikesCheckbox.checked;
    likesSection.classList.toggle("is-off", !enabled);
    minLikesInput.disabled = !enabled;
    maxLikesInput.disabled = !enabled;
    validateLikesRange();
  };

  // Error when Min > Max, still saves
  const validateLikesRange = () => {
    const min = minLikesInput.value === "" ? null : parseInt(minLikesInput.value, 10);
    const max = maxLikesInput.value === "" ? null : parseInt(maxLikesInput.value, 10);
    const invalid =
      min !== null && max !== null && Number.isFinite(min) && Number.isFinite(max) && min > max;
    minLikesInput.classList.toggle("invalid", invalid);
    maxLikesInput.classList.toggle("invalid", invalid);
    likesError.hidden = !invalid;
    likesHint.hidden = invalid;
    return !invalid;
  };

  // Keeps a positive, allows a single zero so Max 0 = only unliked items
  const cleanLikesInput = (input = minLikesInput) => {
    const digits = input.value.replace(/\D.*$/, "").replace(/^0+(?=\d)/, "");
    if (digits !== input.value) input.value = digits;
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
    cleanLikesInput(minLikesInput);
    cleanLikesInput(maxLikesInput);
    validateLikesRange();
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
    cleanLikesInput(minLikesInput);
    validateLikesRange();
    dsaveSettings();
  });

  maxLikesInput.addEventListener("input", () => {
    cleanLikesInput(maxLikesInput);
    validateLikesRange();
    dsaveSettings();
  });

  minLikesInput.addEventListener("blur", () => {
    cleanLikesInput(minLikesInput);
    validateLikesRange();
    saveSettings();
  });

  maxLikesInput.addEventListener("blur", () => {
    cleanLikesInput(maxLikesInput);
    validateLikesRange();
    saveSettings();
  });

  window.addEventListener("blur", () => {
    saveSettings(true);
  });

  negativeBrandsTextarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
});

const BRAND_SELECTORS = '[data-testid$="--description-title"]'; // Titles only: size and condition share this selector
const FAVOURITE_COUNT_SELECTOR =
  '[data-testid="favourite-count-text"], [data-testid$="--favourite"]';
const ITEM_CONTAINER_SELECTORS =
  "[data-testid='grid-item'], [data-testid='catalog-blocks-grid'] > div, [class*='homepage-blocks__item'], [class*='feed-grid__item']:not([class*='feed-grid__item--full-row']):not([class*='feed-grid__item-content']):not([class*='feed-grid__item-inner']), [class*='item-view-items__item']";
// Search pages mark the spotlight full-row; the homepage uses closet-promotion with or without a homepage-block
const WARDROBE_SPOTLIGHT_SELECTOR =
  "[class*='feed-grid__item--full-row'], [data-testid='homepage-block']:has([data-testid^='closet-promotion-']), div[data-testid^='closet-promotion-']:not([data-testid*='--']):not([data-testid='closet-promotion-banner'])";
const ITEM_TITLE_SELECTORS =
  "[class*='new-item-box__container'], [class*='feed-grid__item-content'], [class*='item-view-items__item']";

let settings = { ...DEFAULT_SETTINGS };

// Alt reads "title, size, condition": first field only, so size and condition never match
// When signed-in feeds leave img.alt empty and put the label in the overlay link's aria-labelledby or [title]
const titleFromItem = (container) => {
  const alt = container.querySelector("img[alt]")?.alt?.trim();
  if (alt) return alt.split(",")[0].trim();

  const overlay = container.querySelector('[data-testid$="--overlay-link"]');
  const labelId = overlay?.getAttribute("aria-labelledby");
  const labelText =
    (labelId && document.getElementById(labelId)?.textContent?.trim()) ||
    overlay?.querySelector("[title]")?.getAttribute("title")?.trim() ||
    "";
  return labelText ? labelText.split(",")[0].trim() : "";
};

// "4" or "1.2k"; Vinted renders no count node at all for zero favourites
const parseLikes = (text) => {
  const raw = (text ?? "").trim().toLowerCase();
  const count = parseFloat(raw.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(count)) return 0;
  return Math.round(count * (raw.endsWith("k") ? 1000 : 1));
};

const parseTerms = (value) =>
  parseTermsList(value)
    .map((term) => term.toLowerCase())
    .filter((term) => term.length >= 2);

const itemTitle = (itemContainer) =>
  titleFromItem(itemContainer).toLowerCase().replace(/\s+/g, " ");

function isNegativeMatch(text, negativeList) {
  if (!text) return false;

  return negativeList.some((negative) =>
    settings.enablePartialMatching ? text.includes(negative) : text === negative,
  );
}

function filterByBrands(negativeBrandList) {
  document.querySelectorAll(BRAND_SELECTORS).forEach((brandNode) => {
    const brandName = brandNode.textContent.trim().toLowerCase();
    if (isNegativeMatch(brandName, negativeBrandList)) {
      const itemContainer = brandNode.closest(ITEM_CONTAINER_SELECTORS);
      if (itemContainer) {
        itemContainer.style.display = "none";
      }
    }
  });
}

function filterByTitles(negativeBrandList) {
  document.querySelectorAll(ITEM_CONTAINER_SELECTORS).forEach((itemContainer) => {
    // Skip if the brand filter already hid
    if (itemContainer.style.display === "none") return;

    if (isNegativeMatch(itemTitle(itemContainer), negativeBrandList)) {
      itemContainer.style.display = "none";
    }
  });
}

function filterByLikes(minLikes, maxLikes) {
  document.querySelectorAll(ITEM_CONTAINER_SELECTORS).forEach((itemContainer) => {
    if (itemContainer.style.display === "none") return;

    // No count means no favourites yet, so it counts as zero
    const countNode = itemContainer.querySelector(FAVOURITE_COUNT_SELECTOR);
    const likes = parseLikes(countNode?.textContent || countNode?.getAttribute("aria-label"));
    if ((minLikes !== null && likes < minLikes) || (maxLikes !== null && likes > maxLikes)) {
      itemContainer.style.display = "none";
    }
  });
}

// Hide anything without a narrow term
function narrowByTitles(narrowList) {
  document.querySelectorAll(ITEM_CONTAINER_SELECTORS).forEach((itemContainer) => {
    if (itemContainer.style.display === "none") return;

    // No title can't match a term, so hide it
    const title = itemTitle(itemContainer);
    if (!narrowList.some((term) => title.includes(term))) {
      itemContainer.style.display = "none";
    }
  });
}

function filterItems() {
  // Clear old hides, so edits take effect
  document.querySelectorAll(ITEM_CONTAINER_SELECTORS).forEach((itemContainer) => {
    itemContainer.style.display = "";
  });

  if (settings.enableHideFilters && (settings.applyToBrands || settings.applyToTitles)) {
    const negativeBrandList = parseTerms(settings.negativeBrands);
    if (negativeBrandList.length) {
      if (settings.applyToBrands) filterByBrands(negativeBrandList);
      if (settings.applyToTitles) filterByTitles(negativeBrandList);
    }
  }

  if (settings.enableNarrowToTitles) {
    const narrowList = parseTerms(settings.narrowToTitles);
    if (narrowList.length) narrowByTitles(narrowList);
  }

  if (settings.enableMinLikes) {
    const min = parseInt(settings.minLikes, 10);
    const max = parseInt(settings.maxLikes, 10);

    // Empty means no limit. Skip when Min > Max don't blank the feed
    const minLikes = Number.isFinite(min) ? min : null;
    const maxLikes = Number.isFinite(max) ? max : null;
    if (
      (minLikes !== null || maxLikes !== null) &&
      !(minLikes !== null && maxLikes !== null && minLikes > maxLikes)
    ) {
      filterByLikes(minLikes, maxLikes);
    }
  }
}

function hideWardrobeSpotlight() {
  const displayStyle = settings.hideWardrobeSpotlight ? "none" : "";

  document.querySelectorAll(WARDROBE_SPOTLIGHT_SELECTOR).forEach((el) => {
    el.style.display = displayStyle;
  });
}

function showItemTitles() {
  if (!settings.showItemTitles) {
    document.querySelectorAll(".vinted-filter-title").forEach((el) => el.remove());
    return;
  }

  document.querySelectorAll(ITEM_TITLE_SELECTORS).forEach((item) => {
    const truncatedText = titleFromItem(item);
    if (!truncatedText) return;

    if (item.querySelector(".vinted-filter-title")) return;

    const priceElem = item.querySelector('[data-testid$="--price-text"]');
    if (!priceElem) return;

    const titleElem = document.createElement("div");
    titleElem.textContent = truncatedText;
    titleElem.className = "vinted-filter-title";

    // Copy the price styling
    priceElem.classList.forEach((cls) => {
      if (!cls.includes("__truncated")) titleElem.classList.add(cls);
    });
    titleElem.style.fontWeight = "500";
    titleElem.style.whiteSpace = "normal";

    let titleParent = priceElem.parentElement;
    while (titleParent && getComputedStyle(titleParent).display === "flex")
      titleParent = titleParent.parentElement;
    if (!titleParent) return;
    titleParent.insertBefore(titleElem, titleParent.firstElementChild);
  });
}

function applyRules() {
  filterItems();
  showItemTitles();
  hideWardrobeSpotlight();
}

function observeDynamicContent() {
  const observer = new MutationObserver((mutationsList) => {
    if (
      mutationsList.some((m) =>
        Array.from(m.addedNodes).some(
          (node) =>
            node.nodeType === Node.ELEMENT_NODE && !node.classList.contains("vinted-filter-title"),
        ),
      )
    ) {
      applyRules();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

chrome.storage.sync.get(Object.keys(DEFAULT_SETTINGS), (result) => {
  Object.assign(settings, result);
  applyRules();
  observeDynamicContent();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;

  for (const [key, { newValue }] of Object.entries(changes)) {
    if (key in DEFAULT_SETTINGS) settings[key] = newValue;
  }

  if (
    changes.enableHideFilters ||
    changes.negativeBrands ||
    changes.enablePartialMatching ||
    changes.applyToBrands ||
    changes.applyToTitles ||
    changes.enableNarrowToTitles ||
    changes.narrowToTitles ||
    changes.enableMinLikes ||
    changes.minLikes ||
    changes.maxLikes
  ) {
    applyRules();
  }

  if (changes.hideWardrobeSpotlight) {
    hideWardrobeSpotlight();
  }

  if (changes.showItemTitles) {
    showItemTitles();
  }
});

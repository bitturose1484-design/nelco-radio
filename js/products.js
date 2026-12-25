/**
 * Nelco Radio — Product Catalogue Controller (products.html)
 *
 * High-performance catalogue experience:
 * - Event-delegated horizontal category chips (Catalogue page only) & sidebar list
 * - Search by name or SKU, Category filter, Stock filter, Price range filter, Sorting
 * - Full URL query-param state sync with History pushState + popstate Back/Forward support
 * - Append-only Load More pagination (prevents image flicker) & scroll position restoration
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
  loadPublicSettings,
} from "./data-service.js";
import {
  initSharedChrome,
  renderProductCardHtml,
  renderProductGrid,
} from "./components.js";
import { attachImageFallbacks, escapeHtml } from "./utils.js";

const SCROLL_STATE_KEY = "nr_catalogue_scroll_state";
const initialDataPromise = Promise.all([
  getCategories(),
  getPublishedProducts(),
]);

const state = {
  allProducts: [],
  categories: [],
  categoryMap: new Map(),
  pageSize: 8,
  visibleCount: 8,
  renderedSkus: [],
  filters: {
    q: "",
    category: "all",
    stock: "all",
    featured: false,
    minPrice: "",
    maxPrice: "",
    sort: "recent",
  },
};

function sanitizePriceFilter(rawVal) {
  if (rawVal === null || rawVal === undefined) return "";
  const trimmed = String(rawVal).trim();
  if (!trimmed) return "";
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return "";
  return String(Math.floor(num));
}

function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.filters.q = (params.get("q") || "").trim();
  state.filters.category = params.get("category") || "all";
  state.filters.stock = params.get("stock") || "all";
  state.filters.featured = params.get("featured") === "true";
  state.filters.minPrice = sanitizePriceFilter(params.get("minPrice"));
  state.filters.maxPrice = sanitizePriceFilter(params.get("maxPrice"));
  state.filters.sort = params.get("sort") || "recent";
}

function buildUrlFromFilters() {
  const params = new URLSearchParams();
  if (state.filters.q) params.set("q", state.filters.q);
  if (state.filters.category !== "all") {
    params.set("category", state.filters.category);
  }
  if (state.filters.stock !== "all") params.set("stock", state.filters.stock);
  if (state.filters.featured) params.set("featured", "true");
  if (state.filters.minPrice !== "") {
    params.set("minPrice", state.filters.minPrice);
  }
  if (state.filters.maxPrice !== "") {
    params.set("maxPrice", state.filters.maxPrice);
  }
  if (state.filters.sort !== "recent") params.set("sort", state.filters.sort);

  const query = params.toString();
  return query ? `products.html?${query}` : "products.html";
}

function syncFiltersToUrl(push = true) {
  const nextUrl = buildUrlFromFilters();
  const currentRelative =
    window.location.pathname.split("/").pop() + window.location.search;
  if (nextUrl === currentRelative) return;

  if (push) {
    window.history.pushState(null, "", nextUrl);
  } else {
    window.history.replaceState(null, "", nextUrl);
  }
}

function getFilteredProducts() {
  const searchLower = state.filters.q.toLowerCase();
  const minVal =
    state.filters.minPrice !== "" ? Number(state.filters.minPrice) : null;
  const maxVal =
    state.filters.maxPrice !== "" ? Number(state.filters.maxPrice) : null;

  const filtered = state.allProducts.filter((product) => {
    if (searchLower) {
      const textSource =
        product.searchText ||
        `${product.name} ${product.sku} ${product.description || ""}`.toLowerCase();
      if (!textSource.includes(searchLower)) return false;
    }

    if (
      state.filters.category !== "all" &&
      product.categoryId !== state.filters.category
    ) {
      return false;
    }

    if (
      state.filters.stock === "in-stock" &&
      (product.stockQuantity === null || product.stockQuantity <= 0)
    ) {
      return false;
    }
    if (
      state.filters.stock === "out-of-stock" &&
      (product.stockQuantity === null || product.stockQuantity > 0)
    ) {
      return false;
    }

    if (state.filters.featured && product.featured !== true) {
      return false;
    }

    if (minVal !== null || maxVal !== null) {
      if (product.price === null) return false;
      if (minVal !== null && product.price < minVal) return false;
      if (maxVal !== null && product.price > maxVal) return false;
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (state.filters.sort === "price-asc") {
      const pa = a.price === null ? Infinity : a.price;
      const pb = b.price === null ? Infinity : b.price;
      return pa - pb;
    }
    if (state.filters.sort === "price-desc") {
      const pa = a.price === null ? -1 : a.price;
      const pb = b.price === null ? -1 : b.price;
      return pb - pa;
    }
    return (
      Date.parse(b.publishedAt || b.createdAt || 0) -
      Date.parse(a.publishedAt || a.createdAt || 0)
    );
  });

  return filtered;
}

function buildCategoryChipsOnce() {
  const chipsContainer = document.getElementById("catalogue-category-chips");
  if (!chipsContainer) return;

  const chips = [
    `<button type="button" class="dept-pill" data-cat-chip="all" aria-pressed="false">All Categories</button>`,
    ...state.categories.map(
      (cat) =>
        `<button type="button" class="dept-pill" data-cat-chip="${escapeHtml(
          cat.id
        )}" aria-pressed="false">${escapeHtml(cat.name)}</button>`
    ),
  ];

  chipsContainer.innerHTML = chips.join("");
  chipsContainer.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-cat-chip]");
    if (!btn) return;
    const nextCat = btn.getAttribute("data-cat-chip") || "all";
    if (nextCat === state.filters.category) return;
    state.filters.category = nextCat;
    state.visibleCount = state.pageSize;
    applyControlsFromState();
    syncFiltersToUrl(true);
    renderCatalogue();
  });
}

function buildSidebarCategoriesOnce() {
  const listEl = document.getElementById("sidebar-category-list");
  if (!listEl) return;

  const counts = new Map();
  for (const prod of state.allProducts) {
    counts.set(prod.categoryId, (counts.get(prod.categoryId) || 0) + 1);
  }

  const buttons = [
    `
      <button
        type="button"
        class="cat-filter-btn"
        data-cat-id="all"
        aria-pressed="false"
      >
        <span>All Categories</span>
        <span class="cat-filter-btn__count">${state.allProducts.length}</span>
      </button>
    `,
    ...state.categories.map((cat) => {
      const count = counts.get(cat.id) || 0;
      return `
        <button
          type="button"
          class="cat-filter-btn"
          data-cat-id="${escapeHtml(cat.id)}"
          aria-pressed="false"
        >
          <span>${escapeHtml(cat.name)}</span>
          <span class="cat-filter-btn__count">${count}</span>
        </button>
      `;
    }),
  ];

  listEl.innerHTML = buttons.join("");
  listEl.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-cat-id]");
    if (!btn) return;
    const nextCat = btn.getAttribute("data-cat-id") || "all";
    if (nextCat === state.filters.category) return;
    state.filters.category = nextCat;
    state.visibleCount = state.pageSize;
    applyControlsFromState();
    syncFiltersToUrl(true);
    renderCatalogue();
  });
}

function updateCategorySelectionUi() {
  const activeCat = state.filters.category;
  const chipsContainer = document.getElementById("catalogue-category-chips");
  if (chipsContainer) {
    chipsContainer.querySelectorAll("[data-cat-chip]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-cat-chip") === activeCat;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });
  }
  const listEl = document.getElementById("sidebar-category-list");
  if (listEl) {
    listEl.querySelectorAll("[data-cat-id]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-cat-id") === activeCat;
      btn.setAttribute("aria-pressed", String(isMatch));
    });
  }
}

function renderActiveFilterChips() {
  const chipsEl = document.getElementById("active-filter-chips");
  if (!chipsEl) return;

  const chips = [];
  if (state.filters.q) {
    chips.push({ key: "q", label: `Search: "${state.filters.q}"` });
  }
  if (state.filters.category !== "all") {
    chips.push({
      key: "category",
      label: `Category: ${
        state.categoryMap.get(state.filters.category) || state.filters.category
      }`,
    });
  }
  if (state.filters.stock !== "all") {
    chips.push({
      key: "stock",
      label:
        state.filters.stock === "in-stock"
          ? "In Stock Only"
          : "Out of Stock Only",
    });
  }
  if (state.filters.featured) {
    chips.push({
      key: "featured",
      label: "Featured Only",
    });
  }
  if (state.filters.minPrice !== "" || state.filters.maxPrice !== "") {
    const min = state.filters.minPrice;
    const max = state.filters.maxPrice;
    const label =
      min && max
        ? `Price: ₹${min} – ₹${max}`
        : min
          ? `Price: ₹${min}+`
          : `Price: Up to ₹${max}`;
    chips.push({ key: "price", label });
  }

  if (!chips.length) {
    chipsEl.hidden = true;
    chipsEl.innerHTML = "";
    return;
  }

  chipsEl.hidden = false;
  chipsEl.innerHTML = chips
    .map(
      (chip) => `
      <button type="button" class="filter-chip" data-clear-chip="${chip.key}" aria-label="Remove filter ${escapeHtml(chip.label)}">
        <span>${escapeHtml(chip.label)}</span>
        <span aria-hidden="true">&times;</span>
      </button>
    `
    )
    .join("");
}

function canAppendGrid(visible) {
  if (
    state.renderedSkus.length === 0 ||
    visible.length <= state.renderedSkus.length
  ) {
    return false;
  }
  for (let i = 0; i < state.renderedSkus.length; i++) {
    if (visible[i].sku !== state.renderedSkus[i]) return false;
  }
  return true;
}

function renderCatalogue() {
  const gridEl = document.getElementById("catalogue-grid");
  const countEl = document.getElementById("results-count");
  const paginationEl = document.getElementById("pagination-bar");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const pageStatusEl = document.getElementById("pagination-status");

  updateCategorySelectionUi();
  renderActiveFilterChips();

  if (!gridEl) return;

  if (!state.allProducts.length) {
    state.renderedSkus = [];
    if (countEl) countEl.textContent = "0 products available";
    if (paginationEl) paginationEl.hidden = true;
    gridEl.innerHTML = `
      <div class="state-box state-box--full">
        <h2 class="state-box__title">No published products yet</h2>
        <p class="state-box__text">The product catalogue is currently empty. Check back soon or contact Nelco Radio directly.</p>
      </div>
    `;
    return;
  }

  const filtered = getFilteredProducts();
  const visible = filtered.slice(0, state.visibleCount);

  if (countEl) {
    countEl.textContent = `Showing ${visible.length} of ${filtered.length} matching ${
      filtered.length === 1 ? "product" : "products"
    }`;
  }

  if (!filtered.length) {
    state.renderedSkus = [];
    if (paginationEl) paginationEl.hidden = true;
    gridEl.innerHTML = `
      <div class="state-box state-box--full">
        <h2 class="state-box__title">No matching components found</h2>
        <p class="state-box__text">
          Try clearing your filters or searching with another component name or SKU (e.g. <code>ESP32</code> or <code>NR-DRV</code>).
        </p>
        <button type="button" class="btn btn--primary" id="empty-reset-btn">Clear All Filters</button>
      </div>
    `;
    const emptyReset = document.getElementById("empty-reset-btn");
    if (emptyReset) {
      emptyReset.addEventListener("click", resetAllFilters);
    }
    return;
  }

  if (canAppendGrid(visible)) {
    const newSlice = visible.slice(state.renderedSkus.length);
    const fragmentHost = document.createElement("div");
    fragmentHost.innerHTML = newSlice
      .map((p) =>
        renderProductCardHtml(p, { eager: false, showFeaturedBadge: true })
      )
      .join("");
    attachImageFallbacks(fragmentHost);
    const frag = document.createDocumentFragment();
    while (fragmentHost.firstElementChild) {
      frag.appendChild(fragmentHost.firstElementChild);
    }
    gridEl.appendChild(frag);
  } else {
    renderProductGrid(gridEl, visible, {
      eagerCount: 4,
      showFeaturedBadge: true,
    });
  }
  state.renderedSkus = visible.map((p) => p.sku);

  if (paginationEl && loadMoreBtn && pageStatusEl) {
    const remaining = filtered.length - visible.length;
    if (remaining > 0) {
      paginationEl.hidden = false;
      pageStatusEl.textContent = `Viewing ${visible.length} of ${filtered.length} products`;
      loadMoreBtn.textContent = `Load More (${Math.min(remaining, state.pageSize)} more)`;
      loadMoreBtn.hidden = false;
    } else {
      paginationEl.hidden = filtered.length <= state.pageSize;
      pageStatusEl.textContent = `All ${filtered.length} matching products shown`;
      loadMoreBtn.hidden = true;
    }
  }
}

function applyControlsFromState() {
  const searchInput = document.getElementById("filter-search");
  const categorySelect = document.getElementById("filter-category");
  const stockSelect = document.getElementById("filter-stock");
  const featuredCheckbox = document.getElementById("filter-featured");
  const minPriceInput = document.getElementById("filter-min-price");
  const maxPriceInput = document.getElementById("filter-max-price");
  const sortSelect = document.getElementById("filter-sort");
  const headerSearchInput = document.getElementById("header-search-input");
  const headerCatSelect = document.getElementById("header-search-category");

  if (searchInput) searchInput.value = state.filters.q;
  if (categorySelect) categorySelect.value = state.filters.category;
  if (stockSelect) stockSelect.value = state.filters.stock;
  if (featuredCheckbox) featuredCheckbox.checked = Boolean(state.filters.featured);
  if (minPriceInput) minPriceInput.value = state.filters.minPrice;
  if (maxPriceInput) maxPriceInput.value = state.filters.maxPrice;
  if (sortSelect) sortSelect.value = state.filters.sort;
  if (headerSearchInput) headerSearchInput.value = state.filters.q;
  if (headerCatSelect) headerCatSelect.value = state.filters.category;
}

function resetAllFilters() {
  state.filters = {
    q: "",
    category: "all",
    stock: "all",
    featured: false,
    minPrice: "",
    maxPrice: "",
    sort: "recent",
  };
  state.visibleCount = state.pageSize;
  applyControlsFromState();
  syncFiltersToUrl(true);
  renderCatalogue();
}

function saveScrollSnapshot() {
  try {
    sessionStorage.setItem(
      SCROLL_STATE_KEY,
      JSON.stringify({
        search: window.location.search,
        scrollY: Math.max(0, Math.round(window.scrollY)),
        visibleCount: state.visibleCount,
      })
    );
  } catch {
    // Ignore storage quota / private mode blocks
  }
}

function getSavedScrollSnapshot() {
  try {
    const raw = sessionStorage.getItem(SCROLL_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.search === window.location.search) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function bindFilterControls() {
  const searchInput = document.getElementById("filter-search");
  const categorySelect = document.getElementById("filter-category");
  const stockSelect = document.getElementById("filter-stock");
  const featuredCheckbox = document.getElementById("filter-featured");
  const minPriceInput = document.getElementById("filter-min-price");
  const maxPriceInput = document.getElementById("filter-max-price");
  const sortSelect = document.getElementById("filter-sort");
  const clearBtn = document.getElementById("clear-filters-btn");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const mobileToggle = document.getElementById("mobile-filter-toggle");
  const sidebar = document.getElementById("filter-sidebar");
  const chipsEl = document.getElementById("active-filter-chips");
  const gridEl = document.getElementById("catalogue-grid");

  if (mobileToggle && sidebar) {
    mobileToggle.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      mobileToggle.setAttribute("aria-expanded", String(open));
    });
  }

  let searchTimer = null;
  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      const val = event.target.value.trim();
      searchTimer = setTimeout(() => {
        state.filters.q = val;
        state.visibleCount = state.pageSize;
        syncFiltersToUrl(false);
        renderCatalogue();
      }, 150);
    });
  }

  let priceTimer = null;
  const onPriceChange = (push) => {
    clearTimeout(priceTimer);
    const updatePrice = () => {
      state.filters.minPrice = sanitizePriceFilter(minPriceInput?.value);
      state.filters.maxPrice = sanitizePriceFilter(maxPriceInput?.value);
      state.visibleCount = state.pageSize;
      syncFiltersToUrl(push);
      renderCatalogue();
    };
    if (push) {
      updatePrice();
    } else {
      priceTimer = setTimeout(updatePrice, 180);
    }
  };

  if (minPriceInput) {
    minPriceInput.addEventListener("input", () => onPriceChange(false));
    minPriceInput.addEventListener("change", () => onPriceChange(true));
  }
  if (maxPriceInput) {
    maxPriceInput.addEventListener("input", () => onPriceChange(false));
    maxPriceInput.addEventListener("change", () => onPriceChange(true));
  }

  if (categorySelect) {
    categorySelect.addEventListener("change", (event) => {
      state.filters.category = event.target.value;
      state.visibleCount = state.pageSize;
      syncFiltersToUrl(true);
      renderCatalogue();
    });
  }

  if (stockSelect) {
    stockSelect.addEventListener("change", (event) => {
      state.filters.stock = event.target.value;
      state.visibleCount = state.pageSize;
      syncFiltersToUrl(true);
      renderCatalogue();
    });
  }

  if (featuredCheckbox) {
    featuredCheckbox.addEventListener("change", (event) => {
      state.filters.featured = Boolean(event.target.checked);
      state.visibleCount = state.pageSize;
      syncFiltersToUrl(true);
      renderCatalogue();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      state.filters.sort = event.target.value;
      syncFiltersToUrl(true);
      renderCatalogue();
    });
  }

  if (chipsEl) {
    chipsEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-clear-chip]");
      if (!btn) return;
      const key = btn.getAttribute("data-clear-chip");
      if (key === "q") state.filters.q = "";
      if (key === "category") state.filters.category = "all";
      if (key === "stock") state.filters.stock = "all";
      if (key === "featured") state.filters.featured = false;
      if (key === "price") {
        state.filters.minPrice = "";
        state.filters.maxPrice = "";
      }
      state.visibleCount = state.pageSize;
      applyControlsFromState();
      syncFiltersToUrl(true);
      renderCatalogue();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", resetAllFilters);
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", () => {
      state.visibleCount += state.pageSize;
      renderCatalogue();
    });
  }

  if (gridEl) {
    gridEl.addEventListener("click", (event) => {
      if (event.target.closest("a.product-card")) {
        saveScrollSnapshot();
      }
    });
  }

  window.addEventListener("popstate", () => {
    readFiltersFromUrl();
    state.visibleCount = state.pageSize;
    applyControlsFromState();
    renderCatalogue();
  });

  window.addEventListener("pagehide", saveScrollSnapshot);
}

async function loadCatalogueData(forceRefresh = false) {
  const gridEl = document.getElementById("catalogue-grid");
  const categorySelect = document.getElementById("filter-category");

  try {
    const [categories, products] = !forceRefresh
      ? await initialDataPromise
      : await Promise.all([
          getCategories(true),
          getPublishedProducts(true),
        ]);

    state.categories = categories;
    state.categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    state.allProducts = products;

    if (categorySelect) {
      categorySelect.innerHTML = [
        `<option value="all">All Categories</option>`,
        ...categories.map(
          (cat) =>
            `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`
        ),
      ].join("");

      if (
        state.filters.category !== "all" &&
        !state.categoryMap.has(state.filters.category)
      ) {
        state.filters.category = "all";
      }
    }

    buildCategoryChipsOnce();
    buildSidebarCategoriesOnce();

    const saved = getSavedScrollSnapshot();
    const navEntry = performance.getEntriesByType?.("navigation")?.[0];
    const isBackReturn =
      navEntry?.type === "back_forward" ||
      document.referrer.includes("product.html");

    if (saved && isBackReturn && saved.visibleCount > state.visibleCount) {
      state.visibleCount = saved.visibleCount;
    }

    applyControlsFromState();
    renderCatalogue();

    if (saved && isBackReturn && saved.scrollY > 0) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: saved.scrollY, behavior: "instant" });
      });
    }
  } catch (error) {
    console.error("Failed to load product catalogue:", error);
    if (gridEl) {
      gridEl.innerHTML = `
        <div class="state-box state-box--full" role="alert">
          <h2 class="state-box__title">Could not load products</h2>
          <p class="state-box__text">An error occurred while reading the product catalogue. Please try again.</p>
          <button type="button" class="btn btn--primary" id="catalogue-retry-btn">Retry</button>
        </div>
      `;
      const retryBtn = document.getElementById("catalogue-retry-btn");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => loadCatalogueData(true), {
          once: true,
        });
      }
    }
  }
}

async function initCataloguePage() {
  initSharedChrome();
  let settings = getPublicSettings();
  try {
    settings = await loadPublicSettings();
  } catch (err) {
    console.error("Failed to load public store settings:", err);
  }
  state.pageSize = settings.productsPerPage || 8;
  state.visibleCount = state.pageSize;

  readFiltersFromUrl();
  bindFilterControls();
  await loadCatalogueData(false);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCataloguePage);
} else {
  initCataloguePage();
}

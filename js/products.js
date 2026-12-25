/**
 * Nelco Radio — Product Catalogue Controller (products.html)
 *
 * Implements horizontally scrollable category chips (Catalogue page only),
 * desktop sidebar category list, active filter chips, search by name or SKU,
 * stock availability filter, price & recent sorting, clear filters, and Load More.
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
} from "./data-service.js";
import { initSharedChrome, renderProductGrid } from "./components.js";
import { escapeHtml } from "./utils.js";

const state = {
  allProducts: [],
  categories: [],
  categoryMap: new Map(),
  pageSize: 8,
  visibleCount: 8,
  filters: {
    q: "",
    category: "all",
    stock: "all",
    sort: "recent",
  },
};

function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.filters.q = (params.get("q") || "").trim();
  state.filters.category = params.get("category") || "all";
  state.filters.stock = params.get("stock") || "all";
  state.filters.sort = params.get("sort") || "recent";
}

function syncFiltersToUrl() {
  const params = new URLSearchParams();
  if (state.filters.q) params.set("q", state.filters.q);
  if (state.filters.category !== "all") {
    params.set("category", state.filters.category);
  }
  if (state.filters.stock !== "all") params.set("stock", state.filters.stock);
  if (state.filters.sort !== "recent") params.set("sort", state.filters.sort);

  const query = params.toString();
  const nextUrl = query ? `products.html?${query}` : "products.html";
  window.history.replaceState(null, "", nextUrl);
}

function getFilteredProducts() {
  const searchLower = state.filters.q.toLowerCase();

  const filtered = state.allProducts.filter((product) => {
    if (searchLower) {
      const nameMatch = product.name.toLowerCase().includes(searchLower);
      const skuMatch = product.sku.toLowerCase().includes(searchLower);
      if (!nameMatch && !skuMatch) return false;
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
    return Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0);
  });

  return filtered;
}

function renderCategoryChips() {
  const chipsContainer = document.getElementById("catalogue-category-chips");
  if (!chipsContainer) return;

  const chips = [
    `<button type="button" class="dept-pill${
      state.filters.category === "all" ? " is-active" : ""
    }" data-cat-chip="all" aria-pressed="${
      state.filters.category === "all" ? "true" : "false"
    }">All Categories</button>`,
    ...state.categories.map((cat) => {
      const active = state.filters.category === cat.id;
      return `<button type="button" class="dept-pill${
        active ? " is-active" : ""
      }" data-cat-chip="${escapeHtml(cat.id)}" aria-pressed="${
        active ? "true" : "false"
      }">${escapeHtml(cat.name)}</button>`;
    }),
  ];

  chipsContainer.innerHTML = chips.join("");
  chipsContainer.querySelectorAll("[data-cat-chip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filters.category = btn.getAttribute("data-cat-chip") || "all";
      state.visibleCount = state.pageSize;
      applyControlsFromState();
      syncFiltersToUrl();
      renderCatalogue();
    });
  });
}

function renderSidebarCategories() {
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
        aria-pressed="${state.filters.category === "all" ? "true" : "false"}"
      >
        <span>All Categories</span>
        <span class="cat-filter-btn__count">${state.allProducts.length}</span>
      </button>
    `,
    ...state.categories.map((cat) => {
      const active = state.filters.category === cat.id;
      const count = counts.get(cat.id) || 0;
      return `
        <button
          type="button"
          class="cat-filter-btn"
          data-cat-id="${escapeHtml(cat.id)}"
          aria-pressed="${active ? "true" : "false"}"
        >
          <span>${escapeHtml(cat.name)}</span>
          <span class="cat-filter-btn__count">${count}</span>
        </button>
      `;
    }),
  ];

  listEl.innerHTML = buttons.join("");

  listEl.querySelectorAll("[data-cat-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filters.category = btn.getAttribute("data-cat-id") || "all";
      state.visibleCount = state.pageSize;
      applyControlsFromState();
      syncFiltersToUrl();
      renderCatalogue();
    });
  });
}

function renderActiveFilterChips() {
  const chipsEl = document.getElementById("active-filter-chips");
  if (!chipsEl) return;

  const chips = [];
  if (state.filters.q) {
    chips.push({
      key: "q",
      label: `Search: "${state.filters.q}"`,
    });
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

  chipsEl.querySelectorAll("[data-clear-chip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-clear-chip");
      if (key === "q") state.filters.q = "";
      if (key === "category") state.filters.category = "all";
      if (key === "stock") state.filters.stock = "all";
      state.visibleCount = state.pageSize;
      applyControlsFromState();
      syncFiltersToUrl();
      renderCatalogue();
    });
  });
}

function renderCatalogue() {
  const gridEl = document.getElementById("catalogue-grid");
  const countEl = document.getElementById("results-count");
  const paginationEl = document.getElementById("pagination-bar");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const pageStatusEl = document.getElementById("pagination-status");

  renderCategoryChips();
  renderSidebarCategories();
  renderActiveFilterChips();

  if (!gridEl) return;

  if (!state.allProducts.length) {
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

  renderProductGrid(gridEl, visible);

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
  const sortSelect = document.getElementById("filter-sort");
  const headerSearchInput = document.getElementById("header-search-input");
  const headerCatSelect = document.getElementById("header-search-category");

  if (searchInput) searchInput.value = state.filters.q;
  if (categorySelect) categorySelect.value = state.filters.category;
  if (stockSelect) stockSelect.value = state.filters.stock;
  if (sortSelect) sortSelect.value = state.filters.sort;
  if (headerSearchInput) headerSearchInput.value = state.filters.q;
  if (headerCatSelect) headerCatSelect.value = state.filters.category;
}

function resetAllFilters() {
  state.filters = {
    q: "",
    category: "all",
    stock: "all",
    sort: "recent",
  };
  state.visibleCount = state.pageSize;
  applyControlsFromState();
  syncFiltersToUrl();
  renderCatalogue();
}

function bindFilterControls() {
  const searchInput = document.getElementById("filter-search");
  const categorySelect = document.getElementById("filter-category");
  const stockSelect = document.getElementById("filter-stock");
  const sortSelect = document.getElementById("filter-sort");
  const clearBtn = document.getElementById("clear-filters-btn");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const mobileToggle = document.getElementById("mobile-filter-toggle");
  const sidebar = document.getElementById("filter-sidebar");

  if (mobileToggle && sidebar) {
    mobileToggle.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      mobileToggle.setAttribute("aria-expanded", String(open));
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      state.filters.q = event.target.value.trim();
      state.visibleCount = state.pageSize;
      syncFiltersToUrl();
      renderCatalogue();
    });
  }

  if (categorySelect) {
    categorySelect.addEventListener("change", (event) => {
      state.filters.category = event.target.value;
      state.visibleCount = state.pageSize;
      syncFiltersToUrl();
      renderCatalogue();
    });
  }

  if (stockSelect) {
    stockSelect.addEventListener("change", (event) => {
      state.filters.stock = event.target.value;
      state.visibleCount = state.pageSize;
      syncFiltersToUrl();
      renderCatalogue();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      state.filters.sort = event.target.value;
      syncFiltersToUrl();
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
}

async function initCataloguePage() {
  initSharedChrome();
  const settings = getPublicSettings();
  state.pageSize = settings.productsPerPage || 8;
  state.visibleCount = state.pageSize;

  readFiltersFromUrl();

  const gridEl = document.getElementById("catalogue-grid");
  const categorySelect = document.getElementById("filter-category");

  try {
    const [categories, products] = await Promise.all([
      getCategories(),
      getPublishedProducts(),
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

    applyControlsFromState();
    bindFilterControls();
    renderCatalogue();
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
        retryBtn.addEventListener("click", () => window.location.reload());
      }
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCataloguePage);
} else {
  initCataloguePage();
}

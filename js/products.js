/**
 * Nelco Radio — Product Catalogue Controller (products.html)
 *
 * Implements combined search (name & SKU), category filter, stock filter
 * (all / in-stock / out-of-stock), sorting (recent / price asc / price desc),
 * clear filters, URL parameter sync, and Load More pagination.
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
} from "./data-service.js";
import {
  initSharedChrome,
  renderDeliverySection,
  renderProductCardHtml,
} from "./components.js";
import { escapeHtml } from "./utils.js";

const state = {
  allProducts: [],
  categories: [],
  categoryMap: new Map(),
  lowStockThreshold: 5,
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
  if (state.filters.category !== "all")
    params.set("category", state.filters.category);
  if (state.filters.stock !== "all") params.set("stock", state.filters.stock);
  if (state.filters.sort !== "recent") params.set("sort", state.filters.sort);

  const query = params.toString();
  const nextUrl = query ? `products.html?${query}` : "products.html";
  window.history.replaceState(null, "", nextUrl);
}

function getFilteredProducts() {
  const searchLower = state.filters.q.toLowerCase();

  const filtered = state.allProducts.filter((product) => {
    // 1. Search by product name OR SKU
    if (searchLower) {
      const nameMatch = product.name.toLowerCase().includes(searchLower);
      const skuMatch = product.sku.toLowerCase().includes(searchLower);
      if (!nameMatch && !skuMatch) return false;
    }

    // 2. Category filter
    if (
      state.filters.category !== "all" &&
      product.categoryId !== state.filters.category
    ) {
      return false;
    }

    // 3. Stock filter (derived from stockQuantity)
    if (state.filters.stock === "in-stock" && product.stockQuantity <= 0) {
      return false;
    }
    if (state.filters.stock === "out-of-stock" && product.stockQuantity > 0) {
      return false;
    }

    return true;
  });

  // 4. Sorting
  filtered.sort((a, b) => {
    if (state.filters.sort === "price-asc") {
      return a.price - b.price;
    }
    if (state.filters.sort === "price-desc") {
      return b.price - a.price;
    }
    // Default: recently added
    return Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0);
  });

  return filtered;
}

function renderCatalogue() {
  const gridEl = document.getElementById("catalogue-grid");
  const countEl = document.getElementById("results-count");
  const paginationEl = document.getElementById("pagination-bar");
  const loadMoreBtn = document.getElementById("load-more-btn");
  const pageStatusEl = document.getElementById("pagination-status");

  if (!gridEl) return;

  if (!state.allProducts.length) {
    if (countEl) countEl.textContent = "0 products available";
    if (paginationEl) paginationEl.hidden = true;
    gridEl.innerHTML = `
      <div class="state-box" style="grid-column: 1 / -1;">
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
      <div class="state-box" style="grid-column: 1 / -1;">
        <h2 class="state-box__title">No matching components found</h2>
        <p class="state-box__text">
          Try clearing your filters or searching with another component name or SKU (e.g. <code>ESP32</code> or <code>NR-SEN</code>).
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

  gridEl.innerHTML = visible
    .map((p) =>
      renderProductCardHtml(p, state.categoryMap, state.lowStockThreshold)
    )
    .join("");

  if (paginationEl && loadMoreBtn && pageStatusEl) {
    const remaining = filtered.length - visible.length;
    if (remaining > 0) {
      paginationEl.hidden = false;
      pageStatusEl.textContent = `Viewing ${visible.length} of ${filtered.length} products`;
      loadMoreBtn.textContent = `Load More (${Math.min(remaining, state.pageSize)} more)`;
    } else {
      paginationEl.hidden = filtered.length <= state.pageSize;
      pageStatusEl.textContent = `All ${filtered.length} matching products shown`;
      loadMoreBtn.hidden = true;
    }
    if (remaining > 0) {
      loadMoreBtn.hidden = false;
    }
  }
}

function applyControlsFromState() {
  const searchInput = document.getElementById("filter-search");
  const categorySelect = document.getElementById("filter-category");
  const stockSelect = document.getElementById("filter-stock");
  const sortSelect = document.getElementById("filter-sort");

  if (searchInput) searchInput.value = state.filters.q;
  if (categorySelect) categorySelect.value = state.filters.category;
  if (stockSelect) stockSelect.value = state.filters.stock;
  if (sortSelect) sortSelect.value = state.filters.sort;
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
  state.lowStockThreshold = settings.lowStockThreshold;
  state.pageSize = settings.productsPerPage || 8;
  state.visibleCount = state.pageSize;

  renderDeliverySection(document.getElementById("delivery-section"), settings);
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
      const optionsHtml = [
        `<option value="all">All Categories</option>`,
        ...categories.map(
          (cat) =>
            `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`
        ),
      ].join("");
      categorySelect.innerHTML = optionsHtml;

      // Guard against unknown ?category= value in URL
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
        <div class="state-box" role="alert" style="grid-column: 1 / -1;">
          <h2 class="state-box__title">Could not load products</h2>
          <p class="state-box__text">An error occurred while reading the product catalogue. Please try again.</p>
          <button type="button" class="btn btn--primary" onclick="window.location.reload()">Retry</button>
        </div>
      `;
    }
  }
}

document.addEventListener("DOMContentLoaded", initCataloguePage);

/**
 * Nelco Radio — Home Page Controller (Phase 1)
 *
 * Strictly renders the requested Home page sections:
 * 1. Header (managed in HTML + initSharedChrome)
 * 2. Small hero section
 * 3. Category grid (8 categories, clickable)
 * 4. Four featured products
 * 5. Four new arrivals (newest by publication date, avoiding overlap with featured)
 * 6. Compact address and contact block
 * 7. Footer
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
} from "./data-service.js";
import {
  initSharedChrome,
  renderProductGrid,
  renderShopContactSummary,
} from "./components.js";
import { escapeHtml, getIconSvg } from "./utils.js";

function renderCategories(categories, products) {
  const grid = document.getElementById("home-categories-grid");
  if (!grid) return;

  const counts = new Map();
  for (const prod of products) {
    counts.set(prod.categoryId, (counts.get(prod.categoryId) || 0) + 1);
  }

  grid.innerHTML = categories
    .map((cat) => {
      const count = counts.get(cat.id) || 0;
      return `
        <a class="category-card" href="products.html?category=${encodeURIComponent(cat.id)}">
          <span class="category-card__icon">${getIconSvg(cat.icon)}</span>
          <div class="category-card__body">
            <h3 class="category-card__name">${escapeHtml(cat.name)}</h3>
            <p class="category-card__count">${count} ${count === 1 ? "item" : "items"}</p>
          </div>
        </a>
      `;
    })
    .join("");
}

function renderFeaturedAndArrivals(products) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const arrivalsGrid = document.getElementById("new-arrivals-grid");

  const featuredFour = products.filter((p) => p.featured === true).slice(0, 4);
  const featuredSkus = new Set(featuredFour.map((p) => p.sku));

  if (featuredGrid) {
    if (!featuredFour.length) {
      featuredGrid.innerHTML = `<div class="state-box state-box--full"><p class="state-box__text">No featured products configured yet.</p></div>`;
    } else {
      renderProductGrid(featuredGrid, featuredFour);
    }
  }

  if (arrivalsGrid) {
    const sortedByNewest = [...products].sort(
      (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
    );
    const nonDuplicate = sortedByNewest.filter((p) => !featuredSkus.has(p.sku));
    const arrivalsFour =
      nonDuplicate.length >= 4
        ? nonDuplicate.slice(0, 4)
        : sortedByNewest.slice(0, 4);

    if (!arrivalsFour.length) {
      arrivalsGrid.innerHTML = `<div class="state-box state-box--full"><p class="state-box__text">No products available yet.</p></div>`;
    } else {
      renderProductGrid(arrivalsGrid, arrivalsFour);
    }
  }
}

async function initHomepage() {
  initSharedChrome();
  const settings = getPublicSettings();

  renderShopContactSummary(
    document.getElementById("home-contact-summary"),
    settings,
    { compact: true }
  );

  try {
    const [categories, products] = await Promise.all([
      getCategories(),
      getPublishedProducts(),
    ]);

    renderCategories(categories, products);
    renderFeaturedAndArrivals(products);
  } catch (error) {
    console.error("Failed to load homepage data:", error);
    const featuredGrid = document.getElementById("featured-products-grid");
    const arrivalsGrid = document.getElementById("new-arrivals-grid");
    const errorHtml = `
      <div class="state-box state-box--full" role="alert">
        <h3 class="state-box__title">Unable to load catalogue data</h3>
        <p class="state-box__text">Please refresh the page or check that local demo data is accessible.</p>
      </div>
    `;
    if (featuredGrid) featuredGrid.innerHTML = errorHtml;
    if (arrivalsGrid) arrivalsGrid.innerHTML = errorHtml;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHomepage);
} else {
  initHomepage();
}

/**
 * Nelco Radio — Home Page Controller (Stage 1)
 *
 * Renders the Homepage sections in clean order:
 * 1. Header & integrated Search
 * 2. Compact Hero section
 * 3. Category grid (enabled categories, clickable)
 * 4. Four Featured Products (published & with valid images only)
 * 5. Four New Arrivals (ordered by publishedAt, valid images only, non-overlapping)
 * 6. Compact Address & Verified Contact block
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

// Pre-start data fetches immediately while DOM finishes parsing
const initialDataPromise = Promise.all([
  getCategories(),
  getPublishedProducts(),
]);

function renderCategories(categories, products) {
  const grid = document.getElementById("home-categories-grid");
  if (!grid) return;

  if (!categories.length) {
    grid.innerHTML = `<div class="state-box state-box--full"><p class="state-box__text">No active product categories available yet.</p></div>`;
    return;
  }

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

function hasValidImage(product) {
  return (
    Array.isArray(product.images) &&
    product.images.length > 0 &&
    typeof product.images[0]?.url === "string" &&
    product.images[0].url.trim().length > 0
  );
}

function renderFeaturedAndArrivals(products) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const arrivalsGrid = document.getElementById("new-arrivals-grid");

  // Homepage Sections 5.1: only published products with valid product images qualify
  const imageBacked = products.filter(
    (p) => p.status === "published" && hasValidImage(p)
  );

  const featuredFour = imageBacked
    .filter((p) => p.featured === true)
    .slice(0, 4);
  const featuredSkus = new Set(featuredFour.map((p) => p.sku));

  if (featuredGrid) {
    if (!featuredFour.length) {
      featuredGrid.innerHTML = `<div class="state-box state-box--full"><p class="state-box__text">No featured products with verified photos are available yet.</p></div>`;
    } else {
      renderProductGrid(featuredGrid, featuredFour, { eagerCount: 4 });
    }
  }

  if (arrivalsGrid) {
    const sortedByPublishedAt = [...imageBacked].sort(
      (a, b) =>
        Date.parse(b.publishedAt || b.createdAt || 0) -
        Date.parse(a.publishedAt || a.createdAt || 0)
    );
    const nonDuplicate = sortedByPublishedAt.filter(
      (p) => !featuredSkus.has(p.sku)
    );
    const arrivalsFour = (
      nonDuplicate.length > 0 ? nonDuplicate : sortedByPublishedAt
    ).slice(0, 4);

    if (!arrivalsFour.length) {
      arrivalsGrid.innerHTML = `<div class="state-box state-box--full"><p class="state-box__text">No newly arrived products with verified photos are available yet.</p></div>`;
    } else {
      renderProductGrid(arrivalsGrid, arrivalsFour);
    }
  }
}

async function loadHomepageSections(usePrefetched = true) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const arrivalsGrid = document.getElementById("new-arrivals-grid");
  const categoriesGrid = document.getElementById("home-categories-grid");

  try {
    const [categories, products] = usePrefetched
      ? await initialDataPromise
      : await Promise.all([getCategories(), getPublishedProducts()]);

    renderCategories(categories, products);
    renderFeaturedAndArrivals(products);
  } catch (error) {
    console.error("Failed to load homepage data:", error);
    const errorHtml = `
      <div class="state-box state-box--full" role="alert">
        <h3 class="state-box__title">Unable to load storefront data</h3>
        <p class="state-box__text">We could not load products right now. Please try again.</p>
        <button type="button" class="btn btn--primary" data-home-retry>Retry</button>
      </div>
    `;
    if (categoriesGrid) {
      categoriesGrid.innerHTML = `<div class="state-box state-box--full" role="alert"><p class="state-box__text">Unable to load categories.</p></div>`;
    }
    if (featuredGrid) featuredGrid.innerHTML = errorHtml;
    if (arrivalsGrid) arrivalsGrid.innerHTML = errorHtml;

    document.querySelectorAll("[data-home-retry]").forEach((btn) => {
      btn.addEventListener("click", () => loadHomepageSections(false), {
        once: true,
      });
    });
  }
}

function initHomepage() {
  initSharedChrome();
  const settings = getPublicSettings();

  renderShopContactSummary(
    document.getElementById("home-contact-summary"),
    settings,
    { compact: true }
  );

  loadHomepageSections(true);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHomepage);
} else {
  initHomepage();
}

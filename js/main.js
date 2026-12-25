/**
 * Nelco Radio — Home Page Controller
 *
 * Renders the transformed Homepage sections:
 * 1. Header & integrated Search
 * 2. Cinematic Hero section (Browse Catalogue + Explore Categories)
 * 3. Category Showcase (matched category imagery where available + vector fallback)
 * 4. Four Featured Products (published & image-backed, SKU + Featured badge)
 * 5. Four New Arrivals (ordered by publishedAt, image-backed, non-overlapping)
 * 6. Why Nelco Radio (verified store information)
 * 7. Store Address & Verified Contact block
 * 8. Footer
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
  loadPublicSettings,
} from "./data-service.js";
import {
  initSharedChrome,
  renderProductGrid,
  renderShopContactSummary,
} from "./components.js";
import { initCinematicIntro } from "./intro.js";
import { attachImageFallbacks, escapeHtml, getIconSvg } from "./utils.js";

// Pre-start deduped data fetches immediately while DOM finishes parsing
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
      const visualHtml = cat.image
        ? `<div class="category-card__thumb">
            <img src="${escapeHtml(cat.image)}" alt="${escapeHtml(cat.name)}" width="96" height="96" loading="lazy" decoding="async" data-photo-fallback />
          </div>`
        : `<span class="category-card__icon">${getIconSvg(cat.icon)}</span>`;

      return `
        <a class="category-card" href="products.html?category=${encodeURIComponent(cat.id)}">
          ${visualHtml}
          <div class="category-card__body">
            <h3 class="category-card__name">${escapeHtml(cat.name)}</h3>
            <p class="category-card__count">${count} ${count === 1 ? "item" : "items"}</p>
          </div>
        </a>
      `;
    })
    .join("");

  attachImageFallbacks(grid);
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

  // Homepage Featured & New Arrivals strictly show published items with verified photos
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
      renderProductGrid(featuredGrid, featuredFour, {
        eagerCount: 4,
        showFeaturedBadge: true,
      });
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
      renderProductGrid(arrivalsGrid, arrivalsFour, {
        showFeaturedBadge: false,
      });
    }
  }
}

async function loadHomepageSections(forceRefresh = false) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const arrivalsGrid = document.getElementById("new-arrivals-grid");
  const categoriesGrid = document.getElementById("home-categories-grid");

  try {
    const [categories, products] = !forceRefresh
      ? await initialDataPromise
      : await Promise.all([
          getCategories(true),
          getPublishedProducts(true),
        ]);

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
      btn.addEventListener("click", () => loadHomepageSections(true), {
        once: true,
      });
    });
  }
}

async function initHomepage() {
  initCinematicIntro();
  initSharedChrome();

  const contactEl = document.getElementById("home-contact-summary");
  try {
    const settings = await loadPublicSettings();
    renderShopContactSummary(contactEl, settings, { compact: true });
  } catch (err) {
    console.error("Failed to load public store settings:", err);
    renderShopContactSummary(contactEl, getPublicSettings(), { compact: true });
  }

  loadHomepageSections(false);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHomepage);
} else {
  initHomepage();
}

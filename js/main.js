/**
 * Nelco Radio — Homepage Controller (Phase 1)
 *
 * Loads active announcements, categories, featured products, new arrivals,
 * delivery rules, and store location summary from local JSON demo data.
 */

import {
  getActiveAnnouncements,
  getCategories,
  getPublicSettings,
  getPublishedProducts,
} from "./data-service.js";
import {
  initSharedChrome,
  renderDeliverySection,
  renderProductCardHtml,
  renderShopContactSummary,
} from "./components.js";
import { escapeHtml, getIconSvg } from "./utils.js";

function renderAnnouncements(announcements) {
  const section = document.getElementById("announcements-section");
  const listEl = document.getElementById("announcements-list");
  if (!section || !listEl) return;

  if (!announcements.length) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  listEl.innerHTML = announcements
    .map(
      (item) => `
      <article class="announcement-card">
        <div class="announcement-card__content">
          <h2 class="announcement-card__title">
            <span class="badge badge--demo">DEMO</span>
            <span>${escapeHtml(item.title)}</span>
          </h2>
          <p class="announcement-card__message">${escapeHtml(item.message)}</p>
        </div>
        <a class="btn btn--ghost btn--sm" href="products.html">Browse Catalogue</a>
      </article>
    `
    )
    .join("");
}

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
            <p class="category-card__count">${count} demo ${count === 1 ? "item" : "items"}</p>
          </div>
        </a>
      `;
    })
    .join("");
}

function renderFeaturedAndArrivals(products, categoryMap, lowStockThreshold) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const arrivalsGrid = document.getElementById("new-arrivals-grid");

  if (featuredGrid) {
    const featured = products.filter((p) => p.featured === true).slice(0, 4);
    if (!featured.length) {
      featuredGrid.innerHTML = `<div class="state-box"><p class="state-box__text">No featured products configured yet.</p></div>`;
    } else {
      featuredGrid.innerHTML = featured
        .map((p) => renderProductCardHtml(p, categoryMap, lowStockThreshold))
        .join("");
    }
  }

  if (arrivalsGrid) {
    const arrivals = [...products]
      .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0))
      .slice(0, 4);

    if (!arrivals.length) {
      arrivalsGrid.innerHTML = `<div class="state-box"><p class="state-box__text">No products available yet.</p></div>`;
    } else {
      arrivalsGrid.innerHTML = arrivals
        .map((p) => renderProductCardHtml(p, categoryMap, lowStockThreshold))
        .join("");
    }
  }
}

async function initHomepage() {
  initSharedChrome();
  const settings = getPublicSettings();

  // Render delivery and contact sections immediately from default settings
  renderDeliverySection(document.getElementById("delivery-section"), settings);
  renderShopContactSummary(
    document.getElementById("home-contact-summary"),
    settings
  );

  try {
    const [categories, products, announcements] = await Promise.all([
      getCategories(),
      getPublishedProducts(),
      getActiveAnnouncements(),
    ]);

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

    renderAnnouncements(announcements);
    renderCategories(categories, products);
    renderFeaturedAndArrivals(
      products,
      categoryMap,
      settings.lowStockThreshold
    );
  } catch (error) {
    console.error("Failed to load homepage data:", error);
    const featuredGrid = document.getElementById("featured-products-grid");
    const arrivalsGrid = document.getElementById("new-arrivals-grid");
    const errorHtml = `
      <div class="state-box" role="alert">
        <h3 class="state-box__title">Unable to load catalogue data</h3>
        <p class="state-box__text">Please refresh the page or check that local demo JSON files are accessible.</p>
      </div>
    `;
    if (featuredGrid) featuredGrid.innerHTML = errorHtml;
    if (arrivalsGrid) arrivalsGrid.innerHTML = errorHtml;
  }
}

document.addEventListener("DOMContentLoaded", initHomepage);

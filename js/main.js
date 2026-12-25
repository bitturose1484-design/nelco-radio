/**
 * Nelco Radio — Homepage Controller (Phase 1)
 *
 * Renders active announcements, 8 component categories, interactive featured
 * department tabs, new arrivals by publication date, delivery info, and location summary.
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

function renderFeaturedWithTabs(products, categoryMap, lowStockThreshold) {
  const featuredGrid = document.getElementById("featured-products-grid");
  const tabsWrap = document.getElementById("featured-dept-tabs");
  if (!featuredGrid) return;

  const renderTabSlice = (group) => {
    let subset;
    if (group === "featured") {
      subset = products.filter((p) => p.featured === true);
    } else if (group === "boards") {
      subset = products.filter(
        (p) =>
          p.categoryId === "boards-microcontrollers" ||
          p.categoryId === "wireless-modules"
      );
    } else if (group === "sensors") {
      subset = products.filter((p) => p.categoryId === "sensors");
    } else if (group === "motors-power") {
      subset = products.filter(
        (p) =>
          p.categoryId === "motors-wheels" ||
          p.categoryId === "motor-drivers" ||
          p.categoryId === "batteries-power"
      );
    } else {
      subset = products.filter((p) => p.featured === true);
    }

    const slice = subset.slice(0, 4);
    if (!slice.length) {
      featuredGrid.innerHTML = `<div class="state-box" style="grid-column:1/-1;"><p class="state-box__text">No matching products in this group yet.</p></div>`;
      return;
    }
    featuredGrid.innerHTML = slice
      .map((p) => renderProductCardHtml(p, categoryMap, lowStockThreshold))
      .join("");
  };

  renderTabSlice("featured");

  if (tabsWrap) {
    const buttons = tabsWrap.querySelectorAll("[data-dept-tab]");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        buttons.forEach((b) => b.setAttribute("aria-selected", "false"));
        btn.setAttribute("aria-selected", "true");
        renderTabSlice(btn.getAttribute("data-dept-tab") || "featured");
      });
    });
  }
}

function renderArrivals(products, categoryMap, lowStockThreshold) {
  const arrivalsGrid = document.getElementById("new-arrivals-grid");
  if (!arrivalsGrid) return;

  const arrivals = [...products]
    .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0))
    .slice(0, 4);

  if (!arrivals.length) {
    arrivalsGrid.innerHTML = `<div class="state-box"><p class="state-box__text">No products available yet.</p></div>`;
    return;
  }

  arrivalsGrid.innerHTML = arrivals
    .map((p) => renderProductCardHtml(p, categoryMap, lowStockThreshold))
    .join("");
}

async function initHomepage() {
  initSharedChrome();
  const settings = getPublicSettings();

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
    renderFeaturedWithTabs(products, categoryMap, settings.lowStockThreshold);
    renderArrivals(products, categoryMap, settings.lowStockThreshold);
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

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHomepage);
} else {
  initHomepage();
}

/**
 * Nelco Radio — Shared UI Components & Retail Chrome Initializer
 *
 * Centralizes reusable rendering for retail product cards, delivery section visibility,
 * horizontal department quick-nav strip, header category search, mobile drawer,
 * and shop contact summary.
 */

import { getShopConfig } from "./config.js";
import { getCategories } from "./data-service.js";
import {
  buildProductUrl,
  deriveStockInfo,
  escapeHtml,
  formatINR,
  getIconSvg,
} from "./utils.js";
import { renderWhatsAppControlHtml } from "./whatsapp.js";

/**
 * Extracts a concise 1-line technical spec summary for retail product cards.
 * @param {object} product
 * @returns {string}
 */
function getSpecsSnippet(product) {
  if (!product.specifications || typeof product.specifications !== "object") {
    return "";
  }
  const entries = Object.entries(product.specifications).slice(0, 2);
  return entries.map(([k, v]) => `${k}: ${v}`).join(" • ");
}

/**
 * Returns the lowest bulk unit price if bulk tiers exist and discount below base price.
 * @param {object} product
 * @returns {number | null}
 */
function getLowestBulkPrice(product) {
  if (!Array.isArray(product.bulkPrices) || !product.bulkPrices.length) {
    return null;
  }
  const prices = product.bulkPrices
    .map((t) => Number(t.price))
    .filter((p) => Number.isFinite(p) && p > 0);
  if (!prices.length) return null;
  const lowest = Math.min(...prices);
  return lowest < Number(product.price) ? lowest : null;
}

/**
 * Renders a single retail-grade product card HTML string.
 * @param {object} product
 * @param {Map<string, string>} categoryMap
 * @param {number} lowStockThreshold
 * @returns {string}
 */
export function renderProductCardHtml(product, categoryMap, lowStockThreshold = 5) {
  const detailUrl = buildProductUrl(product.sku);
  const categoryName = categoryMap.get(product.categoryId) || "Component";
  const stock = deriveStockInfo(product.stockQuantity, lowStockThreshold);
  const primaryImage =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : { url: "assets/images/products/accessories.jpg", alt: product.name };

  const demoBadge = product.isDemo
    ? `<span class="badge badge--demo" title="Sample demonstration price and stock">DEMO</span>`
    : "";

  const specsLine = getSpecsSnippet(product);
  const lowestBulk = getLowestBulkPrice(product);

  return `
    <article class="product-card" data-sku="${escapeHtml(product.sku)}">
      <a class="product-card__media" href="${detailUrl}" aria-label="View details for ${escapeHtml(product.name)}">
        <img
          src="${escapeHtml(primaryImage.url)}"
          alt="${escapeHtml(primaryImage.alt || product.name)}"
          loading="lazy"
          decoding="async"
          width="400"
          height="300"
        />
        <span class="product-card__sku-tag">${escapeHtml(product.sku)}</span>
        <span class="product-card__stock-pin badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
      </a>
      <div class="product-card__body">
        <div class="product-card__badges">
          <span class="badge badge--category">${escapeHtml(categoryName)}</span>
          ${demoBadge}
        </div>
        <h3 class="product-card__title">
          <a href="${detailUrl}">${escapeHtml(product.name)}</a>
        </h3>
        ${
          specsLine
            ? `<p class="product-card__specs-line" title="${escapeHtml(specsLine)}">${escapeHtml(specsLine)}</p>`
            : ""
        }
        <div class="product-card__price-box">
          <span class="product-card__price">${formatINR(product.price)}</span>
          ${
            lowestBulk !== null
              ? `<span class="product-card__bulk-hint">Bulk from ${formatINR(lowestBulk)}</span>`
              : ""
          }
        </div>
        <div class="product-card__actions">
          <a class="btn btn--secondary btn--sm" href="${detailUrl}">View Details</a>
          ${renderWhatsAppControlHtml(product, {
            sizeClass: "btn--sm",
            label: "Enquire",
          })}
        </div>
      </div>
    </article>
  `;
}

/**
 * Renders or hides the delivery information section strictly based on settings.
 * Hides the entire section when deliveryEnabled is false.
 * @param {HTMLElement | null} sectionEl
 * @param {object} [configOverride]
 */
export function renderDeliverySection(sectionEl, configOverride) {
  if (!sectionEl) return;
  const config = configOverride || getShopConfig();

  if (!config.deliveryEnabled) {
    sectionEl.hidden = true;
    sectionEl.innerHTML = "";
    return;
  }

  sectionEl.hidden = false;
  const rulesText =
    config.deliveryRules && config.deliveryRules.trim()
      ? config.deliveryRules.trim()
      : "Delivery rules have not been configured by the store owner yet.";

  sectionEl.innerHTML = `
    <div class="container">
      <div class="panel delivery-banner">
        <div class="delivery-banner__body">
          <div class="detail-meta-row">
            <span class="section-eyebrow" style="margin-bottom:0;">Delivery &amp; Pickup Information</span>
            ${
              config.dataMode === "demo"
                ? '<span class="badge badge--demo">DEMO</span>'
                : ""
            }
          </div>
          <h2 class="section-title" style="margin-top:0.25rem;">Store Pickup &amp; Delivery Terms</h2>
          <p class="section-subtitle">${escapeHtml(rulesText)}</p>
        </div>
        <div>
          ${renderWhatsAppControlHtml(null, {
            label: "Confirm on WhatsApp",
          })}
        </div>
      </div>
    </div>
  `;
}

/**
 * Hydrates the horizontal department quick-nav strip and header search category dropdown.
 */
async function hydrateDepartmentBarAndSearch() {
  const deptNav = document.getElementById("dept-bar-list");
  const headerCatSelect = document.getElementById("header-search-category");

  if (!deptNav && !headerCatSelect) return;

  try {
    const categories = await getCategories();
    const activeCat = new URLSearchParams(window.location.search).get("category") || "all";

    if (deptNav) {
      const links = [
        `<a class="dept-pill${activeCat === "all" && window.location.pathname.endsWith("products.html") ? " is-active" : ""}" href="products.html">All Parts</a>`,
        ...categories.map(
          (cat) => `
          <a class="dept-pill${activeCat === cat.id ? " is-active" : ""}" href="products.html?category=${encodeURIComponent(cat.id)}">
            ${escapeHtml(cat.name)}
          </a>
        `
        ),
      ];
      deptNav.innerHTML = links.join("");
    }

    if (headerCatSelect) {
      headerCatSelect.innerHTML = [
        `<option value="all">All Categories</option>`,
        ...categories.map(
          (cat) =>
            `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`
        ),
      ].join("");

      const currentParams = new URLSearchParams(window.location.search);
      const urlQ = currentParams.get("q");
      const urlCat = currentParams.get("category");
      const headerInput = document.getElementById("header-search-input");
      if (headerInput && urlQ) headerInput.value = urlQ;
      if (urlCat && categories.some((c) => c.id === urlCat)) {
        headerCatSelect.value = urlCat;
      }
    }
  } catch {
    // Non-fatal fallback if offline
  }
}

/**
 * Initializes shared navigation toggle, header search redirect, department bar, and footer fields.
 */
export function initSharedChrome() {
  const config = getShopConfig();

  // Mobile navigation drawer toggle
  const navToggle = document.getElementById("nav-toggle");
  const siteNav = document.getElementById("site-nav");
  if (navToggle && siteNav) {
    const closeNav = () => {
      siteNav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    };

    navToggle.addEventListener("click", () => {
      const isOpen = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
        closeNav();
        navToggle.focus();
      }
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNav);
    });
  }

  // Header & Hero search form routing to products.html?q=...&category=...
  document.querySelectorAll("[data-search-redirect]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const input = form.querySelector("input[type='search'], input[name='q']");
      const catSelect = form.querySelector("select[name='category']");
      const query = input ? input.value.trim() : "";
      const category = catSelect ? catSelect.value : "all";

      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (category && category !== "all") params.set("category", category);

      const qs = params.toString();
      window.location.href = qs ? `products.html?${qs}` : "products.html";
    });
  });

  hydrateDepartmentBarAndSearch();

  // Hydrate footer dynamic values safely
  const yearEl = document.getElementById("footer-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const footerAddrEl = document.getElementById("footer-address");
  if (footerAddrEl) {
    footerAddrEl.textContent = config.address;
  }

  const footerPhoneEl = document.getElementById("footer-phone");
  if (footerPhoneEl) {
    footerPhoneEl.textContent = config.phone
      ? config.phone
      : "Phone: Not configured yet";
  }

  const footerHoursEl = document.getElementById("footer-hours");
  if (footerHoursEl) {
    footerHoursEl.textContent = config.openingHours
      ? config.openingHours
      : "Hours: Not configured yet";
  }
}

/**
 * Renders contact summary controls (Call, WhatsApp, Directions, Hours).
 * Disables buttons and displays clear placeholders when contact info is missing.
 * @param {HTMLElement | null} containerEl
 * @param {object} [configOverride]
 */
export function renderShopContactSummary(containerEl, configOverride) {
  if (!containerEl) return;
  const config = configOverride || getShopConfig();
  const hasPhone = Boolean(config.phone && config.phone.trim());
  const hasHours = Boolean(config.openingHours && config.openingHours.trim());
  const cleanTel = hasPhone ? config.phone.replace(/[^\d+]/g, "") : "";

  const callControl = hasPhone
    ? `<a class="btn btn--secondary" href="tel:${escapeHtml(cleanTel)}">${getIconSvg("phone")}<span>Call ${escapeHtml(config.phone)}</span></a>`
    : `<button type="button" class="btn btn--secondary" disabled aria-disabled="true" title="Shop phone number not configured yet">${getIconSvg("phone")}<span>Call (Not Configured)</span></button>`;

  const waControl = renderWhatsAppControlHtml(null, {
    label: config.whatsappNumber
      ? "Chat on WhatsApp"
      : "WhatsApp (Not Configured)",
  });

  containerEl.innerHTML = `
    <div class="info-list">
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("mapPin")}</span>
        <div>
          <div class="info-row__label">Store Address</div>
          <div class="info-row__value">${escapeHtml(config.shopName)}<br>${escapeHtml(config.address)}</div>
        </div>
      </div>
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("phone")}</span>
        <div>
          <div class="info-row__label">Phone Number</div>
          <div class="info-row__value">${
            hasPhone
              ? escapeHtml(config.phone)
              : '<span class="info-row__placeholder">Not configured yet (owner will add in Admin Panel)</span>'
          }</div>
        </div>
      </div>
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("clock")}</span>
        <div>
          <div class="info-row__label">Opening Hours</div>
          <div class="info-row__value">${
            hasHours
              ? escapeHtml(config.openingHours)
              : '<span class="info-row__placeholder">Opening hours not configured yet</span>'
          }</div>
        </div>
      </div>
    </div>
    <div class="hero-actions" style="margin-top:1.25rem; margin-bottom:0;">
      <a class="btn btn--primary" href="${escapeHtml(config.mapsLink)}" target="_blank" rel="noopener noreferrer">
        ${getIconSvg("mapPin")}
        <span>Get Directions</span>
      </a>
      ${callControl}
      ${waControl}
    </div>
  `;
}

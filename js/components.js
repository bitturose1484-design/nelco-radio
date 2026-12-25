/**
 * Nelco Radio — Shared UI Components & Retail Chrome Initializer
 *
 * Centralizes reusable rendering for clean retail product cards, delivery section
 * visibility, department quick-nav strip, header search, mobile drawer, and
 * contact card summary.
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
 * Renders a clean light-theme product card with large unobstructed image,
 * clear INR price, category, stock availability, and action buttons.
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
      </a>
      <div class="product-card__body">
        <div class="product-card__top-meta">
          <span class="product-card__cat">${escapeHtml(categoryName)}</span>
          ${demoBadge}
        </div>
        <h3 class="product-card__title">
          <a href="${detailUrl}">${escapeHtml(product.name)}</a>
        </h3>
        <div class="product-card__stock-row">
          <span class="badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
        </div>
        <div class="product-card__price-row">
          <span class="product-card__price">${formatINR(product.price)}</span>
          ${
            lowestBulk !== null
              ? `<span class="product-card__bulk-hint">Bulk ${formatINR(lowestBulk)}+</span>`
              : ""
          }
        </div>
        <div class="product-card__actions">
          <a class="btn btn--secondary btn--sm" href="${detailUrl}">View Details</a>
          ${renderWhatsAppControlHtml(product, {
            sizeClass: "btn--sm",
            label: "Enquire",
            disabledLabel: "Enquire",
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
      : "Delivery rules have not been added yet.";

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
          <h2 class="section-title" style="margin-top:0.2rem;">Store Pickup &amp; Delivery Terms</h2>
          <p class="section-subtitle">${escapeHtml(rulesText)}</p>
        </div>
        <div>
          ${renderWhatsAppControlHtml(null, {
            label: "Confirm on WhatsApp",
            disabledLabel: "WhatsApp (Not added yet)",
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
    const activeCat =
      new URLSearchParams(window.location.search).get("category") || "all";

    if (deptNav) {
      const links = [
        `<a class="dept-pill${
          activeCat === "all" && window.location.pathname.endsWith("products.html")
            ? " is-active"
            : ""
        }" href="products.html">All Parts</a>`,
        ...categories.map(
          (cat) => `
          <a class="dept-pill${
            activeCat === cat.id ? " is-active" : ""
          }" href="products.html?category=${encodeURIComponent(cat.id)}">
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
    // Non-fatal fallback
  }
}

/**
 * Initializes shared navigation toggle, header search redirect, department bar, and footer fields.
 */
export function initSharedChrome() {
  const config = getShopConfig();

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
      ? `Phone: ${config.phone}`
      : "Phone: Not added yet";
  }

  const footerHoursEl = document.getElementById("footer-hours");
  if (footerHoursEl) {
    footerHoursEl.textContent = config.openingHours
      ? `Hours: ${config.openingHours}`
      : "Hours: Not added yet";
  }
}

/**
 * Renders store contact summary controls (Address, Hours, Phone, WhatsApp, Directions).
 * Shows "Not added yet" and disables Call/WhatsApp buttons when numbers are missing.
 * @param {HTMLElement | null} containerEl
 * @param {object} [configOverride]
 */
export function renderShopContactSummary(containerEl, configOverride) {
  if (!containerEl) return;
  const config = configOverride || getShopConfig();
  const hasPhone = Boolean(config.phone && config.phone.trim());
  const hasWhatsApp = Boolean(
    config.whatsappNumber && config.whatsappNumber.trim()
  );
  const hasHours = Boolean(config.openingHours && config.openingHours.trim());
  const cleanTel = hasPhone ? config.phone.replace(/[^\d+]/g, "") : "";

  const callControl = hasPhone
    ? `<a class="btn btn--secondary" href="tel:${escapeHtml(cleanTel)}">${getIconSvg("phone")}<span>Call ${escapeHtml(config.phone)}</span></a>`
    : `<button type="button" class="btn btn--secondary" disabled aria-disabled="true" title="Phone number not added yet">${getIconSvg("phone")}<span>Call (Not added yet)</span></button>`;

  const waControl = renderWhatsAppControlHtml(null, {
    label: "WhatsApp",
    disabledLabel: "WhatsApp (Not added yet)",
  });

  containerEl.innerHTML = `
    <div class="info-list">
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("mapPin")}</span>
        <div>
          <div class="info-row__label">Address</div>
          <div class="info-row__value"><strong>${escapeHtml(config.shopName)}</strong><br>${escapeHtml(config.address)}</div>
        </div>
      </div>
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("clock")}</span>
        <div>
          <div class="info-row__label">Opening Hours</div>
          <div class="info-row__value">${
            hasHours
              ? escapeHtml(config.openingHours)
              : '<span class="info-row__placeholder">Not added yet</span>'
          }</div>
        </div>
      </div>
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("phone")}</span>
        <div>
          <div class="info-row__label">Phone</div>
          <div class="info-row__value">${
            hasPhone
              ? escapeHtml(config.phone)
              : '<span class="info-row__placeholder">Not added yet</span>'
          }</div>
        </div>
      </div>
      <div class="info-row">
        <span class="info-row__icon" style="color:var(--whatsapp-green);">${getIconSvg("whatsapp")}</span>
        <div>
          <div class="info-row__label">WhatsApp</div>
          <div class="info-row__value">${
            hasWhatsApp
              ? escapeHtml(config.whatsappNumber)
              : '<span class="info-row__placeholder">Not added yet</span>'
          }</div>
        </div>
      </div>
    </div>
    <div class="hero-actions" style="margin-top:1.15rem;">
      <a class="btn btn--primary" href="${escapeHtml(config.mapsLink)}" target="_blank" rel="noopener noreferrer">
        ${getIconSvg("mapPin")}
        <span>Directions</span>
      </a>
      ${callControl}
      ${waControl}
    </div>
  `;
}

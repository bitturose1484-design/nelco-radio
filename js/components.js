/**
 * Nelco Radio — Shared UI Components & Storefront Chrome
 *
 * Centralizes reusable rendering for minimal clickable product cards,
 * delivery section (Contact page only), header search & mobile menu,
 * store contact summary, and config-driven text hydration.
 */

import { getShopConfig } from "./config.js";
import { getCategories } from "./data-service.js";
import {
  attachImageFallbacks,
  buildProductUrl,
  deriveStockInfo,
  escapeHtml,
  formatINR,
  getIconSvg,
  renderPhotoPlaceholderHtml,
} from "./utils.js";
import { renderWhatsAppControlHtml } from "./whatsapp.js";

/**
 * Renders a minimal, fully clickable product card containing ONLY:
 * 1. Product image (or "Photo coming soon" placeholder)
 * 2. Product name (clamped to 2 lines)
 * 3. Price with a small "Demo" label
 * 4. Derived stock status ("In Stock" / "Out of Stock")
 *
 * @param {object} product
 * @returns {string}
 */
export function renderProductCardHtml(product) {
  const detailUrl = buildProductUrl(product.sku);
  const stock = deriveStockInfo(product.stockQuantity);
  const primaryImage =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : null;

  const mediaContent = primaryImage
    ? `<img
        src="${escapeHtml(primaryImage.url)}"
        alt="${escapeHtml(primaryImage.alt || product.name)}"
        loading="lazy"
        decoding="async"
        width="400"
        height="400"
        data-photo-fallback
      />`
    : renderPhotoPlaceholderHtml("Photo coming soon");

  const priceText = formatINR(product.price);
  const demoTag =
    product.isDemo && product.price !== null
      ? `<span class="badge badge--demo">Demo</span>`
      : "";

  return `
    <a class="product-card" href="${detailUrl}" data-sku="${escapeHtml(product.sku)}">
      <div class="product-card__media">
        ${mediaContent}
      </div>
      <div class="product-card__body">
        <h3 class="product-card__title">${escapeHtml(product.name)}</h3>
        <div class="product-card__price-row">
          <span class="product-card__price">${escapeHtml(priceText)}</span>
          ${demoTag}
        </div>
        <div class="product-card__stock-row">
          <span class="stock-badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
        </div>
      </div>
    </a>
  `;
}

/**
 * Renders a list of product cards into a grid container and binds image fallbacks.
 * @param {HTMLElement | null} gridEl
 * @param {Array<object>} products
 */
export function renderProductGrid(gridEl, products) {
  if (!gridEl) return;
  gridEl.innerHTML = products.map((p) => renderProductCardHtml(p)).join("");
  attachImageFallbacks(gridEl);
}

/**
 * Renders or hides the delivery information section on the Contact page.
 * Completely hides the section when deliveryEnabled is false.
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
      : "Delivery terms have not been added yet.";

  sectionEl.innerHTML = `
    <div class="container">
      <div class="panel delivery-banner">
        <div class="delivery-banner__body">
          <div class="detail-meta-row">
            <span class="section-eyebrow">Delivery Information</span>
            ${
              config.dataMode === "demo"
                ? '<span class="badge badge--demo">Demo</span>'
                : ""
            }
          </div>
          <h2 class="section-title">Store Pickup &amp; Delivery</h2>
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
 * Populates the header search category dropdown and keeps search inputs in sync with URL.
 */
async function hydrateHeaderSearch() {
  const headerCatSelect = document.getElementById("header-search-category");
  const headerInput = document.getElementById("header-search-input");

  const currentParams = new URLSearchParams(window.location.search);
  const urlQ = currentParams.get("q");
  const urlCat = currentParams.get("category");

  if (headerInput && urlQ) {
    headerInput.value = urlQ;
  }

  if (!headerCatSelect) return;

  try {
    const categories = await getCategories();
    headerCatSelect.innerHTML = [
      `<option value="all">All Categories</option>`,
      ...categories.map(
        (cat) =>
          `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`
      ),
    ].join("");

    if (urlCat && categories.some((c) => c.id === urlCat)) {
      headerCatSelect.value = urlCat;
    }
  } catch {
    // Keep default "All Categories" option if fetch fails
  }
}

/**
 * Initializes shared navigation toggle, header search redirect, and config-driven chrome text.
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

  // Search redirect from Header search bar -> products.html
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

  hydrateHeaderSearch();

  // Hydrate store details across shared elements from js/config.js
  document.querySelectorAll("[data-config-text]").forEach((el) => {
    const key = el.getAttribute("data-config-text");
    if (key && key in config && config[key]) {
      el.textContent = String(config[key]);
    }
  });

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
 * Renders store contact details (Address, Hours, Phone, WhatsApp, Directions).
 * Shows "Not added yet" and disables Call/WhatsApp buttons when numbers are missing.
 * @param {HTMLElement | null} containerEl
 * @param {object} [configOverride]
 * @param {{ compact?: boolean }} [options]
 */
export function renderShopContactSummary(
  containerEl,
  configOverride,
  options = {}
) {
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

  const contactPageLink = options.compact
    ? `<a class="btn btn--ghost" href="contact.html">Contact &amp; Map</a>`
    : "";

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
        <span class="info-row__icon info-row__icon--whatsapp">${getIconSvg("whatsapp")}</span>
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
    <div class="contact-actions">
      <a class="btn btn--primary" href="${escapeHtml(config.mapsLink)}" target="_blank" rel="noopener noreferrer">
        ${getIconSvg("mapPin")}
        <span>Directions</span>
      </a>
      ${callControl}
      ${waControl}
      ${contactPageLink}
    </div>
  `;
}

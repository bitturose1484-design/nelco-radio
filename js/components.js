/**
 * Nelco Radio — Shared UI Components & Chrome Initializer
 *
 * Centralizes reusable rendering for product cards, delivery section visibility,
 * mobile navigation drawer, header search, and shop contact placeholders.
 */

import { getShopConfig } from "./config.js";
import {
  buildProductUrl,
  deriveStockInfo,
  escapeHtml,
  formatINR,
  getIconSvg,
} from "./utils.js";
import { renderWhatsAppControlHtml } from "./whatsapp.js";

/**
 * Renders a single product card HTML string.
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
      </a>
      <div class="product-card__body">
        <div class="product-card__badges">
          <span class="badge badge--category">${escapeHtml(categoryName)}</span>
          ${demoBadge}
        </div>
        <h3 class="product-card__title">
          <a href="${detailUrl}">${escapeHtml(product.name)}</a>
        </h3>
        <div class="product-card__price-row">
          <span class="product-card__price">${formatINR(product.price)}</span>
          <span class="badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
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
 * Initializes shared navigation toggle, header search redirect, and footer fields.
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

  // Header & Hero search form routing to products.html?q=...
  document.querySelectorAll("[data-search-redirect]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const input = form.querySelector("input[type='search'], input[name='q']");
      const query = input ? input.value.trim() : "";
      const target = query
        ? `products.html?q=${encodeURIComponent(query)}`
        : "products.html";
      window.location.href = target;
    });
  });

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

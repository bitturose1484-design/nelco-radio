/**
 * Nelco Radio — Shared UI Components & Storefront Chrome
 *
 * Centralizes reusable rendering for premium product cards (image, SKU, title,
 * INR price + Demo/real marker, derived stock status, details cue, optional Featured badge),
 * delivery section (Contact only), header search & mobile menu, verified store contact
 * summary, footer categories/directions hydration, and config text hydration.
 */

import { getShopConfig, isDemoMode } from "./config.js";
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
 * Renders a clickable product card displaying:
 * - Product image (or "Photo coming soon" placeholder) & optional "Featured" badge
 * - Monospace SKU
 * - Product name (clamped to 2 lines)
 * - Price with Demo badge (when in demo mode)
 * - Quantity-derived stock badge & "Details" affordance
 *
 * @param {object} product
 * @param {{ eager?: boolean, showFeaturedBadge?: boolean }} [options]
 * @returns {string}
 */
export function renderProductCardHtml(product, options = {}) {
  const detailUrl = buildProductUrl(product.sku);
  const stock = deriveStockInfo(product.stockQuantity);
  const primaryImage =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : null;

  const loadingMode = options.eager ? "eager" : "lazy";
  const featuredTag =
    options.showFeaturedBadge && product.featured
      ? `<span class="product-card__featured-badge">Featured</span>`
      : "";

  const mediaContent = primaryImage
    ? `<img
        src="${escapeHtml(primaryImage.url)}"
        alt="${escapeHtml(primaryImage.alt || product.name)}"
        loading="${loadingMode}"
        decoding="async"
        width="640"
        height="480"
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
        ${featuredTag}
        ${mediaContent}
      </div>
      <div class="product-card__body">
        <span class="product-card__sku">${escapeHtml(product.sku)}</span>
        <h3 class="product-card__title">${escapeHtml(product.name)}</h3>
        <div class="product-card__price-row">
          <span class="product-card__price">${escapeHtml(priceText)}</span>
          ${demoTag}
        </div>
        <div class="product-card__footer">
          <span class="stock-badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
          <span class="product-card__cta" aria-hidden="true">Details &rarr;</span>
        </div>
      </div>
    </a>
  `;
}

/**
 * Renders a list of product cards into a grid container and binds image fallbacks.
 * @param {HTMLElement | null} gridEl
 * @param {Array<object>} products
 * @param {{ eagerCount?: number, showFeaturedBadge?: boolean }} [options]
 */
export function renderProductGrid(gridEl, products, options = {}) {
  if (!gridEl) return;
  const eagerCount = Number.isInteger(options.eagerCount) ? options.eagerCount : 0;
  const showFeaturedBadge = Boolean(options.showFeaturedBadge);
  gridEl.innerHTML = products
    .map((p, idx) =>
      renderProductCardHtml(p, {
        eager: idx < eagerCount,
        showFeaturedBadge,
      })
    )
    .join("");
  attachImageFallbacks(gridEl);
}

/**
 * Renders or hides the delivery information section on the Contact page.
 * Completely hides the section when deliveryEnabled is false or rules are empty.
 * @param {HTMLElement | null} sectionEl
 * @param {object} [configOverride]
 */
export function renderDeliverySection(sectionEl, configOverride) {
  if (!sectionEl) return;
  const config = configOverride || getShopConfig();

  if (
    !config.deliveryEnabled ||
    !config.deliveryRules ||
    !config.deliveryRules.trim()
  ) {
    sectionEl.hidden = true;
    sectionEl.innerHTML = "";
    return;
  }

  sectionEl.hidden = false;
  const rulesText = config.deliveryRules.trim();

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
            disabledLabel: "WhatsApp Unavailable",
          })}
        </div>
      </div>
    </div>
  `;
}

/**
 * Populates shared category controls (header dropdown + footer category links) in one deduped fetch.
 */
async function hydrateSharedCategories() {
  const headerCatSelect = document.getElementById("header-search-category");
  const headerInput = document.getElementById("header-search-input");
  const footerCatList = document.getElementById("footer-categories-list");

  const currentParams = new URLSearchParams(window.location.search);
  const urlQ = currentParams.get("q");
  const urlCat = currentParams.get("category");

  if (headerInput && urlQ) {
    headerInput.value = urlQ;
  }

  if (!headerCatSelect && !footerCatList) return;

  try {
    const categories = await getCategories();

    if (headerCatSelect) {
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
    }

    if (footerCatList) {
      footerCatList.innerHTML = categories
        .map(
          (cat) =>
            `<li><a href="products.html?category=${encodeURIComponent(
              cat.id
            )}">${escapeHtml(cat.name)}</a></li>`
        )
        .join("");
    }
  } catch {
    // Keep existing fallback markup if fetch fails
  }
}

/**
 * Initializes shared navigation toggle, header search redirect, footer links, and config-driven chrome text.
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

  hydrateSharedCategories();

  // Hydrate store details across shared elements from js/config.js
  document.querySelectorAll("[data-config-text]").forEach((el) => {
    const key = el.getAttribute("data-config-text");
    if (key && key in config && config[key]) {
      el.textContent = String(config[key]);
    }
  });

  const footerDirectionsEl = document.getElementById("footer-directions");
  if (footerDirectionsEl && config.mapsLink) {
    footerDirectionsEl.setAttribute("href", config.mapsLink);
  }

  const yearEl = document.getElementById("footer-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const footerAddrEl = document.getElementById("footer-address");
  if (footerAddrEl) {
    footerAddrEl.textContent = config.address;
  }

  // Hide unavailable footer contact fields rather than showing fabricated or placeholder text
  const footerPhoneEl = document.getElementById("footer-phone");
  if (footerPhoneEl) {
    if (config.phone && config.phone.trim()) {
      footerPhoneEl.textContent = `Phone: ${config.phone.trim()}`;
      footerPhoneEl.hidden = false;
    } else {
      footerPhoneEl.textContent = "";
      footerPhoneEl.hidden = true;
    }
  }

  const footerHoursEl = document.getElementById("footer-hours");
  if (footerHoursEl) {
    if (config.openingHours && config.openingHours.trim()) {
      footerHoursEl.textContent = `Hours: ${config.openingHours.trim()}`;
      footerHoursEl.hidden = false;
    } else {
      footerHoursEl.textContent = "";
      footerHoursEl.hidden = true;
    }
  }

  const demoActive = isDemoMode();
  document.querySelectorAll(".demo-strip").forEach((el) => {
    el.hidden = !demoActive;
  });
  const modeNoteEl = document.getElementById("footer-mode-note");
  if (modeNoteEl) {
    modeNoteEl.textContent = demoActive
      ? "INR (₹) Pricing • Demo catalogue mode active"
      : "INR (₹) Pricing • Nelco Radio, Dumka";
  }

  initScrollReveals();
}

/**
 * Lightweight single-fire reveal observer for [data-reveal] sections.
 * Leaves everything visible if reduced-motion is enabled or IntersectionObserver is unsupported.
 */
function initScrollReveals() {
  const revealNodes = document.querySelectorAll("[data-reveal]");
  if (!revealNodes.length) return;

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof window.IntersectionObserver !== "function") {
    revealNodes.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  document.documentElement.classList.add("nr-reveal-ready");
  const viewportHeight =
    window.innerHeight || document.documentElement.clientHeight || 800;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -24px 0px", threshold: 0.04 }
  );

  revealNodes.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < viewportHeight * 0.95) {
      el.classList.add("is-revealed");
    } else {
      observer.observe(el);
    }
  });
}

/**
 * Renders verified store contact details.
 * Hides unavailable phone/hours/WhatsApp rows rather than inventing values, while
 * keeping WhatsApp action safely disabled with an informative unavailable message.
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

  const hoursRow = hasHours
    ? `
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("clock")}</span>
        <div>
          <div class="info-row__label">Opening Hours</div>
          <div class="info-row__value">${escapeHtml(config.openingHours.trim())}</div>
        </div>
      </div>`
    : "";

  const phoneRow = hasPhone
    ? `
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("phone")}</span>
        <div>
          <div class="info-row__label">Phone</div>
          <div class="info-row__value">${escapeHtml(config.phone.trim())}</div>
        </div>
      </div>`
    : "";

  const whatsappRow = hasWhatsApp
    ? `
      <div class="info-row">
        <span class="info-row__icon info-row__icon--whatsapp">${getIconSvg("whatsapp")}</span>
        <div>
          <div class="info-row__label">WhatsApp</div>
          <div class="info-row__value">${escapeHtml(config.whatsappNumber.trim())}</div>
        </div>
      </div>`
    : "";

  const callControl = hasPhone
    ? `<a class="btn btn--secondary" href="tel:${escapeHtml(cleanTel)}">${getIconSvg("phone")}<span>Call Store</span></a>`
    : "";

  const waControl = renderWhatsAppControlHtml(null, {
    label: "WhatsApp Enquiry",
    disabledLabel: "WhatsApp Unavailable",
  });

  const contactPageLink = options.compact
    ? `<a class="btn btn--ghost" href="contact.html">Contact &amp; Map</a>`
    : "";

  const unavailableNote = !hasWhatsApp
    ? `<p class="detail-note">WhatsApp enquiry is disabled until a store WhatsApp number is configured.</p>`
    : "";

  containerEl.innerHTML = `
    <div class="info-list">
      <div class="info-row">
        <span class="info-row__icon">${getIconSvg("mapPin")}</span>
        <div>
          <div class="info-row__label">Store Address</div>
          <div class="info-row__value"><strong>${escapeHtml(config.shopName)}</strong><br>${escapeHtml(config.address)}</div>
        </div>
      </div>
      ${hoursRow}
      ${phoneRow}
      ${whatsappRow}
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
    ${unavailableNote}
  `;
}

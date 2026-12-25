/**
 * Nelco Radio — Shared Utility Helpers
 * Pure helpers for INR formatting, SKU normalization/validation, stock derivation,
 * image placeholder rendering, HTML escaping, SVG icons, and toast notifications.
 */

const SKU_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const MAX_SKU_LENGTH = 40;

const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Validates whether a raw price value is a valid non-negative finite number.
 * @param {unknown} amount
 * @returns {number | null}
 */
export function parseValidPrice(amount) {
  if (amount === null || amount === undefined || amount === "" || typeof amount === "boolean") {
    return null;
  }
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.round(num * 100) / 100;
}

/**
 * Formats an INR price without unnecessary `.00` decimals, showing `.xx` only
 * when actual paise are present. Invalid prices return "Price unavailable".
 * @param {unknown} amount
 * @returns {string}
 */
export function formatINR(amount) {
  const valid = parseValidPrice(amount);
  if (valid === null) {
    return "Price unavailable";
  }
  const paise = Math.round(valid * 100) % 100;
  return paise === 0
    ? inrWholeFormatter.format(valid)
    : inrDecimalFormatter.format(valid);
}

/**
 * Normalizes a SKU string: trims whitespace and converts to uppercase.
 * @param {unknown} rawSku
 * @returns {string}
 */
export function normalizeSku(rawSku) {
  if (typeof rawSku !== "string") return "";
  return rawSku.trim().toUpperCase();
}

/**
 * Validates a normalized SKU against format and length rules.
 * @param {unknown} sku
 * @returns {boolean}
 */
export function isValidSku(sku) {
  const normalized = normalizeSku(sku);
  return (
    normalized.length > 0 &&
    normalized.length <= MAX_SKU_LENGTH &&
    SKU_REGEX.test(normalized)
  );
}

/**
 * Builds a properly URL-encoded product detail link.
 * @param {string} sku
 * @returns {string}
 */
export function buildProductUrl(sku) {
  const normalized = normalizeSku(sku);
  return `product.html?id=${encodeURIComponent(normalized)}`;
}

/**
 * Validates whether a product or category image path/URL is safe for rendering.
 * Allows HTTPS URLs or relative assets/ paths; rejects unsafe schemes (javascript:, data:, http:).
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isSafeImageUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (trimmed.startsWith("assets/")) return true;
  if (trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Validates a raw stock quantity. Returns non-negative integer or null if invalid.
 * @param {unknown} rawQty
 * @returns {number | null}
 */
export function parseValidQuantity(rawQty) {
  if (rawQty === null || rawQty === undefined || rawQty === "" || typeof rawQty === "boolean") {
    return null;
  }
  const num = Number(rawQty);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.floor(num);
}

/**
 * Derives stock availability strictly from stockQuantity.
 * Invalid quantities return "Stock unavailable" rather than fabricating availability.
 * @param {unknown} stockQuantity
 * @returns {{ status: "in-stock" | "out-of-stock" | "unavailable", label: string, badgeClass: string, inStock: boolean, quantity: number | null }}
 */
export function deriveStockInfo(stockQuantity) {
  const qty = parseValidQuantity(stockQuantity);

  if (qty === null) {
    return {
      status: "unavailable",
      label: "Stock unavailable",
      badgeClass: "stock-badge--out",
      inStock: false,
      quantity: null,
    };
  }

  if (qty <= 0) {
    return {
      status: "out-of-stock",
      label: "Out of Stock",
      badgeClass: "stock-badge--out",
      inStock: false,
      quantity: 0,
    };
  }

  return {
    status: "in-stock",
    label: "In Stock",
    badgeClass: "stock-badge--in",
    inStock: true,
    quantity: qty,
  };
}

/**
 * Escapes unsafe HTML characters before injecting values into templates.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  const str = String(value ?? "");
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Renders a clean, accessible "Photo coming soon" placeholder block.
 * @param {string} [label]
 * @returns {string}
 */
export function renderPhotoPlaceholderHtml(label = "Photo coming soon") {
  return `
    <div class="photo-placeholder" role="img" aria-label="${escapeHtml(label)}">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="8.5" cy="10.5" r="1.5" />
        <path d="M21 15l-5-5L5 19" />
      </svg>
      <span>Photo coming soon</span>
    </div>
  `;
}

/**
 * Attaches safe JS error handlers to product images so broken URLs never display
 * broken-image icons and instead fall back cleanly to "Photo coming soon".
 * @param {HTMLElement | Document} rootEl
 */
export function attachImageFallbacks(rootEl = document) {
  const images = rootEl.querySelectorAll("img[data-photo-fallback]");
  images.forEach((img) => {
    if (img.dataset.fallbackBound === "true") return;
    img.dataset.fallbackBound = "true";

    const replaceWithPlaceholder = () => {
      const parent = img.parentElement;
      if (!parent) return;
      parent.innerHTML = renderPhotoPlaceholderHtml("Photo coming soon");
    };

    img.addEventListener("error", replaceWithPlaceholder, { once: true });
    if (img.complete && img.naturalWidth === 0) {
      replaceWithPlaceholder();
    }
  });
}

/**
 * Returns clean inline SVG icons (no circuit decorations).
 * @param {string} name
 * @returns {string}
 */
export function getIconSvg(name) {
  const icons = {
    cpu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/></svg>`,
    wifi: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/></svg>`,
    radar: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>`,
    cog: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    battery: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2"/><path d="M6 10v4M10 10v4M14 10v4"/></svg>`,
    circuit: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    bot: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 3v4"/><circle cx="9" cy="13" r="1.25"/><circle cx="15" cy="13" r="1.25"/><path d="M9 16.5h6"/></svg>`,
    layers: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    whatsapp: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
    share: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
    phone: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    mapPin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
    clock: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  };
  return icons[name] || icons.layers;
}

/**
 * Displays a short, accessible floating toast notification.
 * @param {string} message
 */
export function showToast(message) {
  let toast = document.getElementById("nr-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "nr-toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

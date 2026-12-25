/**
 * Nelco Radio — WhatsApp Enquiry System
 *
 * Generates URL-encoded WhatsApp enquiry links when a valid business WhatsApp
 * number is configured. Includes product name, SKU, formatted price (when
 * available), optional requested quantity, and canonical product URL.
 */

import { getShopConfig } from "./config.js";
import {
  buildProductUrl,
  formatINR,
  getIconSvg,
  normalizeSku,
  parseValidPrice,
} from "./utils.js";

/**
 * Validates and normalizes a WhatsApp phone number to international digits only.
 * Returns "" if missing or invalid. Never invents a fallback number.
 * @param {string} rawNumber
 * @returns {string}
 */
export function sanitizeWhatsAppNumber(rawNumber) {
  if (typeof rawNumber !== "string") return "";
  const digits = rawNumber.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return "";
  }
  return digits;
}

/**
 * Checks whether the store currently has a valid configured WhatsApp number.
 * @param {object} [configOverride]
 * @returns {boolean}
 */
export function isWhatsAppConfigured(configOverride) {
  const config = configOverride || getShopConfig();
  return sanitizeWhatsAppNumber(config.whatsappNumber) !== "";
}

/**
 * Builds the shareable URL for a product.
 * @param {string} sku
 * @param {string} [originBase]
 * @returns {string}
 */
export function getCanonicalProductLink(sku, originBase) {
  const relative = buildProductUrl(sku);
  if (originBase) {
    return `${originBase.replace(/\/$/, "")}/${relative}`;
  }
  if (
    typeof window !== "undefined" &&
    window.location &&
    window.location.origin &&
    window.location.origin !== "null"
  ) {
    const dir = window.location.pathname.replace(/\/[^/]*$/, "");
    return `${window.location.origin}${dir}/${relative}`;
  }
  return relative;
}

/**
 * Creates a WhatsApp enquiry message containing Shop Name, Product Name, SKU,
 * Price (if available), optional requested quantity, and Product URL.
 * @param {object} product
 * @param {object} [configOverride]
 * @param {string} [originBase]
 * @param {number} [quantity]
 * @param {number | null} [unitPriceOverride]
 * @returns {string}
 */
export function buildProductEnquiryMessage(
  product,
  configOverride,
  originBase,
  quantity,
  unitPriceOverride
) {
  const config = configOverride || getShopConfig();
  const sku = normalizeSku(product.sku);
  const productUrl = getCanonicalProductLink(sku, originBase);
  const effectivePrice = parseValidPrice(
    unitPriceOverride !== undefined ? unitPriceOverride : product.price
  );

  const lines = [
    `Hello ${config.shopName},`,
    `I would like to enquire about:`,
    `Product: ${product.name}`,
    `SKU: ${sku}`,
  ];
  if (effectivePrice !== null) {
    lines.push(
      `Price: ${formatINR(effectivePrice)}${product.isDemo ? " (Demo)" : ""}`
    );
  }
  if (Number.isFinite(Number(quantity)) && Number(quantity) > 1) {
    lines.push(`Requested Qty: ${Math.floor(Number(quantity))} pcs`);
  }
  lines.push(`Link: ${productUrl}`);
  return lines.join("\n");
}

/**
 * Builds a WhatsApp enquiry descriptor for either a product or the store.
 * @param {object | null} product
 * @param {object} [configOverride]
 * @param {string} [originBase]
 * @param {number} [quantity]
 * @param {number | null} [unitPriceOverride]
 * @returns {{ enabled: boolean, url: string, message: string, reason: string }}
 */
export function buildWhatsAppEnquiry(
  product = null,
  configOverride,
  originBase,
  quantity,
  unitPriceOverride
) {
  const config = configOverride || getShopConfig();
  const cleanNumber = sanitizeWhatsAppNumber(config.whatsappNumber);

  const message = product
    ? buildProductEnquiryMessage(
        product,
        config,
        originBase,
        quantity,
        unitPriceOverride
      )
    : `Hello ${config.shopName}, I would like to enquire about electronics and robotics components.`;

  if (!cleanNumber) {
    return {
      enabled: false,
      url: "",
      message,
      reason: "Store WhatsApp number is not configured yet",
    };
  }

  return {
    enabled: true,
    url: `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`,
    message,
    reason: "",
  };
}

/**
 * Renders a WhatsApp enquiry link when configured or a disabled button when unconfigured.
 * @param {object | null} product
 * @param {{ fullWidth?: boolean, label?: string, disabledLabel?: string, sizeClass?: string, quantity?: number, unitPrice?: number | null, id?: string }} [options]
 * @returns {string}
 */
export function renderWhatsAppControlHtml(product = null, options = {}) {
  const enquiry = buildWhatsAppEnquiry(
    product,
    undefined,
    undefined,
    options.quantity,
    options.unitPrice
  );
  const fullClass = options.fullWidth ? " btn--full" : "";
  const sizeClass = options.sizeClass ? ` ${options.sizeClass}` : "";
  const idAttr = options.id ? ` id="${options.id}"` : "";
  const icon = getIconSvg("whatsapp");

  if (!enquiry.enabled) {
    const disabledLabel =
      options.disabledLabel || options.label || "WhatsApp Unavailable";
    return `<button${idAttr} type="button" class="btn btn--whatsapp${sizeClass}${fullClass}" disabled aria-disabled="true" title="WhatsApp number not configured yet">${icon}<span>${disabledLabel}</span></button>`;
  }

  const activeLabel = options.label || "WhatsApp Enquiry";
  return `<a${idAttr} class="btn btn--whatsapp${sizeClass}${fullClass}" href="${enquiry.url}" target="_blank" rel="noopener noreferrer">${icon}<span>${activeLabel}</span></a>`;
}

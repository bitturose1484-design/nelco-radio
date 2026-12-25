/**
 * Nelco Radio — WhatsApp Enquiry System
 *
 * Generates properly formatted, URL-encoded WhatsApp enquiry links
 * when a valid WhatsApp number is configured in shop settings.
 * Disables WhatsApp actions cleanly when no valid number is configured.
 */

import { getShopConfig } from "./config.js";
import { buildProductUrl, getIconSvg, normalizeSku } from "./utils.js";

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
 * Builds the full canonical shareable URL for a product.
 * @param {string} sku
 * @param {string} [originBase]
 * @returns {string}
 */
export function getCanonicalProductLink(sku, originBase) {
  const relative = buildProductUrl(sku);
  if (originBase) {
    return `${originBase.replace(/\/$/, "")}/${relative}`;
  }
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    const dir = window.location.pathname.replace(/\/[^/]*$/, "");
    return `${window.location.origin}${dir}/${relative}`;
  }
  return relative;
}

/**
 * Creates a WhatsApp enquiry message containing Shop Name, Product Name, SKU,
 * optional requested quantity, and Product URL.
 * @param {object} product
 * @param {object} [configOverride]
 * @param {string} [originBase]
 * @param {number} [quantity]
 * @returns {string}
 */
export function buildProductEnquiryMessage(
  product,
  configOverride,
  originBase,
  quantity
) {
  const config = configOverride || getShopConfig();
  const sku = normalizeSku(product.sku);
  const productUrl = getCanonicalProductLink(sku, originBase);

  const lines = [
    `Hello ${config.shopName},`,
    `I would like to enquire about:`,
    `Product: ${product.name}`,
    `SKU: ${sku}`,
  ];
  if (Number.isFinite(Number(quantity)) && Number(quantity) > 1) {
    lines.push(`Requested Qty: ${Math.floor(Number(quantity))} pcs`);
  }
  lines.push(`Link: ${productUrl}`);
  return lines.join("\n");
}

/**
 * Builds a WhatsApp link object for either a product enquiry or a general store enquiry.
 * @param {object | null} product
 * @param {object} [configOverride]
 * @param {string} [originBase]
 * @param {number} [quantity]
 * @returns {{ enabled: boolean, url: string, message: string, reason: string }}
 */
export function buildWhatsAppEnquiry(
  product = null,
  configOverride,
  originBase,
  quantity
) {
  const config = configOverride || getShopConfig();
  const cleanNumber = sanitizeWhatsAppNumber(config.whatsappNumber);

  const message = product
    ? buildProductEnquiryMessage(product, config, originBase, quantity)
    : `Hello ${config.shopName}, I would like to enquire about electronics and robotics components.`;

  if (!cleanNumber) {
    return {
      enabled: false,
      url: "",
      message,
      reason: "Not added yet",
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
 * Renders a WhatsApp enquiry button or anchor element HTML string.
 * Automatically disables the control when no valid WhatsApp number is configured.
 * @param {object | null} product
 * @param {{ fullWidth?: boolean, label?: string, disabledLabel?: string, sizeClass?: string, quantity?: number, id?: string }} [options]
 * @returns {string}
 */
export function renderWhatsAppControlHtml(product = null, options = {}) {
  const enquiry = buildWhatsAppEnquiry(
    product,
    undefined,
    undefined,
    options.quantity
  );
  const fullClass = options.fullWidth ? " btn--full" : "";
  const sizeClass = options.sizeClass ? ` ${options.sizeClass}` : "";
  const idAttr = options.id ? ` id="${options.id}"` : "";
  const icon = getIconSvg("whatsapp");

  if (!enquiry.enabled) {
    const disabledLabel =
      options.disabledLabel || options.label || "WhatsApp (Not added yet)";
    return `<button${idAttr} type="button" class="btn btn--whatsapp${sizeClass}${fullClass}" disabled aria-disabled="true" title="WhatsApp number not added yet">${icon}<span>${disabledLabel}</span></button>`;
  }

  const activeLabel = options.label || "WhatsApp Enquiry";
  return `<a${idAttr} class="btn btn--whatsapp${sizeClass}${fullClass}" href="${enquiry.url}" target="_blank" rel="noopener noreferrer">${icon}<span>${activeLabel}</span></a>`;
}

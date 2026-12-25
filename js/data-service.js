/**
 * Nelco Radio — Data Service (Phase 1: Local JSON Demo Data)
 *
 * Loads categories, demo products, and demo announcements from local JSON files.
 * Enforces public visibility rules (published products only, active & published
 * announcements within their scheduled date range only).
 *
 * No Firebase connection is made in Phase 1.
 */

import { getShopConfig } from "./config.js";
import { isValidSku, normalizeSku } from "./utils.js";

let categoriesCache = null;
let productsCache = null;
let announcementsCache = null;

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${response.status})`);
  }
  return response.json();
}

/**
 * Loads and sorts all public categories.
 * @returns {Promise<Array<object>>}
 */
export async function getCategories() {
  if (!categoriesCache) {
    const data = await fetchJson("sample-data/categories.json");
    if (!Array.isArray(data)) {
      throw new Error("Invalid categories data format.");
    }
    categoriesCache = [...data].sort(
      (a, b) => Number(a.order ?? 999) - Number(b.order ?? 999)
    );
  }
  return categoriesCache;
}

/**
 * Loads published products from local JSON demo data.
 * Draft or invalid-SKU entries are filtered out automatically.
 * @returns {Promise<Array<object>>}
 */
export async function getPublishedProducts() {
  if (!productsCache) {
    const data = await fetchJson("sample-data/products.json");
    if (!Array.isArray(data)) {
      throw new Error("Invalid products data format.");
    }
    productsCache = data
      .filter(
        (item) =>
          item &&
          item.status === "published" &&
          isValidSku(item.sku)
      )
      .map((item) => ({
        ...item,
        sku: normalizeSku(item.sku),
        price: Number(item.price),
        stockQuantity: Math.max(0, Math.floor(Number(item.stockQuantity ?? 0))),
        isDemo: true,
      }));
  }
  return productsCache;
}

/**
 * Finds a single published product by SKU.
 * Returns null if the SKU is invalid, missing, or belongs to an unpublished draft.
 * @param {string} rawSku
 * @returns {Promise<object | null>}
 */
export async function getPublishedProductBySku(rawSku) {
  const normalized = normalizeSku(rawSku);
  if (!isValidSku(normalized)) {
    return null;
  }
  const products = await getPublishedProducts();
  return products.find((product) => product.sku === normalized) || null;
}

/**
 * Loads active, published announcements within their optional startAt/endAt window.
 * @returns {Promise<Array<object>>}
 */
export async function getActiveAnnouncements() {
  if (!announcementsCache) {
    const data = await fetchJson("sample-data/announcements.json");
    if (!Array.isArray(data)) {
      throw new Error("Invalid announcements data format.");
    }
    const now = Date.now();
    announcementsCache = data.filter((item) => {
      if (!item || item.active !== true || item.published !== true) {
        return false;
      }
      if (item.startAt) {
        const startMs = Date.parse(item.startAt);
        if (Number.isFinite(startMs) && now < startMs) return false;
      }
      if (item.endAt) {
        const endMs = Date.parse(item.endAt);
        if (Number.isFinite(endMs) && now > endMs) return false;
      }
      return true;
    });
  }
  return announcementsCache;
}

/**
 * Returns the active public shop configuration.
 */
export function getPublicSettings() {
  return getShopConfig();
}

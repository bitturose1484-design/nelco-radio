/**
 * Nelco Radio — Data Service (Phase 1: Local JSON Demo Data)
 *
 * Loads and strictly validates categories, demo products, and demo announcements
 * from local JSON files. Enforces SKU uniqueness, field validation, and public
 * visibility rules without fabricating invalid prices or stock.
 */

import { getShopConfig } from "./config.js";
import {
  isValidSku,
  normalizeSku,
  parseValidPrice,
  parseValidQuantity,
} from "./utils.js";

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
 * Validates and normalizes bulk pricing tiers, dropping invalid or overlapping rows.
 * @param {unknown} rawBulk
 * @returns {Array<{ minQty: number, maxQty: number | null, price: number }>}
 */
export function validateBulkPrices(rawBulk) {
  if (!Array.isArray(rawBulk)) return [];
  const valid = [];

  for (const row of rawBulk) {
    if (!row || typeof row !== "object") continue;
    const minQty = Number(row.minQty);
    const maxQty =
      row.maxQty === null || row.maxQty === undefined || row.maxQty === ""
        ? null
        : Number(row.maxQty);
    const price = parseValidPrice(row.price);

    if (
      !Number.isInteger(minQty) ||
      minQty < 1 ||
      price === null ||
      (maxQty !== null && (!Number.isInteger(maxQty) || maxQty < minQty))
    ) {
      continue;
    }

    valid.push({ minQty, maxQty, price });
  }

  valid.sort((a, b) => a.minQty - b.minQty);

  // Reject overlapping tiers cleanly
  const nonOverlapping = [];
  let prevMax = 0;
  for (const tier of valid) {
    if (tier.minQty <= prevMax) continue;
    nonOverlapping.push(tier);
    prevMax = tier.maxQty === null ? Infinity : tier.maxQty;
  }
  return nonOverlapping;
}

/**
 * Validates and normalizes a raw product record. Returns null if critical identity
 * (SKU or name) is invalid or duplicated.
 * @param {unknown} item
 * @param {Set<string>} validCategoryIds
 * @param {Set<string>} seenSkus
 * @returns {object | null}
 */
export function validateProductRecord(item, validCategoryIds, seenSkus) {
  if (!item || typeof item !== "object") return null;

  const sku = normalizeSku(item.sku);
  if (!isValidSku(sku) || seenSkus.has(sku)) {
    return null;
  }

  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!name) return null;

  seenSkus.add(sku);

  const categoryId =
    typeof item.categoryId === "string" && validCategoryIds.has(item.categoryId)
      ? item.categoryId
      : "other-components";

  const description =
    typeof item.description === "string" ? item.description.trim() : "";

  const price = parseValidPrice(item.price);
  const stockQuantity = parseValidQuantity(item.stockQuantity);

  const images = Array.isArray(item.images)
    ? item.images
        .filter(
          (img) =>
            img &&
            typeof img === "object" &&
            typeof img.url === "string" &&
            img.url.trim().length > 0
        )
        .map((img) => ({
          url: img.url.trim(),
          alt:
            typeof img.alt === "string" && img.alt.trim()
              ? img.alt.trim()
              : name,
        }))
    : [];

  const specifications = {};
  if (
    item.specifications &&
    typeof item.specifications === "object" &&
    !Array.isArray(item.specifications)
  ) {
    for (const [k, v] of Object.entries(item.specifications)) {
      const key = String(k).trim();
      const val = v === null || v === undefined ? "" : String(v).trim();
      if (key && val) {
        specifications[key] = val;
      }
    }
  }

  const bulkPrices = validateBulkPrices(item.bulkPrices);
  const createdMs = Date.parse(item.createdAt);
  const updatedMs = Date.parse(item.updatedAt);

  return {
    name,
    sku,
    categoryId,
    description,
    price,
    stockQuantity,
    images,
    specifications,
    bulkPrices,
    featured: item.featured === true,
    status: item.status === "published" ? "published" : "draft",
    createdAt: Number.isFinite(createdMs) ? item.createdAt : null,
    updatedAt: Number.isFinite(updatedMs) ? item.updatedAt : null,
    isDemo: true,
  };
}

/**
 * Loads and validates all public categories.
 * @returns {Promise<Array<object>>}
 */
export async function getCategories() {
  if (!categoriesCache) {
    const data = await fetchJson("sample-data/categories.json");
    if (!Array.isArray(data)) {
      throw new Error("Invalid categories data format.");
    }
    categoriesCache = data
      .filter(
        (cat) =>
          cat &&
          typeof cat.id === "string" &&
          cat.id.trim() &&
          typeof cat.name === "string" &&
          cat.name.trim()
      )
      .map((cat) => ({
        id: cat.id.trim(),
        name: cat.name.trim(),
        description:
          typeof cat.description === "string" ? cat.description.trim() : "",
        order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : 999,
        icon: typeof cat.icon === "string" ? cat.icon.trim() : "layers",
      }))
      .sort((a, b) => a.order - b.order);
  }
  return categoriesCache;
}

/**
 * Loads published products from local JSON demo data with strict schema validation.
 * @returns {Promise<Array<object>>}
 */
export async function getPublishedProducts() {
  if (!productsCache) {
    const [categories, rawProducts] = await Promise.all([
      getCategories(),
      fetchJson("sample-data/products.json"),
    ]);
    if (!Array.isArray(rawProducts)) {
      throw new Error("Invalid products data format.");
    }
    const validCatIds = new Set(categories.map((c) => c.id));
    const seenSkus = new Set();

    productsCache = rawProducts
      .map((item) => validateProductRecord(item, validCatIds, seenSkus))
      .filter((product) => product && product.status === "published");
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
 * Preserved for Phase 2+ compatibility. Active announcements are not displayed on Home in Phase 1.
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

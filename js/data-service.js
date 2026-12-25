/**
 * Nelco Radio — Data Service (Demo JSON Mode + Production Firestore Switch)
 *
 * Strict separation:
 * - Demo Mode runs ONLY when Firebase is unconfigured (`!isFirebaseConfigured()`).
 * - Production Mode queries Firebase directly and NEVER silently falls back to
 *   demo prices or inventory if Firestore becomes unreachable.
 */

import {
  getShopConfig,
  isFirebaseConfigured,
  updateShopConfig,
} from "./config.js";
import {
  fetchEnabledCategoriesFromFirestore,
  fetchPublicShopSettingsFromFirestore,
  fetchPublishedProductBySkuFromFirestore,
  fetchPublishedProductsFromFirestore,
} from "./firebase-client.js";
import {
  isSafeImageUrl,
  isValidSku,
  normalizeSku,
  parseValidPrice,
  parseValidQuantity,
} from "./utils.js";

let categoriesPromise = null;
let productsPromise = null;
let settingsPromise = null;
let announcementsPromise = null;

async function fetchJson(path) {
  const response = await fetch(path, { cache: "default" });
  if (!response.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${response.status})`);
  }
  return response.json();
}

/**
 * Validates and normalizes bulk pricing tiers:
 * - Minimum quantities must be unique integers greater than 1.
 * - Unit prices must be strictly greater than zero.
 * - Higher quantity tiers must never exceed lower tier unit prices (or base price).
 * - Non-overlapping and sorted ascending by minQty.
 * @param {unknown} rawBulk
 * @param {number | null} [basePrice]
 * @returns {Array<{ minQty: number, maxQty: number | null, price: number }>}
 */
export function validateBulkPrices(rawBulk, basePrice = null) {
  if (!Array.isArray(rawBulk)) return [];
  const candidates = [];
  const seenMinQtys = new Set();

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
      minQty <= 1 ||
      seenMinQtys.has(minQty) ||
      price === null ||
      price <= 0 ||
      (maxQty !== null && (!Number.isInteger(maxQty) || maxQty < minQty))
    ) {
      continue;
    }

    seenMinQtys.add(minQty);
    candidates.push({ minQty, maxQty, price });
  }

  candidates.sort((a, b) => a.minQty - b.minQty);

  const valid = [];
  let prevMax = 0;
  let maxAllowedPrice =
    basePrice !== null && basePrice > 0 ? basePrice : Infinity;

  for (const tier of candidates) {
    if (tier.minQty <= prevMax) continue;
    if (tier.price > maxAllowedPrice) continue;
    valid.push(tier);
    prevMax = tier.maxQty === null ? Infinity : tier.maxQty;
    maxAllowedPrice = tier.price;
  }

  return valid;
}

/**
 * Validates and normalizes a raw product record. Returns null if critical identity
 * (SKU or name) is invalid or duplicated.
 * @param {unknown} item
 * @param {Set<string>} validCategoryIds
 * @param {Set<string>} seenSkus
 * @param {boolean} [isDemoSource]
 * @returns {object | null}
 */
export function validateProductRecord(
  item,
  validCategoryIds,
  seenSkus,
  isDemoSource = !isFirebaseConfigured()
) {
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
            img && typeof img === "object" && isSafeImageUrl(img.url)
        )
        .map((img) => ({
          url: img.url.trim(),
          storagePath:
            typeof img.storagePath === "string" ? img.storagePath.trim() : "",
          alt:
            typeof img.alt === "string" && img.alt.trim()
              ? img.alt.trim()
              : name,
        }))
    : [];

  const specifications = {};
  const specTextParts = [];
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
        specTextParts.push(`${key} ${val}`);
      }
    }
  }

  const bulkPrices = validateBulkPrices(item.bulkPrices, price);
  const createdMs = Date.parse(item.createdAt);
  const updatedMs = Date.parse(item.updatedAt);
  const publishedMs = Date.parse(item.publishedAt);
  const status = item.status === "published" ? "published" : "draft";

  const searchText = [name, sku, description, ...specTextParts]
    .join(" ")
    .toLowerCase();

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
    status,
    createdAt: Number.isFinite(createdMs) ? item.createdAt : null,
    updatedAt: Number.isFinite(updatedMs) ? item.updatedAt : null,
    publishedAt:
      status === "published" && Number.isFinite(publishedMs)
        ? item.publishedAt
        : null,
    searchText,
    isDemo: Boolean(isDemoSource),
  };
}

/**
 * Loads enabled categories from Firestore (if configured) or local demo JSON.
 * @param {boolean} [forceRefresh]
 * @returns {Promise<Array<object>>}
 */
export async function getCategories(forceRefresh = false) {
  if (!categoriesPromise || forceRefresh) {
    const loader = isFirebaseConfigured()
      ? fetchEnabledCategoriesFromFirestore()
      : fetchJson("sample-data/categories.json");

    categoriesPromise = loader
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("Invalid categories data format.");
        }
        return data
          .filter(
            (cat) =>
              cat &&
              typeof cat.id === "string" &&
              cat.id.trim() &&
              typeof cat.name === "string" &&
              cat.name.trim() &&
              cat.enabled === true
          )
          .map((cat) => ({
            id: cat.id.trim(),
            name: cat.name.trim(),
            description:
              typeof cat.description === "string" ? cat.description.trim() : "",
            order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : 999,
            enabled: true,
            icon: typeof cat.icon === "string" ? cat.icon.trim() : "layers",
            image: isSafeImageUrl(cat.image) ? cat.image.trim() : "",
          }))
          .sort((a, b) => a.order - b.order);
      })
      .catch((err) => {
        categoriesPromise = null;
        throw err;
      });
  }
  return categoriesPromise;
}

/**
 * Loads published products from Firestore (if configured) or local demo JSON.
 * Never falls back to Demo data when Firebase is configured.
 * @param {boolean} [forceRefresh]
 * @returns {Promise<Array<object>>}
 */
export async function getPublishedProducts(forceRefresh = false) {
  if (!productsPromise || forceRefresh) {
    const configured = isFirebaseConfigured();
    const rawLoader = configured
      ? fetchPublishedProductsFromFirestore()
      : fetchJson("sample-data/products.json");

    productsPromise = Promise.all([getCategories(forceRefresh), rawLoader])
      .then(([categories, rawProducts]) => {
        if (!Array.isArray(rawProducts)) {
          throw new Error("Invalid products data format.");
        }
        const validCatIds = new Set(categories.map((c) => c.id));
        const seenSkus = new Set();

        return rawProducts
          .map((item) =>
            validateProductRecord(item, validCatIds, seenSkus, !configured)
          )
          .filter((product) => product && product.status === "published");
      })
      .catch((err) => {
        productsPromise = null;
        throw err;
      });
  }
  return productsPromise;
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

  if (isFirebaseConfigured()) {
    const [categories, rawProduct] = await Promise.all([
      getCategories(),
      fetchPublishedProductBySkuFromFirestore(normalized),
    ]);
    if (!rawProduct) return null;
    const validCatIds = new Set(categories.map((c) => c.id));
    return validateProductRecord(rawProduct, validCatIds, new Set(), false);
  }

  const products = await getPublishedProducts();
  return products.find((product) => product.sku === normalized) || null;
}

/**
 * Loads Firestore publicSettings/shop overrides when Firebase is configured.
 * Leaves config.js defaults untouched in Demo Mode.
 * @param {boolean} [forceRefresh]
 * @returns {Promise<object>}
 */
export async function loadPublicSettings(forceRefresh = false) {
  if (!isFirebaseConfigured()) {
    return getShopConfig();
  }
  if (!settingsPromise || forceRefresh) {
    settingsPromise = fetchPublicShopSettingsFromFirestore()
      .then((overrides) => {
        if (overrides) {
          updateShopConfig(overrides);
        }
        return getShopConfig();
      })
      .catch((err) => {
        settingsPromise = null;
        throw err;
      });
  }
  return settingsPromise;
}

/**
 * Preserved local announcement compatibility helper.
 * @returns {Promise<Array<object>>}
 */
export async function getActiveAnnouncements() {
  if (isFirebaseConfigured()) {
    return [];
  }
  if (!announcementsPromise) {
    announcementsPromise = fetchJson("sample-data/announcements.json")
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("Invalid announcements data format.");
        }
        const now = Date.now();
        return data.filter((item) => {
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
      })
      .catch((err) => {
        announcementsPromise = null;
        throw err;
      });
  }
  return announcementsPromise;
}

/**
 * Returns the active public shop configuration synchronously.
 */
export function getPublicSettings() {
  return getShopConfig();
}

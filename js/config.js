/**
 * Nelco Radio — Centralized Store & Firebase Configuration
 *
 * Source of truth for store identity, address, contact placeholders,
 * delivery visibility, local demo mode, and Firebase web configuration slots.
 *
 * SECURITY & CONFIGURATION RULES:
 * - Never invent phone numbers, WhatsApp numbers, opening hours, or admin emails.
 * - Never place private credentials, passwords, or service account keys here.
 * - Leave FIREBASE_CONFIG empty until real Firebase project values are configured.
 * - Delivery is disabled by default until explicitly enabled by the store owner.
 */

export const FIREBASE_CONFIG = Object.freeze({
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
});

export const FIREBASE_SDK_VERSION = "11.6.0";

/**
 * Returns true only when required Firebase client configuration values are populated.
 * @returns {boolean}
 */
export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey.trim() &&
      FIREBASE_CONFIG.authDomain.trim() &&
      FIREBASE_CONFIG.projectId.trim() &&
      FIREBASE_CONFIG.appId.trim()
  );
}

export const DEFAULT_SHOP_CONFIG = Object.freeze({
  shopName: "Nelco Radio",
  tagline: "Your Local Hub for Electronics & Robotics Components",
  address: "Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India",
  city: "Dumka",
  state: "Jharkhand",
  postalCode: "814101",
  country: "India",

  // Unconfigured until the store owner enters verified details via Admin / publicSettings/shop.
  phone: "",
  whatsappNumber: "",
  openingHours: "",

  // Map links derived from the verified store address.
  mapsLink:
    "https://www.google.com/maps/search/?api=1&query=Thana+Road+Near+Sona+Hotel+Dumka+Jharkhand+814101+India",
  mapsEmbedQuery:
    "Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India",

  // Delivery section visibility and rules (disabled by default; shown on Contact when enabled).
  deliveryEnabled: false,
  deliveryRules: "",

  // Catalogue display defaults.
  lowStockThreshold: 5,
  productsPerPage: 8,
  currencyCode: "INR",
  currencySymbol: "₹",

  // Canonical deployment base URL (without trailing slash).
  siteUrl: "https://nelco-radio.bitturose1484.workers.dev",

  // Brand assets.
  logoUrl: "assets/logo/nelco-logo.svg",
  markUrl: "assets/logo/nelco-mark.svg",
  ogImageUrl: "assets/images/og-share.jpg",

  // Local JSON demo mode when Firebase is unconfigured; switches automatically to "production" once configured.
  dataMode: "demo",
});

let activeConfig = {
  ...DEFAULT_SHOP_CONFIG,
  dataMode: isFirebaseConfigured() ? "production" : "demo",
};

/**
 * Returns whether the application is currently running in Demo Mode.
 * @returns {boolean}
 */
export function isDemoMode() {
  return !isFirebaseConfigured() && activeConfig.dataMode === "demo";
}

/**
 * Returns the active store configuration.
 * @returns {Readonly<typeof DEFAULT_SHOP_CONFIG>}
 */
export function getShopConfig() {
  return activeConfig;
}

/**
 * Merges validated overrides into the active configuration without mutating defaults.
 * @param {Partial<typeof DEFAULT_SHOP_CONFIG>} overrides
 */
export function updateShopConfig(overrides) {
  if (!overrides || typeof overrides !== "object") {
    return activeConfig;
  }
  activeConfig = {
    ...activeConfig,
    ...overrides,
    dataMode: isFirebaseConfigured() ? "production" : "demo",
  };
  return activeConfig;
}

/**
 * Nelco Radio — Default Store Configuration
 *
 * Centralized source of truth for store identity, address, contact placeholders,
 * delivery visibility, and Phase 1 demo mode defaults.
 *
 * IMPORTANT:
 * - Never invent phone numbers, WhatsApp numbers, opening hours, or admin emails.
 * - Never place private credentials or service account keys in frontend code.
 * - Delivery is disabled by default until explicitly enabled by the store owner.
 */

export const DEFAULT_SHOP_CONFIG = Object.freeze({
  shopName: "Nelco Radio",
  tagline: "Your Local Hub for Electronics & Robotics Components",
  address: "Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India",
  city: "Dumka",
  state: "Jharkhand",
  postalCode: "814101",
  country: "India",

  // Unconfigured until the store owner enters verified details in Phase 2/3.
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

  // Canonical production deployment base URL (without trailing slash).
  siteUrl: "https://nelco-radio.bitturose1484.workers.dev",

  // Brand assets.
  logoUrl: "assets/logo/nelco-logo.svg",
  markUrl: "assets/logo/nelco-mark.svg",
  ogImageUrl: "assets/images/og-share.jpg",

  // Phase 1/Stage 1–3 runs on local JSON demo data (Stage 4 connects Firebase).
  dataMode: "demo",
});

let activeConfig = { ...DEFAULT_SHOP_CONFIG };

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
  };
  return activeConfig;
}

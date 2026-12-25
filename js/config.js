/**
 * Nelco Radio — Default Store Configuration
 *
 * This module stores the baseline public shop settings.
 * In Phase 1 (Public Storefront), the site runs exclusively on local JSON demo data.
 * In Phase 2+, live Firestore settings (`settings/public`) will override these defaults
 * once Firebase is connected.
 *
 * IMPORTANT:
 * - Never invent phone numbers, WhatsApp numbers, opening hours, or admin emails.
 * - Never place private credentials or service account keys in this file.
 */

export const DEFAULT_SHOP_CONFIG = Object.freeze({
  shopName: "Nelco Radio",
  tagline: "Your Local Hub for Electronics & Robotics Components",
  address: "Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India",
  city: "Dumka",
  state: "Jharkhand",
  postalCode: "814101",
  country: "India",

  // Leave unconfigured ("") until the owner enters real details in the Admin Panel.
  phone: "",
  whatsappNumber: "",
  openingHours: "",

  // Map search link derived from the verified store address.
  mapsLink:
    "https://www.google.com/maps/search/?api=1&query=Thana+Road+Near+Sona+Hotel+Dumka+Jharkhand+814101+India",
  mapsEmbedQuery:
    "Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India",

  // Delivery section visibility and rules (owner-controlled).
  // Set to false to hide the delivery section completely.
  deliveryEnabled: true,
  deliveryRules:
    "DEMO: Delivery availability and terms are configured by the shop owner. In-store pickup is available at Thana Road, Dumka; confirm any delivery request directly before ordering.",

  // Inventory & catalogue display defaults.
  lowStockThreshold: 5,
  productsPerPage: 8,
  currencyCode: "INR",
  currencySymbol: "₹",

  // Brand assets.
  logoUrl: "assets/logo/nelco-logo.svg",
  markUrl: "assets/logo/nelco-mark.svg",
  ogImageUrl: "assets/images/og-share.jpg",

  // Phase 1 flag: local JSON demo mode (no Firebase connection).
  dataMode: "demo",
});

/**
 * Runtime configuration state.
 * Starts as a shallow clone of DEFAULT_SHOP_CONFIG and can be merged
 * with remote settings in later phases without mutating the defaults.
 */
let activeConfig = { ...DEFAULT_SHOP_CONFIG };

/**
 * Returns the current active shop configuration.
 * @returns {Readonly<typeof DEFAULT_SHOP_CONFIG>}
 */
export function getShopConfig() {
  return activeConfig;
}

/**
 * Merges validated overrides into the active shop configuration.
 * Empty or undefined override values do not erase valid defaults unless explicitly provided.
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

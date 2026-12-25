/**
 * Nelco Radio — Contact Page Controller (contact.html)
 *
 * Hydrates store details, Google Maps link/embed, disabled/active Call & WhatsApp
 * controls, opening hours placeholders, and conditional delivery information.
 */

import { getPublicSettings } from "./data-service.js";
import {
  initSharedChrome,
  renderDeliverySection,
  renderShopContactSummary,
} from "./components.js";

function initContactPage() {
  initSharedChrome();
  const settings = getPublicSettings();

  renderShopContactSummary(
    document.getElementById("contact-details-panel"),
    settings
  );
  renderDeliverySection(document.getElementById("delivery-section"), settings);

  const mapFrame = document.getElementById("store-map-embed");
  if (mapFrame && settings.mapsEmbedQuery) {
    const query = encodeURIComponent(settings.mapsEmbedQuery);
    mapFrame.src = `https://www.google.com/maps?q=${query}&output=embed`;
  }
}

document.addEventListener("DOMContentLoaded", initContactPage);

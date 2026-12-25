/**
 * Nelco Radio — Contact Page Controller (contact.html)
 *
 * Hydrates store details from js/config.js, embeds Google Maps for the store
 * address without using fetch(mode: "no-cors"), ensures the "Open in Google Maps"
 * control is never occluded by the iframe, and renders owner-controlled delivery info.
 */

import { getPublicSettings } from "./data-service.js";
import {
  initSharedChrome,
  renderDeliverySection,
  renderShopContactSummary,
} from "./components.js";

function showMapFallback() {
  const mapFrame = document.getElementById("store-map-embed");
  const fallback = document.getElementById("map-fallback");
  if (mapFrame) mapFrame.hidden = true;
  if (fallback) fallback.hidden = false;
}

function initContactPage() {
  initSharedChrome();
  const settings = getPublicSettings();

  renderShopContactSummary(
    document.getElementById("contact-details-panel"),
    settings
  );
  renderDeliverySection(document.getElementById("delivery-section"), settings);

  const mapFrame = document.getElementById("store-map-embed");
  const openMapsLink = document.getElementById("open-maps-btn");
  const mapAddressLabel = document.getElementById("map-address-label");

  if (mapAddressLabel && settings.address) {
    mapAddressLabel.textContent = settings.address;
  }
  if (openMapsLink && settings.mapsLink) {
    openMapsLink.href = settings.mapsLink;
  }

  if (!mapFrame || !settings.mapsEmbedQuery) {
    showMapFallback();
    return;
  }

  // When offline, skip loading the iframe so the store location card renders immediately.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    showMapFallback();
    return;
  }

  const embedUrl = `https://www.google.com/maps/embed?origin=mfe&pb=!1m2!2m1!1s${encodeURIComponent(
    settings.mapsEmbedQuery
  )}`;

  mapFrame.addEventListener("error", showMapFallback);
  mapFrame.src = embedUrl;
  mapFrame.hidden = false;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initContactPage);
} else {
  initContactPage();
}

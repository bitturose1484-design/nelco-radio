/**
 * Nelco Radio — Contact Page Controller (contact.html)
 *
 * Hydrates store details (address, hours, Call, WhatsApp, Directions),
 * probes Google Maps embed and Maps JS API reachability before showing the
 * iframe, and displays the "Open in Google Maps" fallback panel whenever
 * the embedded map cannot load.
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

function showEmbeddedMap(embedUrl) {
  const mapFrame = document.getElementById("store-map-embed");
  const fallback = document.getElementById("map-fallback");
  if (!mapFrame) return;

  mapFrame.src = embedUrl;
  mapFrame.hidden = false;
  if (fallback) fallback.hidden = true;
}

function loadGoogleMapWithFallback(query) {
  // Direct embed endpoint avoids 301 redirect hops that carry X-Frame-Options: SAMEORIGIN.
  const embedUrl = `https://www.google.com/maps/embed?origin=mfe&pb=!1m2!2m1!1s${encodeURIComponent(
    query
  )}`;

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    showMapFallback();
    return;
  }

  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => {
    if (controller) controller.abort();
  }, 2500);

  const signal = controller ? controller.signal : undefined;

  Promise.all([
    fetch(embedUrl, { mode: "no-cors", signal }),
    fetch("https://maps.googleapis.com/maps/api/js", { mode: "no-cors", signal }),
  ])
    .then(() => {
      clearTimeout(timer);
      showEmbeddedMap(embedUrl);
    })
    .catch(() => {
      clearTimeout(timer);
      showMapFallback();
    });
}

function initContactPage() {
  initSharedChrome();
  const settings = getPublicSettings();

  renderShopContactSummary(
    document.getElementById("contact-details-panel"),
    settings
  );
  renderDeliverySection(document.getElementById("delivery-section"), settings);

  const openMapsLink = document.getElementById("open-maps-btn");
  const footerMapsLink = document.getElementById("footer-maps-btn");

  if (openMapsLink && settings.mapsLink) {
    openMapsLink.href = settings.mapsLink;
  }
  if (footerMapsLink && settings.mapsLink) {
    footerMapsLink.href = settings.mapsLink;
  }

  if (settings.mapsEmbedQuery) {
    loadGoogleMapWithFallback(settings.mapsEmbedQuery);
  } else {
    showMapFallback();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initContactPage);
} else {
  initContactPage();
}

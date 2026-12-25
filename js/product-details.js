/**
 * Nelco Radio — Product Detail Page Controller (product.html?id=URL_ENCODED_SKU)
 *
 * Handles missing/invalid/unknown/URL-encoded SKUs, empty or broken images
 * ("Photo coming soon"), missing descriptions/specs, invalid prices/quantities/
 * bulk tiers, quantity estimator, Share button, WhatsApp state, JSON-LD, and
 * related products.
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProducts,
  loadPublicSettings,
} from "./data-service.js";
import { initSharedChrome, renderProductGrid } from "./components.js";
import {
  attachImageFallbacks,
  deriveStockInfo,
  escapeHtml,
  formatINR,
  getIconSvg,
  isValidSku,
  normalizeSku,
  renderPhotoPlaceholderHtml,
  showToast,
} from "./utils.js";
import {
  buildWhatsAppEnquiry,
  getCanonicalProductLink,
  renderWhatsAppControlHtml,
} from "./whatsapp.js";

function renderErrorState(title, message, options = {}) {
  const container = document.getElementById("product-detail-root");
  if (!container) return;

  document.title = `${title} | Nelco Radio`;
  const retryButton = options.allowRetry
    ? `<button type="button" class="btn btn--primary" id="detail-retry-btn">Retry</button>`
    : "";

  container.innerHTML = `
    <div class="state-box" role="alert">
      <span class="stock-badge stock-badge--out state-box__badge">Unavailable</span>
      <h1 class="state-box__title">${escapeHtml(title)}</h1>
      <p class="state-box__text">${escapeHtml(message)}</p>
      <div class="contact-actions state-box__actions">
        ${retryButton}
        <a class="btn ${options.allowRetry ? "btn--secondary" : "btn--primary"}" href="products.html">Browse All Products</a>
        <a class="btn btn--secondary" href="index.html">Back to Home</a>
      </div>
    </div>
  `;

  if (options.allowRetry && typeof options.onRetry === "function") {
    const retryBtn = document.getElementById("detail-retry-btn");
    if (retryBtn) {
      retryBtn.addEventListener("click", options.onRetry, { once: true });
    }
  }
}

function formatTierRange(tier) {
  const min = Number(tier.minQty);
  const max =
    tier.maxQty === null || tier.maxQty === undefined
      ? null
      : Number(tier.maxQty);
  if (max === null) return `${min}+ pieces`;
  if (min === max) return `${min} piece`;
  return `${min}–${max} pieces`;
}

function resolveTierForQuantity(product, quantity) {
  if (product.price === null) {
    return { index: -1, unitPrice: null };
  }
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  if (!Array.isArray(product.bulkPrices) || !product.bulkPrices.length) {
    return { index: -1, unitPrice: product.price };
  }
  const idx = product.bulkPrices.findIndex((tier) => {
    const min = Number(tier.minQty);
    const max =
      tier.maxQty === null || tier.maxQty === undefined
        ? Infinity
        : Number(tier.maxQty);
    return qty >= min && qty <= max;
  });
  if (idx === -1) {
    return { index: -1, unitPrice: product.price };
  }
  return {
    index: idx,
    unitPrice: product.bulkPrices[idx].price,
  };
}

function resolveAbsoluteUrl(relativePath, settings) {
  const base = (settings?.siteUrl || "").replace(/\/$/, "");
  if (base) return `${base}/${relativePath.replace(/^\//, "")}`;
  return relativePath;
}

function injectProductStructuredData(product, categoryName, stock, settings) {
  const existing = document.getElementById("product-json-ld");
  if (existing) existing.remove();

  const canonicalUrl = resolveAbsoluteUrl(
    `product.html?id=${encodeURIComponent(product.sku)}`,
    settings
  );

  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    category: categoryName,
    description: product.description || product.name,
  };

  if (Array.isArray(product.images) && product.images.length > 0) {
    schema.image = product.images.map((img) =>
      img.url.startsWith("https://")
        ? img.url
        : resolveAbsoluteUrl(img.url, settings)
    );
  }

  if (product.price !== null) {
    schema.offers = {
      "@type": "Offer",
      priceCurrency: "INR",
      price: String(product.price),
      availability: stock.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: canonicalUrl,
    };
  }

  const script = document.createElement("script");
  script.id = "product-json-ld";
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

function renderProductDetail(product, categoryMap, settings) {
  const root = document.getElementById("product-detail-root");
  if (!root) return;

  const categoryName = categoryMap.get(product.categoryId) || "Component";
  const stock = deriveStockInfo(product.stockQuantity);
  const images = Array.isArray(product.images) ? product.images : [];
  const hasPrice = product.price !== null;
  const pageTitle = `${product.name} (${product.sku}) | ${settings.shopName}`;
  const pageDesc = (product.description || product.name).slice(0, 155);
  const canonicalUrl = resolveAbsoluteUrl(
    `product.html?id=${encodeURIComponent(product.sku)}`,
    settings
  );

  document.title = pageTitle;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", pageDesc);
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) canonicalEl.setAttribute("href", canonicalUrl);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", pageTitle);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute("content", pageDesc);
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", canonicalUrl);
  const ogImage = document.querySelector('meta[property="og:image"]');
  if (ogImage && images.length > 0) {
    const imgUrl = images[0].url.startsWith("https://")
      ? images[0].url
      : resolveAbsoluteUrl(images[0].url, settings);
    ogImage.setAttribute("content", imgUrl);
  }

  injectProductStructuredData(product, categoryName, stock, settings);

  const specsEntries =
    product.specifications && typeof product.specifications === "object"
      ? Object.entries(product.specifications)
      : [];

  const specsHtml = specsEntries.length
    ? `
      <div class="detail-block">
        <h2 class="detail-block__title">Technical Specifications</h2>
        <table class="data-table">
          <tbody>
            ${specsEntries
              .map(
                ([key, val]) => `
              <tr>
                <th scope="row">${escapeHtml(key)}</th>
                <td>${escapeHtml(val)}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `
    : "";

  const hasBulkTiers =
    hasPrice &&
    Array.isArray(product.bulkPrices) &&
    product.bulkPrices.length > 0;

  const bulkHtml = hasBulkTiers
    ? `
      <div class="detail-block">
        <h2 class="detail-block__title">Bulk Pricing Tiers ${
          product.isDemo ? '<span class="badge badge--demo">Demo</span>' : ""
        }</h2>
        <table class="data-table" id="bulk-tiers-table">
          <thead>
            <tr>
              <th scope="col">Quantity</th>
              <th scope="col">Unit Price (INR)</th>
            </tr>
          </thead>
          <tbody>
            ${product.bulkPrices
              .map(
                (tier, idx) => `
              <tr data-tier-index="${idx}">
                <td>${escapeHtml(formatTierRange(tier))}</td>
                <td><strong>${escapeHtml(formatINR(tier.price))}</strong> / pc</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `
    : "";

  const mainMediaHtml =
    images.length > 0
      ? `<img
          id="detail-main-image"
          src="${escapeHtml(images[0].url)}"
          alt="${escapeHtml(images[0].alt || product.name)}"
          width="640"
          height="480"
          fetchpriority="high"
          decoding="async"
          data-photo-fallback
        />`
      : renderPhotoPlaceholderHtml("Photo coming soon");

  const thumbsHtml =
    images.length > 1
      ? `
      <div class="gallery-thumbs" role="group" aria-label="Product image thumbnails">
        ${images
          .map(
            (img, index) => `
          <button
            type="button"
            class="gallery-thumb"
            data-gallery-index="${index}"
            aria-pressed="${index === 0 ? "true" : "false"}"
            aria-label="View image ${index + 1} of ${images.length}"
          >
            <img src="${escapeHtml(img.url)}" alt="${escapeHtml(
              img.alt || product.name
            )}" width="72" height="54" data-photo-fallback />
          </button>
        `
          )
          .join("")}
      </div>
    `
      : "";

  const waControl = renderWhatsAppControlHtml(product, {
    id: "detail-wa-btn",
    label: "Enquire on WhatsApp",
    disabledLabel: "WhatsApp Unavailable",
    quantity: 1,
    unitPrice: product.price,
  });

  const stockDetailText =
    stock.quantity !== null && stock.quantity > 0
      ? `In Stock (${stock.quantity} available)`
      : stock.label;

  const estimatorHtml = hasPrice
    ? `
      <div class="qty-estimator">
        <label class="filter-label" for="enquiry-qty">Enquiry Qty:</label>
        <div class="qty-stepper">
          <button type="button" id="qty-dec" aria-label="Decrease quantity">&minus;</button>
          <input id="enquiry-qty" type="number" min="1" max="999" value="1" aria-label="Enquiry quantity" />
          <button type="button" id="qty-inc" aria-label="Increase quantity">+</button>
        </div>
        <div class="qty-estimator__summary" id="qty-estimate-text">
          Est. 1 pc: <strong>${escapeHtml(formatINR(product.price))}</strong>
        </div>
      </div>
    `
    : "";

  root.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="index.html">Home</a>
      <span aria-hidden="true">/</span>
      <a href="products.html">Catalogue</a>
      <span aria-hidden="true">/</span>
      <a href="products.html?category=${encodeURIComponent(
        product.categoryId
      )}">${escapeHtml(categoryName)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(product.sku)}</span>
    </nav>

    <div class="product-detail-layout">
      <div>
        <div class="gallery-main">
          ${mainMediaHtml}
        </div>
        ${thumbsHtml}
      </div>

      <div>
        <div class="detail-meta-row">
          <span class="badge badge--category">${escapeHtml(categoryName)}</span>
          <span class="sku-tag">SKU: ${escapeHtml(product.sku)}</span>
          ${product.isDemo ? '<span class="badge badge--demo">Demo</span>' : ""}
        </div>

        <h1 class="detail-title">${escapeHtml(product.name)}</h1>

        ${
          product.description
            ? `<p class="detail-description">${escapeHtml(
                product.description
              )}</p>`
            : ""
        }

        <div class="detail-order-card">
          <div class="detail-price-box">
            <span class="detail-price" id="detail-unit-price">${escapeHtml(
              formatINR(product.price)
            )}</span>
            <span class="stock-badge ${stock.badgeClass}">${escapeHtml(
    stockDetailText
  )}</span>
            ${
              product.isDemo && hasPrice
                ? '<span class="badge badge--demo">Demo price</span>'
                : ""
            }
          </div>

          ${estimatorHtml}

          <div class="detail-actions">
            ${waControl}
            <button type="button" class="btn btn--secondary" id="share-product-btn">
              ${getIconSvg("share")}
              <span>Share Product</span>
            </button>
          </div>

          ${
            !settings.whatsappNumber
              ? '<p class="detail-note">WhatsApp enquiry is disabled because the store WhatsApp number has not been configured yet.</p>'
              : '<p class="detail-note">Orders are handled via WhatsApp enquiry only. No online payment required.</p>'
          }
        </div>

        ${bulkHtml}
        ${specsHtml}
      </div>
    </div>
  `;

  attachImageFallbacks(root);

  // Quantity & bulk tier estimator
  const qtyInput = document.getElementById("enquiry-qty");
  const decBtn = document.getElementById("qty-dec");
  const incBtn = document.getElementById("qty-inc");
  const unitPriceEl = document.getElementById("detail-unit-price");
  const estimateEl = document.getElementById("qty-estimate-text");
  const bulkTable = document.getElementById("bulk-tiers-table");
  const waBtn = document.getElementById("detail-wa-btn");

  const updateEstimate = () => {
    if (!hasPrice) return;
    const qty = Math.max(
      1,
      Math.min(999, Math.floor(Number(qtyInput?.value) || 1))
    );
    if (qtyInput) qtyInput.value = String(qty);

    const { index, unitPrice } = resolveTierForQuantity(product, qty);
    if (unitPrice === null) return;
    const total = unitPrice * qty;

    if (unitPriceEl) {
      unitPriceEl.textContent = formatINR(unitPrice);
    }
    if (estimateEl) {
      estimateEl.innerHTML = `Est. ${qty} ${
        qty === 1 ? "pc" : "pcs"
      } (${escapeHtml(formatINR(unitPrice))}/pc): <strong>${escapeHtml(
        formatINR(total)
      )}</strong>`;
    }
    if (bulkTable) {
      bulkTable.querySelectorAll("[data-tier-index]").forEach((row) => {
        row.classList.toggle(
          "is-active-tier",
          Number(row.getAttribute("data-tier-index")) === index
        );
      });
    }
    if (waBtn && waBtn.tagName === "A") {
      const updated = buildWhatsAppEnquiry(
        product,
        settings,
        undefined,
        qty,
        unitPrice
      );
      if (updated.enabled) {
        waBtn.setAttribute("href", updated.url);
      }
    }
  };

  if (qtyInput) qtyInput.addEventListener("input", updateEstimate);
  if (decBtn && qtyInput) {
    decBtn.addEventListener("click", () => {
      qtyInput.value = String(Math.max(1, Number(qtyInput.value || 1) - 1));
      updateEstimate();
    });
  }
  if (incBtn && qtyInput) {
    incBtn.addEventListener("click", () => {
      qtyInput.value = String(Math.min(999, Number(qtyInput.value || 1) + 1));
      updateEstimate();
    });
  }

  // Thumbnail image switching
  const mainImg = document.getElementById("detail-main-image");
  const thumbBtns = root.querySelectorAll("[data-gallery-index]");
  thumbBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-gallery-index"));
      const chosen = images[idx];
      if (!chosen || !mainImg) return;
      mainImg.src = chosen.url;
      mainImg.alt = chosen.alt || product.name;
      thumbBtns.forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
    });
  });

  // Share button
  const shareBtn = document.getElementById("share-product-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      const shareUrl = getCanonicalProductLink(product.sku);
      if (navigator.share) {
        try {
          await navigator.share({
            title: `${product.name} — ${settings.shopName}`,
            text: `Check ${product.name} (SKU: ${product.sku}) at ${settings.shopName}`,
            url: shareUrl,
          });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast("Product link copied to clipboard.");
          return;
        } catch {
          // fallback below
        }
      }
      showToast(`Share URL: ${shareUrl}`);
    });
  }
}

function renderRelatedProducts(currentProduct, allProducts) {
  const section = document.getElementById("related-products-section");
  const grid = document.getElementById("related-products-grid");
  if (!section || !grid) return;

  const related = allProducts
    .filter(
      (p) =>
        p.sku !== currentProduct.sku &&
        p.categoryId === currentProduct.categoryId
    )
    .slice(0, 4);

  if (!related.length) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  renderProductGrid(grid, related);
}

async function loadProductDetail(normalizedSku, forceRefresh = false) {
  try {
    const [settings, categories, allProducts] = await Promise.all([
      loadPublicSettings(forceRefresh),
      getCategories(forceRefresh),
      getPublishedProducts(forceRefresh),
    ]);
    const product =
      allProducts.find((item) => item.sku === normalizedSku) || null;

    if (!product) {
      renderErrorState(
        "Product not found or unavailable",
        `We could not find a published product matching SKU "${normalizedSku}". It may be unlisted or removed.`
      );
      return;
    }

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    renderProductDetail(product, categoryMap, settings);
    renderRelatedProducts(product, allProducts);
  } catch (error) {
    console.error("Failed to load product detail:", error);
    renderErrorState(
      "Error loading product",
      "An error occurred while retrieving product details. Please try again.",
      {
        allowRetry: true,
        onRetry: () => loadProductDetail(normalizedSku, true),
      }
    );
  }
}

async function initProductDetailPage() {
  initSharedChrome();

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get("id");

  if (!rawId || !rawId.trim()) {
    renderErrorState(
      "No product specified",
      "Please select a product from the catalogue to view its specifications and pricing."
    );
    return;
  }

  const normalized = normalizeSku(rawId);
  if (!isValidSku(normalized)) {
    renderErrorState(
      "Invalid product ID",
      `The product SKU "${rawId}" is not in a valid format. Product IDs use letters, numbers, and hyphens only.`
    );
    return;
  }

  await loadProductDetail(normalized);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initProductDetailPage);
} else {
  initProductDetailPage();
}

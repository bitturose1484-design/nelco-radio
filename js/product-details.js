/**
 * Nelco Radio — Product Detail Page Controller (product.html?id=URL_ENCODED_SKU)
 *
 * Handles missing IDs, invalid SKU formats, unpublished/missing products,
 * image gallery switching, bulk pricing tiers, technical specs, share action,
 * WhatsApp enquiry button state, Product structured data, and related products.
 */

import {
  getCategories,
  getPublicSettings,
  getPublishedProductBySku,
  getPublishedProducts,
} from "./data-service.js";
import { initSharedChrome, renderProductCardHtml } from "./components.js";
import {
  buildProductUrl,
  deriveStockInfo,
  escapeHtml,
  formatINR,
  getIconSvg,
  isValidSku,
  normalizeSku,
  showToast,
} from "./utils.js";
import {
  getCanonicalProductLink,
  renderWhatsAppControlHtml,
} from "./whatsapp.js";

function renderErrorState(title, message) {
  const container = document.getElementById("product-detail-root");
  if (!container) return;

  document.title = `${title} | Nelco Radio`;
  container.innerHTML = `
    <div class="state-box" role="alert">
      <span class="badge badge--out-stock" style="margin-bottom:0.75rem;">Unavailable</span>
      <h1 class="state-box__title">${escapeHtml(title)}</h1>
      <p class="state-box__text">${escapeHtml(message)}</p>
      <div class="hero-actions" style="justify-content:center; margin-bottom:0;">
        <a class="btn btn--primary" href="products.html">Browse All Products</a>
        <a class="btn btn--secondary" href="index.html">Back to Home</a>
      </div>
    </div>
  `;
}

function formatTierRange(tier) {
  const min = Number(tier.minQty);
  const max = tier.maxQty === null || tier.maxQty === undefined ? null : Number(tier.maxQty);
  if (max === null) return `${min}+ pieces`;
  if (min === max) return `${min} piece`;
  return `${min}–${max} pieces`;
}

function injectProductStructuredData(product, categoryName, stock) {
  const existing = document.getElementById("product-json-ld");
  if (existing) existing.remove();

  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    category: categoryName,
    description: product.description,
    image: (product.images || []).map((img) => img.url),
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: String(product.price),
      availability: stock.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url: getCanonicalProductLink(product.sku),
    },
  };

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
  const stock = deriveStockInfo(
    product.stockQuantity,
    settings.lowStockThreshold
  );

  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [
          {
            url: "assets/images/products/accessories.jpg",
            alt: product.name,
          },
        ];

  // Update page metadata
  document.title = `${product.name} (${product.sku}) | ${settings.shopName}`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute("content", product.description.slice(0, 155));
  }
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) {
    canonicalEl.setAttribute("href", buildProductUrl(product.sku));
  }

  injectProductStructuredData(product, categoryName, stock);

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

  const bulkHtml =
    Array.isArray(product.bulkPrices) && product.bulkPrices.length > 0
      ? `
      <div class="detail-block">
        <h2 class="detail-block__title">Bulk Pricing Tiers ${
          product.isDemo ? '<span class="badge badge--demo">DEMO</span>' : ""
        }</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Quantity</th>
              <th scope="col">Unit Price (INR)</th>
            </tr>
          </thead>
          <tbody>
            ${product.bulkPrices
              .map(
                (tier) => `
              <tr>
                <td>${escapeHtml(formatTierRange(tier))}</td>
                <td><strong>${formatINR(tier.price)}</strong> / pc</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `
      : "";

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
            <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.alt || product.name)}" width="72" height="54" />
          </button>
        `
          )
          .join("")}
      </div>
    `
      : "";

  const waControl = renderWhatsAppControlHtml(product, {
    label: settings.whatsappNumber
      ? "Enquire on WhatsApp"
      : "WhatsApp Enquiry (Unavailable)",
  });

  root.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="index.html">Home</a>
      <span aria-hidden="true">/</span>
      <a href="products.html">Products</a>
      <span aria-hidden="true">/</span>
      <a href="products.html?category=${encodeURIComponent(product.categoryId)}">${escapeHtml(categoryName)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(product.sku)}</span>
    </nav>

    <div class="product-detail-layout">
      <div>
        <div class="gallery-main">
          <img
            id="detail-main-image"
            src="${escapeHtml(images[0].url)}"
            alt="${escapeHtml(images[0].alt || product.name)}"
            width="640"
            height="480"
          />
        </div>
        ${thumbsHtml}
      </div>

      <div>
        <div class="detail-meta-row">
          <span class="badge badge--category">${escapeHtml(categoryName)}</span>
          <span class="badge" style="background:var(--bg-surface);border:1px solid var(--border-subtle);color:var(--text-secondary);">SKU: ${escapeHtml(product.sku)}</span>
          ${product.isDemo ? '<span class="badge badge--demo">DEMO DATA</span>' : ""}
        </div>

        <h1 class="detail-title">${escapeHtml(product.name)}</h1>

        <div class="detail-price-box">
          <span class="detail-price">${formatINR(product.price)}</span>
          <span class="badge ${stock.badgeClass}">${escapeHtml(stock.label)}</span>
          ${product.isDemo ? '<span class="badge badge--demo">DEMO PRICE &amp; STOCK</span>' : ""}
        </div>

        <p style="color:var(--text-secondary); margin-top:0;">${escapeHtml(product.description)}</p>

        <div class="detail-actions">
          ${waControl}
          <button type="button" class="btn btn--secondary" id="share-product-btn">
            ${getIconSvg("share")}
            <span>Share Product</span>
          </button>
        </div>

        ${
          !settings.whatsappNumber
            ? '<p class="detail-note">WhatsApp ordering is disabled until the store owner configures a WhatsApp number in Settings.</p>'
            : '<p class="detail-note">Orders are handled via WhatsApp enquiry only. No online payment required.</p>'
        }

        ${bulkHtml}
        ${specsHtml}
      </div>
    </div>
  `;

  // Wire image gallery thumbnail switching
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

  // Wire Share button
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

function renderRelatedProducts(currentProduct, allProducts, categoryMap, lowStockThreshold) {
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
  grid.innerHTML = related
    .map((p) => renderProductCardHtml(p, categoryMap, lowStockThreshold))
    .join("");
}

async function initProductDetailPage() {
  initSharedChrome();
  const settings = getPublicSettings();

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

  try {
    const [categories, product, allProducts] = await Promise.all([
      getCategories(),
      getPublishedProductBySku(normalized),
      getPublishedProducts(),
    ]);

    if (!product) {
      renderErrorState(
        "Product not found or unavailable",
        `We could not find a published product matching SKU "${normalized}". It may be unlisted or removed.`
      );
      return;
    }

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    renderProductDetail(product, categoryMap, settings);
    renderRelatedProducts(
      product,
      allProducts,
      categoryMap,
      settings.lowStockThreshold
    );
  } catch (error) {
    console.error("Failed to load product detail:", error);
    renderErrorState(
      "Error loading product",
      "An error occurred while retrieving product details. Please refresh the page and try again."
    );
  }
}

document.addEventListener("DOMContentLoaded", initProductDetailPage);

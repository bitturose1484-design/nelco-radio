/**
 * Nelco Radio — Store Administrator Controller (/admin)
 *
 * Security-first controller:
 * - Refuses access cleanly with an explicit Configuration Blocker when Firebase is unconfigured.
 * - Enforces authenticated + verified-email checks on client session while relying strictly
 *   on Firestore & Storage Security Rules for authoritative backend enforcement.
 */

import { getShopConfig, isFirebaseConfigured } from "./config.js";
import { validateBulkPrices } from "./data-service.js";
import {
  createProductAdmin,
  deleteCategoryAdmin,
  deleteImageIfUnreferenced,
  deleteProductAdmin,
  fetchAllCategoriesAdmin,
  fetchAllProductsAdmin,
  fetchPublicShopSettingsFromFirestore,
  observeAdminAuth,
  resendAdminVerificationEmail,
  resetAdminPassword,
  saveCategoryAdmin,
  savePublicShopSettingsAdmin,
  signInAdmin,
  signOutAdmin,
  updateProductAdmin,
  uploadProductImageAdmin,
} from "./firebase-client.js";
import {
  deriveStockInfo,
  escapeHtml,
  formatINR,
  isSafeImageUrl,
  isValidSku,
  normalizeSku,
  parseValidPrice,
  parseValidQuantity,
  showToast,
} from "./utils.js";

const adminState = {
  user: null,
  products: [],
  categories: [],
  editingProductSku: null,
  editingWasPublished: false,
  uploadedImagePath: "",
};

function setAlert(el, message = "") {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = message;
}

function parseSpecsTextarea(rawText) {
  const specs = {};
  const lines = String(rawText || "").split(/\r?\n/);
  for (const line of lines) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key && val) specs[key] = val;
  }
  return specs;
}

function formatSpecsTextarea(specs) {
  if (!specs || typeof specs !== "object") return "";
  return Object.entries(specs)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

function parseBulkTextarea(rawText, basePrice) {
  const rows = [];
  const lines = String(rawText || "").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [minStr, maxStr, priceStr] = trimmed.split(",").map((s) => s.trim());
    rows.push({
      minQty: Number(minStr),
      maxQty: maxStr === "" || maxStr === undefined ? null : Number(maxStr),
      price: Number(priceStr),
    });
  }
  return validateBulkPrices(rows, basePrice);
}

function formatBulkTextarea(bulkPrices) {
  if (!Array.isArray(bulkPrices)) return "";
  return bulkPrices
    .map(
      (tier) =>
        `${tier.minQty},${tier.maxQty === null || tier.maxQty === undefined ? "" : tier.maxQty},${tier.price}`
    )
    .join("\n");
}

function renderSummaryMetrics() {
  const lowThreshold = getShopConfig().lowStockThreshold || 5;
  const total = adminState.products.length;
  const published = adminState.products.filter((p) => p.status === "published").length;
  const drafts = adminState.products.filter((p) => p.status !== "published").length;
  const out = adminState.products.filter((p) => (p.stockQuantity ?? 0) <= 0).length;
  const low = adminState.products.filter(
    (p) => (p.stockQuantity ?? 0) > 0 && p.stockQuantity <= lowThreshold
  ).length;

  const map = {
    "stat-total": total,
    "stat-published": published,
    "stat-drafts": drafts,
    "stat-out": out,
    "stat-low": low,
    "stat-cats": adminState.categories.length,
  };
  for (const [id, val] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }
}

function renderProductsList() {
  const host = document.getElementById("admin-products-list");
  if (!host) return;

  const query = (document.getElementById("admin-product-search")?.value || "")
    .trim()
    .toLowerCase();
  const statusFilter = document.getElementById("admin-product-status")?.value || "all";

  const filtered = adminState.products.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (query) {
      const hay = `${p.sku || ""} ${p.name || ""}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    host.innerHTML = `<div class="state-box"><p class="state-box__text">No matching products found.</p></div>`;
    return;
  }

  host.innerHTML = filtered
    .map((p) => {
      const stock = deriveStockInfo(p.stockQuantity);
      return `
        <article class="panel admin-item-card">
          <div class="admin-item-card__meta">
            <div class="detail-meta-row">
              <span class="sku-tag">${escapeHtml(p.sku)}</span>
              <span class="badge ${p.status === "published" ? "badge--category" : "badge--demo"}">${escapeHtml(p.status)}</span>
              ${p.featured ? '<span class="badge badge--category">Featured</span>' : ""}
              <span class="stock-badge ${stock.badgeClass}">${escapeHtml(stock.label)} (${p.stockQuantity ?? 0})</span>
            </div>
            <strong>${escapeHtml(p.name)}</strong>
            <span class="detail-note">${escapeHtml(formatINR(p.price))} &middot; Category: ${escapeHtml(p.categoryId || "unassigned")}</span>
          </div>
          <div class="admin-item-card__actions">
            <button type="button" class="btn btn--secondary btn--sm" data-edit-sku="${escapeHtml(p.sku)}">Edit</button>
            <button type="button" class="btn btn--ghost btn--sm" data-delete-sku="${escapeHtml(p.sku)}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCategoriesList() {
  const host = document.getElementById("admin-categories-list");
  const selectEl = document.getElementById("prod-category");
  if (selectEl) {
    selectEl.innerHTML = adminState.categories
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join("");
  }
  if (!host) return;

  if (!adminState.categories.length) {
    host.innerHTML = `<div class="state-box"><p class="state-box__text">No categories configured yet.</p></div>`;
    return;
  }

  host.innerHTML = adminState.categories
    .map(
      (cat) => `
      <article class="panel admin-item-card">
        <div class="admin-item-card__meta">
          <div class="detail-meta-row">
            <span class="sku-tag">${escapeHtml(cat.id)}</span>
            <span class="badge ${cat.enabled ? "badge--category" : "badge--demo"}">${cat.enabled ? "Enabled" : "Disabled"}</span>
          </div>
          <strong>${escapeHtml(cat.name)}</strong>
          <span class="detail-note">Order: ${escapeHtml(cat.order)}</span>
        </div>
        <div class="admin-item-card__actions">
          <button type="button" class="btn btn--secondary btn--sm" data-edit-cat="${escapeHtml(cat.id)}">Edit</button>
          <button type="button" class="btn btn--ghost btn--sm" data-delete-cat="${escapeHtml(cat.id)}">Delete</button>
        </div>
      </article>
    `
    )
    .join("");
}

function openProductModal(product = null) {
  const modal = document.getElementById("admin-product-modal");
  const form = document.getElementById("admin-product-form");
  const errEl = document.getElementById("prod-form-error");
  if (!modal || !form) return;

  setAlert(errEl, "");
  adminState.editingProductSku = product ? product.sku : null;
  adminState.editingWasPublished = Boolean(product && product.status === "published");
  adminState.uploadedImagePath = product?.images?.[0]?.storagePath || "";

  const skuInput = document.getElementById("prod-sku");
  skuInput.value = product ? product.sku : "";
  skuInput.disabled = Boolean(product);

  document.getElementById("prod-name").value = product ? product.name : "";
  document.getElementById("prod-category").value =
    product?.categoryId || adminState.categories[0]?.id || "";
  document.getElementById("prod-price").value =
    product?.price !== null && product?.price !== undefined ? String(product.price) : "";
  document.getElementById("prod-stock").value =
    product?.stockQuantity !== null && product?.stockQuantity !== undefined
      ? String(product.stockQuantity)
      : "0";
  document.getElementById("prod-status").value = product?.status || "draft";
  document.getElementById("prod-featured").checked = Boolean(product?.featured);
  document.getElementById("prod-description").value = product?.description || "";
  document.getElementById("prod-image-url").value = product?.images?.[0]?.url || "";
  document.getElementById("prod-specs-text").value = formatSpecsTextarea(product?.specifications);
  document.getElementById("prod-bulk-text").value = formatBulkTextarea(product?.bulkPrices);
  document.getElementById("prod-upload-progress").textContent = "";

  modal.hidden = false;
  (product ? document.getElementById("prod-name") : skuInput).focus();
}

function closeProductModal() {
  const modal = document.getElementById("admin-product-modal");
  if (modal) modal.hidden = true;
}

async function refreshAdminWorkspace() {
  const statusBanner = document.getElementById("admin-status-banner");
  setAlert(statusBanner, "");
  try {
    const [products, categories, shopSettings] = await Promise.all([
      fetchAllProductsAdmin(),
      fetchAllCategoriesAdmin(),
      fetchPublicShopSettingsFromFirestore(),
    ]);
    adminState.products = products;
    adminState.categories = categories;
    renderSummaryMetrics();
    renderProductsList();
    renderCategoriesList();

    if (shopSettings) {
      document.getElementById("set-phone").value = shopSettings.phone || "";
      document.getElementById("set-whatsapp").value = shopSettings.whatsappNumber || "";
      document.getElementById("set-hours").value = shopSettings.openingHours || "";
      document.getElementById("set-delivery-enabled").checked = Boolean(
        shopSettings.deliveryEnabled
      );
      document.getElementById("set-delivery-rules").value =
        shopSettings.deliveryRules || "";
    }
  } catch (err) {
    setAlert(
      statusBanner,
      err?.message || "Unable to load Firestore admin data. Verify rules and permissions."
    );
  }
}

function bindConfiguredAdminHandlers() {
  const authAlert = document.getElementById("admin-auth-alert");
  const statusBanner = document.getElementById("admin-status-banner");
  const loginForm = document.getElementById("admin-login-form");
  const resetBtn = document.getElementById("admin-reset-btn");
  const logoutBtn = document.getElementById("admin-logout-btn");
  const verifySignoutBtn = document.getElementById("admin-verify-signout-btn");
  const resendVerifyBtn = document.getElementById("admin-resend-verify-btn");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAlert(authAlert, "");
      const email = document.getElementById("admin-email").value;
      const password = document.getElementById("admin-password").value;
      try {
        await signInAdmin(email, password);
      } catch (err) {
        setAlert(authAlert, err?.message || "Sign-in failed.");
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", async () => {
      const email = document.getElementById("admin-email").value.trim();
      if (!email) {
        setAlert(authAlert, "Enter your administrator email first to send a password reset.");
        return;
      }
      try {
        await resetAdminPassword(email);
        showToast("Password reset email sent if account exists.");
      } catch (err) {
        setAlert(authAlert, err?.message || "Could not send password reset email.");
      }
    });
  }

  const doSignOut = () => signOutAdmin().catch(() => {});
  logoutBtn?.addEventListener("click", doSignOut);
  verifySignoutBtn?.addEventListener("click", doSignOut);
  resendVerifyBtn?.addEventListener("click", async () => {
    if (!adminState.user) return;
    try {
      await resendAdminVerificationEmail(adminState.user);
      showToast("Verification email dispatched.");
    } catch (err) {
      setAlert(authAlert, err?.message || "Failed to send verification email.");
    }
  });

  // Tab navigation
  document.querySelectorAll("[data-admin-tab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.getAttribute("data-admin-tab");
      document.querySelectorAll("[data-admin-tab]").forEach((b) => {
        const active = b === tabBtn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
        panel.hidden = panel.id !== `tab-${target}`;
      });
    });
  });

  document.getElementById("admin-refresh-btn")?.addEventListener("click", refreshAdminWorkspace);
  document.getElementById("admin-product-search")?.addEventListener("input", renderProductsList);
  document.getElementById("admin-product-status")?.addEventListener("change", renderProductsList);
  document.getElementById("admin-new-product-btn")?.addEventListener("click", () => openProductModal(null));
  document.getElementById("admin-modal-close")?.addEventListener("click", closeProductModal);
  document.getElementById("prod-cancel-btn")?.addEventListener("click", closeProductModal);

  document.getElementById("admin-products-list")?.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-edit-sku]");
    if (editBtn) {
      const sku = editBtn.getAttribute("data-edit-sku");
      const found = adminState.products.find((p) => p.sku === sku);
      if (found) openProductModal(found);
      return;
    }

    const delBtn = e.target.closest("[data-delete-sku]");
    if (delBtn) {
      const sku = delBtn.getAttribute("data-delete-sku");
      if (!window.confirm(`Delete product ${sku}? This cannot be undone.`)) return;
      try {
        const target = adminState.products.find((p) => p.sku === sku);
        await deleteProductAdmin(sku);
        const remaining = adminState.products.filter((p) => p.sku !== sku);
        for (const img of target?.images || []) {
          if (img?.storagePath) {
            await deleteImageIfUnreferenced(img.storagePath, remaining);
          }
        }
        showToast(`Deleted ${sku}.`);
        await refreshAdminWorkspace();
      } catch (err) {
        setAlert(statusBanner, err?.message || "Failed to delete product.");
      }
    }
  });

  document.getElementById("prod-image-file")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sku = adminState.editingProductSku || document.getElementById("prod-sku").value;
    const progEl = document.getElementById("prod-upload-progress");
    const errEl = document.getElementById("prod-form-error");
    setAlert(errEl, "");
    try {
      const res = await uploadProductImageAdmin(sku, file, (pct) => {
        if (progEl) progEl.textContent = `Uploading image: ${pct}%`;
      });
      document.getElementById("prod-image-url").value = res.url;
      adminState.uploadedImagePath = res.storagePath;
      if (progEl) progEl.textContent = "Image uploaded. Save product to persist.";
    } catch (err) {
      if (progEl) progEl.textContent = "";
      setAlert(errEl, err?.message || "Image upload failed.");
    }
  });

  document.getElementById("admin-product-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("prod-form-error");
    setAlert(errEl, "");

    const sku = normalizeSku(document.getElementById("prod-sku").value);
    const name = document.getElementById("prod-name").value.trim();
    const categoryId = document.getElementById("prod-category").value.trim();
    const rawPrice = document.getElementById("prod-price").value;
    const price = rawPrice === "" ? null : parseValidPrice(rawPrice);
    const stockQuantity = parseValidQuantity(document.getElementById("prod-stock").value);
    const status = document.getElementById("prod-status").value === "published" ? "published" : "draft";
    const featured = document.getElementById("prod-featured").checked;
    const description = document.getElementById("prod-description").value.trim();
    const imageUrl = document.getElementById("prod-image-url").value.trim();
    const specifications = parseSpecsTextarea(document.getElementById("prod-specs-text").value);
    const bulkPrices = parseBulkTextarea(document.getElementById("prod-bulk-text").value, price);

    if (!isValidSku(sku) || !name || !categoryId || stockQuantity === null) {
      setAlert(errEl, "Provide valid uppercase SKU, name, category, and non-negative integer stock.");
      return;
    }
    if (imageUrl && !isSafeImageUrl(imageUrl)) {
      setAlert(errEl, "Image URL must start with https:// or assets/.");
      return;
    }

    const payload = {
      sku,
      name,
      categoryId,
      description,
      price,
      stockQuantity,
      images: imageUrl ? [{ url: imageUrl, storagePath: adminState.uploadedImagePath || "", alt: name }] : [],
      specifications,
      bulkPrices,
      featured,
      status,
    };

    try {
      if (adminState.editingProductSku) {
        await updateProductAdmin(adminState.editingProductSku, payload, adminState.editingWasPublished);
        showToast(`Updated ${sku}.`);
      } else {
        await createProductAdmin(payload);
        showToast(`Created ${sku}.`);
      }
      closeProductModal();
      await refreshAdminWorkspace();
    } catch (err) {
      setAlert(errEl, err?.message || "Failed to save product.");
    }
  });

  document.getElementById("admin-categories-list")?.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-edit-cat]");
    if (editBtn) {
      const cat = adminState.categories.find((c) => c.id === editBtn.getAttribute("data-edit-cat"));
      if (cat) {
        document.getElementById("cat-id-input").value = cat.id;
        document.getElementById("cat-name-input").value = cat.name;
        document.getElementById("cat-order-input").value = String(cat.order ?? 1);
        document.getElementById("cat-enabled-input").checked = cat.enabled !== false;
      }
      return;
    }

    const delBtn = e.target.closest("[data-delete-cat]");
    if (delBtn) {
      const id = delBtn.getAttribute("data-delete-cat");
      if (!window.confirm(`Delete category "${id}"?`)) return;
      try {
        await deleteCategoryAdmin(id);
        showToast(`Deleted category ${id}.`);
        await refreshAdminWorkspace();
      } catch (err) {
        setAlert(statusBanner, err?.message || "Cannot delete category.");
      }
    }
  });

  document.getElementById("admin-category-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await saveCategoryAdmin(document.getElementById("cat-id-input").value, {
        name: document.getElementById("cat-name-input").value,
        order: Number(document.getElementById("cat-order-input").value),
        enabled: document.getElementById("cat-enabled-input").checked,
      });
      showToast("Category saved.");
      await refreshAdminWorkspace();
    } catch (err) {
      setAlert(statusBanner, err?.message || "Failed to save category.");
    }
  });

  document.getElementById("admin-settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await savePublicShopSettingsAdmin({
        phone: document.getElementById("set-phone").value,
        whatsapp: document.getElementById("set-whatsapp").value,
        hours: document.getElementById("set-hours").value,
        delivery: {
          enabled: document.getElementById("set-delivery-enabled").checked,
          rules: document.getElementById("set-delivery-rules").value,
        },
      });
      showToast("Shop settings saved.");
    } catch (err) {
      setAlert(statusBanner, err?.message || "Failed to save shop settings.");
    }
  });
}

async function initAdminPage() {
  const blocker = document.getElementById("admin-config-blocker");
  const authSection = document.getElementById("admin-auth-section");
  const workspace = document.getElementById("admin-workspace");
  const loginForm = document.getElementById("admin-login-form");
  const verifyBox = document.getElementById("admin-verify-box");
  const verifyText = document.getElementById("admin-verify-text");
  const userEmailEl = document.getElementById("admin-user-email");

  if (!isFirebaseConfigured()) {
    if (blocker) blocker.hidden = false;
    if (authSection) authSection.hidden = true;
    if (workspace) workspace.hidden = true;
    return;
  }

  bindConfiguredAdminHandlers();

  try {
    await observeAdminAuth(async (user) => {
      adminState.user = user;

      if (!user) {
        blocker.hidden = true;
        workspace.hidden = true;
        authSection.hidden = false;
        loginForm.hidden = false;
        verifyBox.hidden = true;
        return;
      }

      if (!user.emailVerified) {
        blocker.hidden = true;
        workspace.hidden = true;
        authSection.hidden = false;
        loginForm.hidden = true;
        verifyBox.hidden = false;
        verifyText.textContent = `Signed in as ${user.email}, but this email address is not verified yet. Verify your email before accessing administrator operations.`;
        return;
      }

      blocker.hidden = true;
      authSection.hidden = true;
      workspace.hidden = false;
      if (userEmailEl) {
        userEmailEl.textContent = `Signed in & verified: ${user.email}`;
      }
      await refreshAdminWorkspace();
    });
  } catch (err) {
    authSection.hidden = false;
    setAlert(document.getElementById("admin-auth-alert"), err?.message || "Authentication service unavailable.");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAdminPage);
} else {
  initAdminPage();
}

/**
 * Nelco Radio — Modular Firebase Integration Client
 *
 * Loads official Firebase Modular JS SDK packages dynamically ONLY when
 * isFirebaseConfigured() returns true. Prevents external network traffic in
 * Demo Mode and enforces clean separation between Demo and Production modes.
 */

import { FIREBASE_CONFIG, FIREBASE_SDK_VERSION, isFirebaseConfigured } from "./config.js";
import { isSafeImageUrl, isValidSku, normalizeSku } from "./utils.js";

const CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

let servicesPromise = null;

function requireConfigured() {
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase is not configured. Populate FIREBASE_CONFIG in js/config.js to connect."
    );
  }
}

function toIsoDate(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value?.toDate === "function") {
    return value.toDate().toISOString();
  }
  return null;
}

/**
 * Lazily initializes Firebase App, Auth, Firestore, and Storage instances.
 */
export async function getFirebaseServices() {
  requireConfigured();
  if (!servicesPromise) {
    servicesPromise = (async () => {
      const [appMod, authMod, fsMod, stMod] = await Promise.all([
        import(`${CDN_BASE}/firebase-app.js`),
        import(`${CDN_BASE}/firebase-auth.js`),
        import(`${CDN_BASE}/firebase-firestore.js`),
        import(`${CDN_BASE}/firebase-storage.js`),
      ]);

      const app = appMod.getApps().length
        ? appMod.getApp()
        : appMod.initializeApp(FIREBASE_CONFIG);

      return {
        app,
        auth: authMod.getAuth(app),
        db: fsMod.getFirestore(app),
        storage: stMod.getStorage(app),
        authMod,
        fsMod,
        stMod,
      };
    })().catch((err) => {
      servicesPromise = null;
      throw err;
    });
  }
  return servicesPromise;
}

/**
 * Public Storefront Firestore Queries
 */
export async function fetchEnabledCategoriesFromFirestore() {
  const { db, fsMod } = await getFirebaseServices();
  const q = fsMod.query(
    fsMod.collection(db, "categories"),
    fsMod.where("enabled", "==", true),
    fsMod.orderBy("order", "asc")
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
}

export async function fetchPublishedProductsFromFirestore() {
  const { db, fsMod } = await getFirebaseServices();
  const q = fsMod.query(
    fsMod.collection(db, "products"),
    fsMod.where("status", "==", "published")
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      ...data,
      sku: docSnap.id,
      createdAt: toIsoDate(data.createdAt),
      updatedAt: toIsoDate(data.updatedAt),
      publishedAt: toIsoDate(data.publishedAt),
    };
  });
}

export async function fetchPublishedProductBySkuFromFirestore(rawSku) {
  const sku = normalizeSku(rawSku);
  if (!isValidSku(sku)) return null;
  const { db, fsMod } = await getFirebaseServices();
  const q = fsMod.query(
    fsMod.collection(db, "products"),
    fsMod.where("sku", "==", sku),
    fsMod.where("status", "==", "published"),
    fsMod.limit(1)
  );
  const snap = await fsMod.getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  const data = docSnap.data();
  return {
    ...data,
    sku: docSnap.id,
    createdAt: toIsoDate(data.createdAt),
    updatedAt: toIsoDate(data.updatedAt),
    publishedAt: toIsoDate(data.publishedAt),
  };
}

export async function fetchPublicShopSettingsFromFirestore() {
  const { db, fsMod } = await getFirebaseServices();
  const snap = await fsMod.getDoc(fsMod.doc(db, "publicSettings", "shop"));
  if (!snap.exists()) return null;
  const data = snap.data();
  const deliveryObj =
    data.delivery && typeof data.delivery === "object" ? data.delivery : {};

  return {
    phone: typeof data.phone === "string" ? data.phone.trim() : "",
    whatsappNumber: typeof data.whatsapp === "string" ? data.whatsapp.trim() : "",
    openingHours: typeof data.hours === "string" ? data.hours.trim() : "",
    deliveryEnabled: deliveryObj.enabled === true,
    deliveryRules:
      typeof deliveryObj.rules === "string" ? deliveryObj.rules.trim() : "",
  };
}

/**
 * Admin Auth Operations
 */
export async function observeAdminAuth(callback) {
  const { auth, authMod } = await getFirebaseServices();
  return authMod.onAuthStateChanged(auth, callback);
}

export async function signInAdmin(email, password) {
  const { auth, authMod } = await getFirebaseServices();
  return authMod.signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutAdmin() {
  const { auth, authMod } = await getFirebaseServices();
  return authMod.signOut(auth);
}

export async function resetAdminPassword(email) {
  const { auth, authMod } = await getFirebaseServices();
  return authMod.sendPasswordResetEmail(auth, email.trim());
}

export async function resendAdminVerificationEmail(user) {
  const { authMod } = await getFirebaseServices();
  return authMod.sendEmailVerification(user);
}

/**
 * Admin Product, Category, Settings & Image Operations
 */
export async function fetchAllProductsAdmin() {
  const { db, fsMod } = await getFirebaseServices();
  const snap = await fsMod.getDocs(fsMod.collection(db, "products"));
  return snap.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      ...data,
      sku: docSnap.id,
      createdAt: toIsoDate(data.createdAt),
      updatedAt: toIsoDate(data.updatedAt),
      publishedAt: toIsoDate(data.publishedAt),
    };
  });
}

export async function fetchAllCategoriesAdmin() {
  const { db, fsMod } = await getFirebaseServices();
  const q = fsMod.query(
    fsMod.collection(db, "categories"),
    fsMod.orderBy("order", "asc")
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
}

export async function createProductAdmin(productPayload) {
  const sku = normalizeSku(productPayload.sku);
  if (!isValidSku(sku)) {
    throw new Error("Invalid SKU format.");
  }

  const { db, fsMod } = await getFirebaseServices();
  const ref = fsMod.doc(db, "products", sku);
  const existing = await fsMod.getDoc(ref);
  if (existing.exists()) {
    throw new Error(`SKU "${sku}" already exists and cannot be overwritten.`);
  }

  const nowTs = fsMod.serverTimestamp();
  const status = productPayload.status === "published" ? "published" : "draft";
  await fsMod.setDoc(ref, {
    ...productPayload,
    sku,
    status,
    createdAt: nowTs,
    updatedAt: nowTs,
    publishedAt: status === "published" ? nowTs : null,
  });
}

export async function updateProductAdmin(rawSku, productPayload, wasPublishedBefore) {
  const sku = normalizeSku(rawSku);
  if (!isValidSku(sku)) {
    throw new Error("Invalid immutable SKU.");
  }
  const { db, fsMod } = await getFirebaseServices();
  const ref = fsMod.doc(db, "products", sku);
  const existing = await fsMod.getDoc(ref);
  if (!existing.exists()) {
    throw new Error(`Product "${sku}" does not exist.`);
  }

  const nowTs = fsMod.serverTimestamp();
  const status = productPayload.status === "published" ? "published" : "draft";
  const nextPublishedAt =
    status === "published"
      ? existing.data().publishedAt || nowTs
      : null;

  await fsMod.updateDoc(ref, {
    ...productPayload,
    sku,
    status,
    updatedAt: nowTs,
    publishedAt: nextPublishedAt,
  });
}

export async function deleteProductAdmin(rawSku) {
  const sku = normalizeSku(rawSku);
  const { db, fsMod } = await getFirebaseServices();
  await fsMod.deleteDoc(fsMod.doc(db, "products", sku));
}

export async function saveCategoryAdmin(categoryId, categoryData) {
  const { db, fsMod } = await getFirebaseServices();
  const cleanId = String(categoryId || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!cleanId) throw new Error("Category ID cannot be empty.");

  await fsMod.setDoc(fsMod.doc(db, "categories", cleanId), {
    name: String(categoryData.name || "").trim(),
    order: Number.isFinite(Number(categoryData.order)) ? Number(categoryData.order) : 10,
    enabled: categoryData.enabled !== false,
  });
}

export async function deleteCategoryAdmin(categoryId) {
  const { db, fsMod } = await getFirebaseServices();
  const refCheck = fsMod.query(
    fsMod.collection(db, "products"),
    fsMod.where("categoryId", "==", categoryId),
    fsMod.limit(1)
  );
  const snap = await fsMod.getDocs(refCheck);
  if (!snap.empty) {
    throw new Error(
      "Cannot delete a category still referenced by products. Reassign products first."
    );
  }
  await fsMod.deleteDoc(fsMod.doc(db, "categories", categoryId));
}

export async function savePublicShopSettingsAdmin(settingsPayload) {
  const { db, fsMod } = await getFirebaseServices();
  await fsMod.setDoc(fsMod.doc(db, "publicSettings", "shop"), {
    phone: String(settingsPayload.phone || "").trim(),
    whatsapp: String(settingsPayload.whatsapp || "").trim(),
    hours: String(settingsPayload.hours || "").trim(),
    delivery: {
      enabled: settingsPayload.delivery?.enabled === true,
      rules: String(settingsPayload.delivery?.rules || "").trim(),
    },
  });
}

export function validateUploadFile(file) {
  if (!file) throw new Error("No image file selected.");
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    throw new Error("Unsupported file type. Upload JPEG, PNG, WebP, or AVIF.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image size exceeds the 2 MB Storage upload limit.");
  }
}

export async function uploadProductImageAdmin(sku, file, onProgress) {
  validateUploadFile(file);
  const normalized = normalizeSku(sku);
  if (!isValidSku(normalized)) {
    throw new Error("Enter a valid SKU before uploading images.");
  }

  const { storage, stMod } = await getFirebaseServices();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `products/${normalized}/${Date.now()}-${safeName}`;
  const storageRef = stMod.ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = stMod.uploadBytesResumable(storageRef, file, {
      contentType: file.type,
    });
    task.on(
      "state_changed",
      (snapshot) => {
        if (typeof onProgress === "function" && snapshot.totalBytes > 0) {
          onProgress(
            Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          );
        }
      },
      (err) => reject(err),
      async () => {
        try {
          const url = await stMod.getDownloadURL(task.snapshot.ref);
          if (!isSafeImageUrl(url)) {
            throw new Error("Uploaded download URL failed validation.");
          }
          resolve({ url, storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function deleteImageIfUnreferenced(storagePath, allProducts = []) {
  if (!storagePath || !storagePath.startsWith("products/")) return false;
  const stillUsed = allProducts.some(
    (prod) =>
      Array.isArray(prod.images) &&
      prod.images.some((img) => img && img.storagePath === storagePath)
  );
  if (stillUsed) return false;

  const { storage, stMod } = await getFirebaseServices();
  await stMod.deleteObject(stMod.ref(storage, storagePath));
  return true;
}

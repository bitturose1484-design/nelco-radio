# Nelco Radio — Electronics & Robotics Storefront

**Your Local Hub for Electronics & Robotics Components**  
Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India.

> **Branch:** `ui-redesign-fix`  
> **Active Mode:** Demo Mode (`sample-data/*.json` — Firebase configuration intentionally left empty until project credentials and verified administrator email are supplied).

## 1. Architecture & Features

- **Five-Scene Cinematic Introduction (`css/intro.css`, `js/intro.js`):** Non-blocking SVG/CSS opening sequence with persistent `Skip Intro` (`Esc`), `sessionStorage` returning-visit bypass, `Replay Intro` controls, zero blocking videos/audio, and `prefers-reduced-motion: reduce` support.
- **Dark-Cinematic Design System (`css/style.css`, `css/responsive.css`):** Obsidian/graphite tokens (`#090C11`, `#111620`, `#171E2B`), electric-blue/cyan highlights (`#1D4ED8`, `#22D3EE`), studio-tray framing (`#EEF2F6`) for SKU-specific `.webp` cutouts, and dark grid `"Photo coming soon"` placeholders.
- **Public Storefront Pages:**
  - `index.html`: Header/Search, Hero workbench banner, `#about` Brand Introduction, Component Categories, 4 Featured Products, 4 New Arrivals (`publishedAt`), Why Nelco Radio, `#showcase` 3-panel Editorial Hardware Showcase, Store Contact block, Footer.
  - `products.html`: Horizontal category chips (`360px`-safe), search (name/SKU/specs), Category, Availability, **Featured Products Only**, INR price range, sorting, active filter chips, `Load More` pagination, URL query sync (`pushState`/`popstate`), and scroll position restoration.
  - `product.html`: Shareable URL (`product.html?id=URL_ENCODED_SKU`), gallery thumbnails, specs table, bulk pricing estimator, Share button, WhatsApp enquiry safety guard, related products, draft/invalid SKU recovery, dynamic canonical/OG/JSON-LD.
  - `contact.html`: Verified Dumka store address, directions link, Google Maps embed with clean fallback, conditional phone/WhatsApp/hours & delivery section.
- **Firebase & Admin Preparation:**
  - `admin/index.html`, `css/admin.css`, `js/admin.js`, `js/firebase-client.js`
  - `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json`
  - `/admin/` enforces a fail-closed `"Firebase Configuration Is Not Set"` blocker until real Firebase credentials and the verified admin email allowlist are configured.

## 2. Folder Structure

```text
nelco-radio/
├── index.html
├── products.html
├── product.html
├── contact.html
├── admin/
│   └── index.html
├── css/
│   ├── style.css
│   ├── responsive.css
│   ├── intro.css
│   └── admin.css
├── js/
│   ├── config.js
│   ├── utils.js
│   ├── data-service.js
│   ├── firebase-client.js
│   ├── whatsapp.js
│   ├── components.js
│   ├── intro.js
│   ├── main.js
│   ├── products.js
│   ├── product-details.js
│   ├── contact.js
│   └── admin.js
├── assets/
│   ├── logo/
│   ├── icons/
│   └── images/
├── sample-data/
├── firestore.rules
├── storage.rules
├── firestore.indexes.json
├── firebase.json
├── robots.txt
└── sitemap.xml
```

## 3. Running Locally

Because the app uses native ES Modules (`<script type="module">`), serve via HTTP rather than `file://`:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`.

## 4. Remaining Steps Before Enabling Firebase / Admin Production Mode

1. Populate `FIREBASE_CONFIG` inside `js/config.js` with your real Firebase Web App credentials.
2. Insert your single verified admin email into `isAdmin()` in both `firestore.rules` and `storage.rules` (replacing `[]`).
3. Enable Firebase Authentication (Email/Password + verified email), Cloud Firestore, and Firebase Storage, then deploy rules & indexes (`firestore.rules`, `storage.rules`, `firestore.indexes.json`).
4. Configure verified store contact fields (`phone`, `whatsapp`, `hours`, `delivery`) in `publicSettings/shop` via `/admin/`.

## 5. Git Workflow

- **Active branch:** `ui-redesign-fix`
- **Repository:** `https://github.com/bitturose1484-design/nelco-radio` (observed `PUBLIC` on GitHub — toggle visibility in GitHub Settings if private visibility is desired)

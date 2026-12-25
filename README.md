# Nelco Radio — Electronics & Robotics Storefront

**Your Local Hub for Electronics & Robotics Components**  
Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India.

> **Current Stage:** Stage 1 — Storefront Audit, Fixes & Smooth UI (Local JSON Demo Mode; Firebase Stage 2 pending approval).

## 1. Project Overview

Nelco Radio is a mobile-first web application built for an electronics, robotics, and DIY components store. Customers can browse enabled categories, search components by name or SKU, filter by availability and INR price range, sort by price or publication date (`publishedAt`), share filterable catalogue URLs with Browser Back/Forward & scroll restoration, view bulk pricing tiers and technical specifications, and send WhatsApp product enquiries once configured (no online payment or checkout).

## 2. Technology Stack

- **Frontend:** HTML5, CSS3 (Vanilla CSS, light retail theme, system fonts, zero blocking external fonts), Modular Vanilla JavaScript (ES Modules)
- **Media:** Compressed WebP hero (`960×540`) and matched product images (`640×480`) with `Photo coming soon` fallback
- **Phase 1 Data:** Local JSON files in `sample-data/` (`Demo` labelled)
- **Planned (Stages 2–5):** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase App Check, Firebase Hosting

## 3. Folder Structure

```text
nelco-radio/
├── index.html               # Homepage (Header/Search, Compact Hero, Categories, 4 Image-Backed Featured, 4 Image-Backed New Arrivals, Contact, Footer)
├── products.html            # Catalogue (category chips, sidebar filters, price range, search, sorting, Load More, URL history)
├── product.html             # Shareable product detail page (product.html?id=URL_ENCODED_SKU)
├── contact.html             # Store location, map fallback, directions, verified contact fields, delivery section
├── css/
│   ├── style.css            # Clean light electronics retail design system (44px+ touch targets)
│   └── responsive.css       # Mobile-first breakpoints (360px 2-up cards -> 1440px desktop)
├── js/
│   ├── config.js            # Centralized shop configuration (phone/WhatsApp/hours blank; delivery disabled by default)
│   ├── utils.js             # INR formatting (no .00), SKU validation, stock derivation, Photo placeholder helper
│   ├── data-service.js      # Local JSON loader, enabled categories filter, publishedAt & Section 9.4 bulk tier validation
│   ├── whatsapp.js          # WhatsApp enquiry builder (name, SKU, price, URL) & safe disabled state
│   ├── components.js        # Shared minimal clickable product cards, verified contact block, delivery panel, nav/search
│   ├── main.js              # Homepage controller (image-backed Featured & New Arrivals sorted by publishedAt)
│   ├── products.js          # Catalogue controller (event delegation, 150ms debounce, pushState/popstate, scroll restoration)
│   ├── product-details.js   # Product detail controller, bulk estimator, & JSON-LD structured data
│   └── contact.js           # Contact page & Google Maps embed with fallback link
├── assets/
│   ├── logo/                # Custom SVG logo & mark
│   ├── icons/               # Custom SVG favicon
│   └── images/              # Optimized hero WebP, OG preview JPG, and 1:1 product-matched WebP images
├── sample-data/
│   ├── categories.json      # 8 initial enabled categories
│   ├── products.json        # 16 published demo items + 1 draft item (excluded publicly)
│   └── announcements.json   # Preserved data file (hidden on public storefront per Stage 1 spec)
├── robots.txt
├── sitemap.xml
└── .gitignore
```

## 4. How to Run the Local Website

Because the storefront uses ES Modules (`<script type="module">`) and `fetch()` for local JSON files, run it via a local HTTP server (do not open HTML files directly with `file://`).

```bash
cd nelco-radio
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

## 5. Production SEO Replacement Checklist (Before Phase 5 Deployment)

No production domain has been configured yet. Before deploying live:
1. Replace `https://REPLACE-WITH-YOUR-DOMAIN` in `sitemap.xml` with your verified HTTPS domain (e.g. Firebase Hosting or custom domain).
2. Add `<link rel="canonical" href="https://<your-domain>/<page>.html" />` in each HTML `<head>` and update `<meta property="og:image" content="https://<your-domain>/assets/images/og-share.jpg" />`.

## 6. GitHub Repository Status & Workflow

- **Repository:** `https://github.com/bitturose1484-design/nelco-radio`
- **Intended Visibility:** Private
- **Observed GitHub Visibility (`gh repo view`):** **PUBLIC** (`isPrivate: false`). Change repository visibility in GitHub Repository Settings if private access is required.
- **Active Redesign Branch:** `ui-redesign-fix`
- **Clone & Update:**
  ```bash
  git clone https://github.com/bitturose1484-design/nelco-radio.git
  git checkout ui-redesign-fix
  git pull origin ui-redesign-fix
  ```
- **Commit & Push Changes:**
  ```bash
  git add .
  git commit -m "Describe your change"
  git push -u origin ui-redesign-fix
  ```

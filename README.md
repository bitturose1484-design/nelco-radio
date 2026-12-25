# Nelco Radio — Electronics & Robotics Storefront

**Your Local Hub for Electronics & Robotics Components**  
Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India.

> **Current Stage:** Phase 1 — Public Storefront (Local JSON Demo Mode; no Firebase connected yet).

## 1. Project Overview

Nelco Radio is a production-oriented web application built for an electronics, robotics, and DIY components store. Customers can browse categories, search components by name or SKU, filter by availability, sort by price or publication date, view bulk pricing tiers and technical specifications, and send WhatsApp product enquiries once configured (no online payment or checkout in Phase 1).

## 2. Technology Stack

- **Frontend:** HTML5, CSS3 (Vanilla CSS, light retail theme, mobile-first), Modular Vanilla JavaScript (ES Modules)
- **Phase 1 Data:** Local JSON files in `sample-data/` (`Demo` labelled)
- **Planned (Phases 2–5):** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Hosting

## 3. Folder Structure

```text
nelco-radio/
├── index.html               # Homepage (Header, Hero, Categories, 4 Featured, 4 New Arrivals, Contact, Footer)
├── products.html            # Catalogue (category chips, sidebar filters, search, sorting, Load More pagination)
├── product.html             # Shareable product detail page (product.html?id=URL_ENCODED_SKU)
├── contact.html             # Store location, map, directions, opening hours, contact actions, delivery section
├── css/
│   ├── style.css            # Clean light electronics retail design system
│   └── responsive.css       # Mobile-first breakpoints (360px 2-up cards -> 1440px desktop)
├── js/
│   ├── config.js            # Centralized shop configuration (phone/WhatsApp/hours blank; delivery disabled by default)
│   ├── utils.js             # INR formatting (no .00), SKU validation, stock derivation, Photo placeholder helper
│   ├── data-service.js      # Phase 1 local JSON loader & strict record/field validation
│   ├── whatsapp.js          # WhatsApp enquiry builder & safe disabled state
│   ├── components.js        # Shared minimal clickable product cards, contact card, delivery panel, nav/search
│   ├── main.js              # Homepage controller
│   ├── products.js          # Catalogue filtering, category chips, sorting, and pagination controller
│   ├── product-details.js   # Product detail controller, bulk estimator, & JSON-LD structured data
│   └── contact.js           # Contact page & Google Maps embed with fallback link
├── assets/
│   ├── logo/                # Custom SVG logo & mark
│   ├── icons/               # Custom SVG favicon
│   └── images/              # Hero workbench, OG preview, and product-matched images
├── sample-data/
│   ├── categories.json      # 8 initial electronics & robotics categories
│   ├── products.json        # 16 published demo items + 1 draft item (excluded publicly)
│   └── announcements.json   # Preserved for future phases (not displayed on Home in Phase 1)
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

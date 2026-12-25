# Nelco Radio — Electronics & Robotics Storefront

**Your Local Hub for Electronics & Robotics Components**  
Thana Road, Near Sona Hotel, Dumka, Jharkhand 814101, India.

> **Current Stage:** Phase 1 — Public Storefront (Local JSON Demo Mode; no Firebase connected yet).

## 1. Project Overview

Nelco Radio is a production-oriented web application built for an electronics and robotics components store. Customers can browse categories, search components by name or SKU, filter by availability, sort by price or publication date, view bulk pricing tiers and technical specifications, and send WhatsApp product enquiries (with no online payment gateway).

## 2. Technology Stack

- **Frontend:** HTML5, CSS3 (Vanilla CSS, mobile-first), Modular Vanilla JavaScript (ES Modules)
- **Phase 1 Data:** Local JSON files in `sample-data/` (`DEMO` labelled)
- **Planned (Phases 2–5):** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Hosting

## 3. Folder Structure

```text
nelco-radio/
├── index.html               # Homepage (hero, search, categories, featured, new arrivals, location)
├── products.html            # Full catalogue with search, filters, sorting, and Load More pagination
├── product.html             # Shareable product detail page (product.html?id=SKU)
├── contact.html             # Store location, map, directions, opening hours, contact actions
├── css/
│   ├── style.css            # Core dark electronics design system
│   └── responsive.css       # Mobile-first breakpoints & reduced motion
├── js/
│   ├── config.js            # Default shop configuration (unconfigured phone/WhatsApp/hours left blank)
│   ├── utils.js             # INR formatting, SKU normalization/validation, stock derivation, escaping
│   ├── data-service.js      # Phase 1 local JSON data loader & visibility filter
│   ├── whatsapp.js          # WhatsApp enquiry builder & safe disabled state
│   ├── components.js        # Shared product cards, delivery panel, mobile nav, contact summary
│   ├── main.js              # Homepage controller
│   ├── products.js          # Catalogue filtering, sorting, and pagination controller
│   ├── product-details.js   # Product detail page controller & JSON-LD structured data
│   └── contact.js           # Contact page & Google Maps embed controller
├── assets/
│   ├── logo/                # Custom SVG logo & mark
│   ├── icons/               # Custom SVG favicon
│   └── images/              # Hero workbench, OG preview, and optimized product images
├── sample-data/
│   ├── categories.json      # 8 initial electronics & robotics categories
│   ├── products.json        # 16 published demo items + 1 draft item (hidden publicly)
│   └── announcements.json   # 1 active published demo notice + 1 inactive draft notice
├── robots.txt
├── sitemap.xml
└── .gitignore
```

## 4. How to Run the Local Website

Because the storefront uses ES Modules (`<script type="module">`) and `fetch()` for local JSON files, run it via a local HTTP server (do not open HTML files directly with `file://`).

Using Python 3:

```bash
cd nelco-radio
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## 5. GitHub Repository Setup & Workflow

- **Repository:** `bitturose1484-design/nelco-radio` (Private)
- **Clone:** `git clone https://github.com/bitturose1484-design/nelco-radio.git`
- **Update local copy:** `git pull origin main`
- **Commit & push changes:**
  ```bash
  git add .
  git commit -m "Describe your change"
  git push origin main
  ```
- **Recover an earlier version:**
  ```bash
  git log --oneline
  git checkout <commit-hash> -- <file-or-folder>
  ```

*(Full Firebase setup, Admin Panel, Security Rules, Storage billing, CSV import/export, and Firebase Hosting documentation will be expanded across Phases 2–5.)*

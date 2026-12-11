# Clipwise — Chrome Web Store Submission Guide

Use this reference to fill out your [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) submission quickly and cleanly.

---

## 1. Upload Package & Store Listing Metadata

- **Extension ZIP**: `dist/clipwise-extension.zip` (23 files, Manifest V3)
- **Title**: `Clipwise — Coupon & Offer Finder`
- **Category**: `Shopping`
- **Language**: `English`
- **Official Store Icon**: `store-assets/icon-128x128.png` (`128×128`)

### Short Summary (`127 / 132` characters max)

```text
Find promo codes, live offers, and bank deals for your current site or any store you search—with 1-click checkout auto-testing.
```

### Detailed Description (Store Listing Body)

```text
Clipwise helps you find promo codes, live store offers, and official bank or card deals for the website you are browsing—or any store you type into the search bar—with zero tracking and zero accounts.

WHAT CLIPWISE DOES
• Instant Current-Site Scan: Automatically reads visible promo banners, announcements, Schema.org offers, and official /deals or /coupons pages on the site you're visiting.
• Search Any Website or Brand: Enter any domain (flipkart.com, amazon.in, nike.com, sephora.com) or brand alias ("fk", "Best Buy", "tata cliq") with instant autocomplete and a 1-click "Back to tab" switcher.
• Safe Checkout Auto-Tester: Detects checkout coupon boxes (including collapsed "Have a Coupon?" toggles), injects a lightweight floating helper, tests discovered codes sequentially, and applies the highest-saving code—while strictly ignoring CVV, ZIP, Pincode, GSTIN, PAN, and UPI inputs.
• Optimized for India (₹) & Global ($) Shopping: Supports ₹ / Rs. / INR, lakh/thousand comma formatting, MOV conditions, bank & UPI offer tags (HDFC Bank, ICICI Bank, SBI Card, Axis, Flipkart Axis, Amazon Pay ICICI, RuPay, UPI), DesiDime & Reddit India deal routing, plus 98+ built-in official store profiles (33+ Indian stores + 65+ Global stores).
• Personal Vault & Community Votes: Bookmark offers, add your own custom codes per store, vote Worked / Failed to tune match confidence scores, export/import your vault as JSON, and switch cleanly between System, Light, and Dark themes.
• 100% Local-First Privacy: No sign-up, no analytics SDKs, no tracking cookies, and no third-party data resale. Everything stays locally in Chrome.
```

### Visual Assets (`store-assets/`)

All screenshots and promo tiles are **24-bit RGB PNG (no alpha channel)**:
- `01-checkout-autotester-1280x800.png` (`1280×800`) — In-page Checkout Auto-Tester savings
- `02-active-site-popup-1280x800.png` (`1280×800`) — Popup offer cards & live source diagnostics
- `03-india-shopping-offers-1280x800.png` (`1280×800`) — India `₹` offers, Bank/UPI chips, Amazon.in & Flipkart
- `04-universal-search-dark-mode-1280x800.png` (`1280×800`) — Universal site search & dark mode
- `05-options-and-vault-1280x800.png` (`1280×800`) — Settings sidebar, Saved & Custom Vault, JSON backup & site exceptions
- `small-promo-440x280.png` (`440×280`) — Small promo tile
- `marquee-promo-1400x560.png` (`1400×560`) — Marquee promo tile

---

## 2. Privacy Practices Tab (Copy-Paste Answers)

### Single Purpose Description

```text
Helps users discover promo codes, live offers, and official store deals for their current website or any manually searched store, and optionally test discovered codes in checkout promo fields.
```

### Permission Justifications

- **`activeTab` & `tabs`**:
  ```text
  Reads the active tab's URL to scan the current store for offers, updates the toolbar offer-count badge, and opens official deal pages in a new tab only when clicked by the user.
  ```
- **`storage`**:
  ```text
  Stores user preferences (theme, region, source toggles), temporary scan cache, bookmarked offers, user-added custom codes, worked/failed votes, recent search domains, and muted site exceptions locally via chrome.storage.local.
  ```
- **`scripting`**:
  ```text
  Injects the on-page promo scanner on demand into already-open tabs when a scan is triggered right after extension install or reload.
  ```
- **`alarms`**:
  ```text
  Schedules an hourly background cleanup alarm to evict expired cached scan results from local storage.
  ```
- **`contextMenus`**:
  ```text
  Adds right-click context menu shortcuts ("Find coupons for this website" and "Find coupons for this link") so users can trigger scans directly from any page or link.
  ```
- **Host Permissions (`https://*/*`, `http://*/*`)**:
  ```text
  Required because Clipwise works across any e-commerce website the user visits (reading public on-page promo banners/JSON-LD and filling checkout coupon inputs when requested) or manually searches in the popup (scanning merchant /deals pages and public deal feeds such as DesiDime, Slickdeals, and Reddit).
  ```

### Remote Code & Data Usage Certifications

- **Are you using Remote code?**: Select **No, I am not using Remote code**.
- **Data collection checkboxes**: Leave **all unchecked** (Clipwise collects no user data).
- **Certifications**: Check all 3 compliance checkboxes confirming no sale/transfer/unrelated use of user data.

---

## 3. Hosting `privacy-policy.html` on GitHub Pages (`nighthawkk`)

- **Configured support email**: `akdapunk@gmail.com` is configured in both `store-assets/privacy-policy.html` and `docs/privacy-policy.html`.
- **Static GitHub Pages site (`docs/`)**: Ready with `docs/index.html`, `docs/privacy-policy.html`, `docs/.nojekyll`, `docs/icon.svg`, and `docs/icon-128x128.png`.
- **Target URLs**:
  - **Repository**: `https://github.com/nighthawkk/clipwise`
  - **Homepage (GitHub Pages)**: `https://nighthawkk.github.io/clipwise/`
  - **Privacy Policy URL (for CWS Dashboard)**: `https://nighthawkk.github.io/clipwise/privacy-policy.html`



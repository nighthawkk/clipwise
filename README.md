# Clipwise — Coupon & Offer Finder (Chrome Extension)

**Clipwise** is a Manifest V3 Chrome extension that discovers promo codes, live offers, and official bank or store deals for your active website or any website/brand you search.

- **Homepage (GitHub Pages)**: https://nighthawkk.github.io/clipwise/
- **Privacy Policy**: https://nighthawkk.github.io/clipwise/privacy-policy.html

## Demo

![Clipwise Chrome Extension Demo](demo/clipwise-demo.gif)

- Full HD demo video: [`demo/clipwise-demo.mp4`](demo/clipwise-demo.mp4)
- Regenerate demo assets: `npm run demo`

## Features

- **Automatic Current-Tab Scanning**: Reads visible promotional banners, announcement strips, metadata, Schema.org (`application/ld+json`) offers, and official deal/sale subpages on the website you are browsing.
- **Universal Website & Brand Search**: Enter any URL (`https://www.nike.com`), domain (`flipkart.com`, `amazon.in`, `sephora.com`), or brand name (`Best Buy`, `tata cliq`) in the popup search bar—complete with autocomplete and recent search history—without navigating away from your current tab.
- **Multi-Source Live Aggregation & India (`₹`) Support**: Queries the active page, merchant site & official `/deals` pages, Slickdeals RSS search, DesiDime & Reddit deal communities (`r/coupons`, `r/deals`, `r/PromoCodeShare`, `r/Frugal`, plus Indian deal subreddits), a curated offline catalog of 98+ official store profiles (33+ Indian stores + 65+ Global stores) with `₹`/Rs./INR & Bank/UPI tags, your personal vault, and an optional custom HTTPS JSON feed in parallel.
- **In-Page Checkout Auto-Tester**: Detects checkout promo/coupon input boxes (while strictly avoiding CVV, ZIP, Pincode, GSTIN, PAN, UPI, gift-card, or search fields), injects a subtle Shadow DOM floating pill/drawer, and sequentially tests discovered codes to apply the biggest savings.
- **Personal Vault & Community Voting**: Bookmark offers, add your own custom codes per store, vote whether codes worked (`👍`) or failed (`👎`) to adjust confidence scores, and export/import your vault as JSON.
- **Privacy-First Design**: Zero analytics, zero tracking cookies, zero remote telemetry. All scans and caches run locally in your browser (`chrome.storage.local`).

## Install in Chrome (Developer Mode)

1. Open `chrome://extensions` in Chrome or any Chromium-based browser.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select the `extension/` folder inside this repository (`clipwise/extension/`).
5. Pin **Clipwise** to your toolbar for 1-click access.

## Project Structure

```
extension/
├── manifest.json                 # Manifest V3 config
├── icons/                        # Vector SVG + 16/32/48/128 PNG icons
├── shared/
│   ├── domain.js                 # URL, ccTLD, localhost, and brand normalization
│   ├── html-parser.js            # Zero-DOM HTML, JSON-LD, banner, and RSS parser
│   ├── offer-parser.js           # Promo regex extractor, INR/USD MOV & bank tags, dedup & ranking
│   ├── store-catalog.js          # Curated 98+ merchant profiles (33+ India + 65+ Global)
│   └── storage.js                # Typed chrome.storage.local client
├── background/
│   ├── providers.js              # Pluggable parallel discovery providers (incl. DesiDime & Reddit)
│   ├── discovery-engine.js       # Cache + parallel orchestrator + confidence ranking
│   └── service-worker.js         # Message routing, badges, context menus, cache alarm
├── content/
│   ├── dom-collector.js          # Page promo, meta, JSON-LD, and deal-link collector
│   ├── checkout-helper.js        # Safe promo box detector & sequential auto-tester
│   └── content-script.js         # Runtime listener & Shadow DOM checkout widget
├── popup/                        # 400px popup UI
└── options/                      # Full-page Settings, Providers, Vault & Exceptions
```

## Development, Testing & Packaging

```bash
# Run unit & integration test suite (Node.js 22+)
npm test

# Run real-Chromium unpacked extension E2E test & capture screenshots
python3 tests/e2e_verify.py

# Regenerate PNG icons from extension/icons/icon.svg
npm run icons

# Generate Chrome Web Store screenshots & promo tiles in store-assets/
npm run store-kit

# Build distributable archive dist/clipwise-extension.zip
npm run package
```

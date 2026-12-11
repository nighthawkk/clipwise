#!/usr/bin/env python3
"""
Generate Chrome Web Store submission assets in store-assets/:
  - icon-128x128.png
  - 01-checkout-autotester-1280x800.png (RGB PNG, no alpha)
  - 02-active-site-popup-1280x800.png (RGB PNG, no alpha)
  - 03-india-shopping-offers-1280x800.png (RGB PNG, no alpha)
  - 04-universal-search-dark-mode-1280x800.png (RGB PNG, no alpha)
  - 05-options-and-vault-1280x800.png (RGB PNG, no alpha)
  - small-promo-440x280.png (RGB PNG, no alpha)
  - marquee-promo-1400x560.png (RGB PNG, no alpha)
"""

import http.server
import shutil
import socketserver
import tempfile
import threading
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
OUT_DIR = ROOT / "store-assets"
ICON_SVG_PATH = EXT_DIR / "icons" / "icon.svg"
ICON_128_PATH = EXT_DIR / "icons" / "icon128.png"


def make_mock_store_handler():
    class MockStoreHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def do_GET(self):
            if self.path == "/deals":
                html = """<!doctype html>
<html>
<head><title>ShopNova Official Deals</title></head>
<body>
  <div class="promo-banner">New shopper offer: Use code WELCOME10 for $10 off today. Also Code: FREESHIP for free shipping!</div>
  <a href="/checkout">Go to Checkout</a>
</body>
</html>"""
            elif self.path.startswith("/checkout"):
                html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Checkout — ShopNova</title>
  <meta name="description" content="Use promo code SAVE20 for 20% off orders over $50">
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "SaleEvent",
      "name": "Winter Event — Save 25% Off Select Gear",
      "description": "Automatic seasonal markdowns on outerwear"
    }
  </script>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #FAF9F6;
      color: #181A1F;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .top-banner {
      background: #181A1F;
      color: #F3F2EE;
      padding: 10px 24px;
      text-align: center;
      font-size: 13px;
      font-weight: 500;
    }
    .top-banner strong { color: #84E4BD; letter-spacing: 0.04em; }
    .top-banner a { color: #84E4BD; margin-left: 10px; font-weight: 600; text-decoration: none; }
    .nav-bar {
      background: #FFFFFF;
      border-bottom: 1px solid #E6E2DA;
      padding: 14px 48px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .store-brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; }
    .store-mark {
      width: 28px; height: 28px; border-radius: 7px; background: #181A1F; color: #FFFFFF;
      display: grid; place-items: center; font-size: 14px; font-weight: 800;
    }
    .step-pill { font-size: 12.5px; color: #525866; font-weight: 600; }
    .checkout-layout {
      max-width: 870px;
      margin: 26px 0 24px 48px;
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      gap: 22px;
      align-items: start;
    }
    .panel {
      background: #FFFFFF;
      border: 1px solid #E6E2DA;
      border-radius: 14px;
      padding: 22px 24px;
      box-shadow: 0 1px 3px rgba(20, 22, 25, 0.04);
    }
    .panel h2 { margin: 0 0 16px; font-size: 16px; font-weight: 700; }
    .field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    label { display: block; font-size: 12.5px; font-weight: 600; color: #525866; margin-bottom: 6px; }
    input {
      width: 100%; height: 40px; padding: 0 12px; border: 1px solid #D5CFC4;
      border-radius: 9px; background: #FAF9F6; color: #181A1F; font-size: 13.5px;
    }
    .promo-box { padding-top: 16px; border-top: 1px solid #EAE6DE; }
    .promo-row { display: flex; gap: 8px; }
    .promo-row input {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
    }
    .apply-btn {
      height: 40px; padding: 0 18px; border: none; border-radius: 9px;
      background: #181A1F; color: #FFFFFF; font-size: 13.5px; font-weight: 600; cursor: pointer;
    }
    #promo-status { margin-top: 10px; font-size: 13px; min-height: 20px; font-weight: 500; }
    #promo-status.ok { color: #1B7D58; }
    #promo-status.err { color: #C53030; }
    .cart-item { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #EFECE6; }
    .item-thumb {
      width: 48px; height: 48px; border-radius: 9px; background: #F3F0EA;
      display: grid; place-items: center; flex-shrink: 0;
    }
    .item-info { flex: 1; }
    .item-name { font-size: 13.5px; font-weight: 600; }
    .item-meta { font-size: 12px; color: #767C89; }
    .item-price { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .totals { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
    .total-line { display: flex; justify-content: space-between; font-size: 13.5px; color: #525866; }
    .total-line.discount { color: #1B7D58; font-weight: 600; }
    .total-line.grand {
      margin-top: 6px; padding-top: 12px; border-top: 1px solid #E6E2DA;
      font-size: 19px; font-weight: 800; color: #181A1F;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="top-banner promo-banner">
    Holiday Event · Use promo code <strong>SAVE20</strong> for 20% off orders over $50
    <a href="/deals">Official Deals →</a>
  </div>
  <header class="nav-bar">
    <div class="store-brand"><span class="store-mark">S</span><span>ShopNova</span></div>
    <div class="step-pill">Bag → Shipping → <strong>Payment</strong></div>
  </header>

  <main class="checkout-layout">
    <section class="panel">
      <h2>Payment &amp; Promo Code</h2>
      <div class="field-grid">
        <div>
          <label for="postal-zip">Billing ZIP / Postal</label>
          <input id="postal-zip" name="zip" placeholder="94107">
        </div>
        <div>
          <label for="card-cvv">Security CVV</label>
          <input id="card-cvv" name="cvv" placeholder="•••">
        </div>
      </div>
      <form id="promo-form" class="promo-box" onsubmit="event.preventDefault(); applyPromo();">
        <label for="promo-code-input">Promo or Coupon Code</label>
        <div class="promo-row">
          <input id="promo-code-input" name="coupon_code" placeholder="Enter promo code">
          <button id="apply-promo-btn" class="apply-btn" type="submit">Apply</button>
        </div>
        <div id="promo-status" role="alert"></div>
      </form>
    </section>

    <aside class="panel">
      <h2>Order Summary</h2>
      <div class="cart-item">
        <div class="item-thumb">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M6 4L9 3H15L18 4L21 8L18 10V20H6V10L3 8L6 4Z" stroke="#181A1F" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
        </div>
        <div class="item-info">
          <div class="item-name">Merino Travel Hoodie</div>
          <div class="item-meta">Forest Moss · Size M</div>
        </div>
        <div class="item-price">$78.00</div>
      </div>
      <div class="cart-item">
        <div class="item-thumb">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect x="6" y="7" width="12" height="14" rx="2.5" stroke="#181A1F" stroke-width="1.6"/>
            <path d="M9 7V5.5A3 3 0 0 1 15 5.5V7" stroke="#181A1F" stroke-width="1.6"/>
          </svg>
        </div>
        <div class="item-info">
          <div class="item-name">Canvas Commuter Daypack</div>
          <div class="item-meta">Slate · 20L</div>
        </div>
        <div class="item-price">$42.00</div>
      </div>
      <div class="totals">
        <div class="total-line"><span>Subtotal</span><span>$120.00</span></div>
        <div class="total-line"><span>Standard Shipping</span><span>$0.00</span></div>
        <div class="total-line discount hidden" id="discount-row">
          <span id="discount-label">Promo Discount</span>
          <span id="discount-amt">-$0.00</span>
        </div>
        <div class="total-line grand">
          <span>Order Total</span>
          <span id="order-total" class="grand-total">$120.00</span>
        </div>
      </div>
    </aside>
  </main>

  <script>
    const BASE = 120.00;
    function applyPromo() {
      const code = document.getElementById('promo-code-input').value.trim().toUpperCase();
      const totalEl = document.getElementById('order-total');
      const statusEl = document.getElementById('promo-status');
      const discRow = document.getElementById('discount-row');
      const discLbl = document.getElementById('discount-label');
      const discAmt = document.getElementById('discount-amt');
      if (code === 'SAVE20') {
        const saved = BASE * 0.20;
        totalEl.textContent = '$' + (BASE - saved).toFixed(2);
        discRow.classList.remove('hidden');
        discLbl.textContent = 'Promo (SAVE20 · 20% off)';
        discAmt.textContent = '-$' + saved.toFixed(2);
        statusEl.className = 'ok';
        statusEl.textContent = 'Applied SAVE20 — 20% discount saved!';
      } else if (code === 'WELCOME10') {
        totalEl.textContent = '$' + (BASE - 10).toFixed(2);
        discRow.classList.remove('hidden');
        discLbl.textContent = 'Promo (WELCOME10)';
        discAmt.textContent = '-$10.00';
        statusEl.className = 'ok';
        statusEl.textContent = 'Applied WELCOME10 — $10 discount saved!';
      } else if (code === 'FREESHIP') {
        totalEl.textContent = '$' + BASE.toFixed(2);
        discRow.classList.add('hidden');
        statusEl.className = 'ok';
        statusEl.textContent = 'Applied! Free shipping unlocked.';
      } else {
        totalEl.textContent = '$' + BASE.toFixed(2);
        discRow.classList.add('hidden');
        statusEl.className = 'err';
        statusEl.textContent = 'Invalid or expired promo code.';
      }
    }
  </script>
</body>
</html>"""
            else:
                html = "<!doctype html><html><body><div class='promo-banner'>Use promo code SAVE20 for 20% off $50+</div><a href='/deals'>Deals</a></body></html>"

            data = html.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    return MockStoreHandler


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def render_html_image(context, html: str, width: int, height: int, out_path: Path) -> Image.Image:
    pg = context.new_page()
    pg.set_viewport_size({"width": width, "height": height})
    pg.set_content(html, wait_until="load")
    pg.screenshot(path=str(out_path))
    pg.close()
    return Image.open(out_path).convert("RGB")


def rounded_mask(w: int, h: int, r: int) -> Image.Image:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=r, fill=255)
    return m


def save_rgb_png(img: Image.Image, path: Path) -> None:
    rgb = img.convert("RGB")
    rgb.save(path, format="PNG", optimize=True)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    icon_svg = ICON_SVG_PATH.read_text(encoding="utf-8").replace(
        'width="128" height="128"',
        'width="100%" height="100%" style="display:block;width:100%;height:100%;"',
    )
    shutil.copy2(ICON_128_PATH, OUT_DIR / "icon-128x128.png")

    server = ThreadingHTTPServer(("127.0.0.1", 0), make_mock_store_handler())
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{port}"

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp = Path(tmp_str)
        user_data_dir = tmp / "profile"
        user_data_dir.mkdir(parents=True, exist_ok=True)

        with sync_playwright() as p:
            context = p.chromium.launch_persistent_context(
                str(user_data_dir),
                channel="chromium",
                headless=True,
                args=[
                    f"--disable-extensions-except={EXT_DIR}",
                    f"--load-extension={EXT_DIR}",
                    "--no-sandbox",
                ],
            )
            try:
                sw = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker", timeout=10000)
                ext_id = sw.url.split("/")[2]

                # ------------------------------------------------------------
                # Capture raw live UI shots from real extension
                # ------------------------------------------------------------
                # A) Live Checkout Auto-Tester (1280 x 720)
                checkout_pg = context.new_page()
                checkout_pg.set_viewport_size({"width": 1280, "height": 720})
                checkout_pg.goto(f"{base_url}/checkout", wait_until="networkidle")
                checkout_pg.locator("#clipwise-checkout-host").locator("#cw-floating-pill").click()
                checkout_pg.locator("#clipwise-checkout-host").locator("#cw-autotest-btn").click()
                checkout_pg.locator("#clipwise-checkout-host").locator("#cw-result-banner").wait_for(state="visible", timeout=15000)
                raw_checkout = tmp / "raw_checkout.png"
                checkout_pg.screenshot(path=str(raw_checkout))
                checkout_pg.close()

                # B) Active Site Popup with Sources Expanded (400 x 600)
                popup_pg = context.new_page()
                popup_pg.set_viewport_size({"width": 400, "height": 600})
                popup_url = f"chrome-extension://{ext_id}/popup/popup.html?site={base_url}/checkout"
                popup_pg.goto(popup_url, wait_until="networkidle")
                popup_pg.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                popup_pg.locator(".save-btn").first.click()
                popup_pg.locator(".vote-btn").first.click()
                popup_pg.locator("#sources-toggle-btn").click()
                popup_pg.wait_for_timeout(200)
                raw_popup_active = tmp / "raw_popup_active.png"
                popup_pg.screenshot(path=str(raw_popup_active))

                # C) Amazon India & Flipkart Live Popups (400 x 600)
                popup_pg.goto(f"chrome-extension://{ext_id}/popup/popup.html?site=amazon.in", wait_until="domcontentloaded")
                popup_pg.locator(".ticket-card").first.wait_for(state="visible", timeout=12000)
                raw_amazon_in = tmp / "raw_amazon_in.png"
                popup_pg.screenshot(path=str(raw_amazon_in))

                popup_pg.goto(f"chrome-extension://{ext_id}/popup/popup.html?site=flipkart.com", wait_until="domcontentloaded")
                popup_pg.locator(".ticket-card").first.wait_for(state="visible", timeout=12000)
                raw_flipkart = tmp / "raw_flipkart.png"
                popup_pg.screenshot(path=str(raw_flipkart))

                # D) Nike Search Popup Light (400 x 580)
                popup_pg.set_viewport_size({"width": 400, "height": 580})
                popup_pg.goto(f"chrome-extension://{ext_id}/popup/popup.html?site=nike.com", wait_until="domcontentloaded")
                popup_pg.locator(".ticket-card").first.wait_for(state="visible", timeout=12000)
                raw_nike_light = tmp / "raw_nike_light.png"
                popup_pg.screenshot(path=str(raw_nike_light))

                # E) Options Vault Page (Light) + Dark Mode Popup
                opts_pg = context.new_page()
                opts_pg.set_viewport_size({"width": 1280, "height": 720})
                opts_pg.goto(f"chrome-extension://{ext_id}/options/options.html", wait_until="networkidle")
                opts_pg.locator("#vault-domain-input").fill("nykaa.com")
                opts_pg.locator("#vault-code-input").fill("NYKAA15")
                opts_pg.locator("#vault-title-input").fill("15% Off Beauty & Skincare Orders ₹999+")
                opts_pg.locator("#vault-add-form button[type='submit']").click()
                opts_pg.locator("a[data-section='vault']").click()
                opts_pg.evaluate("window.scrollTo(0, Math.max(0, document.getElementById('vault').offsetTop - 24))")
                opts_pg.wait_for_timeout(2600)
                raw_options = tmp / "raw_options.png"
                opts_pg.screenshot(path=str(raw_options))

                opts_pg.locator("#theme-select").select_option("dark")
                opts_pg.wait_for_timeout(200)
                opts_pg.close()

                popup_pg.goto(popup_url, wait_until="networkidle")
                popup_pg.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                raw_popup_dark = tmp / "raw_popup_dark.png"
                popup_pg.screenshot(path=str(raw_popup_dark))
                popup_pg.close()

                # ------------------------------------------------------------
                # Compose 5 Chrome Web Store Screenshots (1280x800, 24-bit RGB)
                # ------------------------------------------------------------

                # 01 — Checkout Auto-Tester (Banner + 1280x720 Live Checkout)
                s1_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1280px;height:800px;background:#FAF9F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;color:#181A1F;">
                      <div style="height:80px;padding:0 48px;background:#FFFFFF;border-bottom:1px solid #E6E2DA;display:flex;align-items:center;justify-content:space-between;">
                        <div style="display:flex;align-items:center;gap:14px;">
                          <div style="width:40px;height:40px;flex-shrink:0;">{icon_svg}</div>
                          <div>
                            <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Auto-Test Promo Codes at Checkout</div>
                            <div style="font-size:13px;color:#525866;">Finds &amp; tests codes automatically, skips CVV/ZIP/Pincode fields, and applies the biggest savings</div>
                          </div>
                        </div>
                        <span style="padding:7px 14px;border-radius:999px;background:#E6F4EE;color:#12583D;font-size:13px;font-weight:700;">Safe Checkout Helper</span>
                      </div>
                    </body></html>""",
                    1280,
                    800,
                    tmp / "s1_bg.png",
                )
                chk_img = Image.open(raw_checkout).convert("RGB")
                s1_bg.paste(chk_img, (0, 80))
                save_rgb_png(s1_bg, OUT_DIR / "01-checkout-autotester-1280x800.png")

                # 02 — Active Site Popup & Diagnostics (1280x800)
                s2_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1280px;height:800px;background:radial-gradient(circle at 25% 30%,#FFFFFF 0%,#F5F3EE 100%);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;color:#181A1F;position:relative;">
                      <div style="position:absolute;left:76px;top:128px;width:580px;display:flex;flex-direction:column;gap:18px;">
                        <div style="display:flex;align-items:center;gap:12px;">
                          <div style="width:42px;height:42px;flex-shrink:0;">{icon_svg}</div>
                          <span style="padding:5px 12px;border-radius:999px;background:#E6F4EE;color:#12583D;font-size:12px;font-weight:800;letter-spacing:0.05em;">ACTIVE WEBSITE SCANNER</span>
                        </div>
                        <h1 style="margin:0;font-size:44px;font-weight:800;line-height:1.1;letter-spacing:-0.03em;">Every promo code &amp; offer on the site you're browsing</h1>
                        <p style="margin:0;font-size:18px;line-height:1.5;color:#525866;">Clipwise merges on-page promo banners, Schema.org offers, official store deal pages, and live community feeds into one ranked ticket list.</p>
                        <div style="margin-top:8px;display:flex;flex-direction:column;gap:10px;">
                          <div style="padding:13px 16px;border-radius:11px;background:#FFFFFF;border:1px solid #1B7D58;font-size:15px;font-weight:600;">1-Click Copy, Apply, Bookmark &amp; Worked/Failed Voting</div>
                          <div style="padding:13px 16px;border-radius:11px;background:#FFFFFF;border:1px solid #E2DDD3;font-size:15px;font-weight:600;color:#525866;">Live per-source scan diagnostics &amp; match confidence scores</div>
                          <div style="padding:13px 16px;border-radius:11px;background:#FFFFFF;border:1px solid #E2DDD3;font-size:15px;font-weight:600;color:#525866;">Add your own custom codes per store &amp; jump to /deals hubs</div>
                        </div>
                      </div>
                      <div style="position:absolute;left:744px;top:52px;width:432px;height:40px;border-radius:10px;background:#EFECE6;border:1px solid #DFDAD0;display:flex;align-items:center;justify-content:space-between;padding:0 14px;font-size:12px;color:#525866;">
                        <span>Chrome Toolbar</span>
                        <span style="font-weight:700;color:#181A1F;">Clipwise <span style="padding:2px 7px;border-radius:6px;background:#1B7D58;color:#fff;margin-left:4px;">4</span></span>
                      </div>
                      <div style="position:absolute;left:760px;top:106px;width:400px;height:600px;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,0.20),0 0 0 1px #DFDAD0;"></div>
                    </body></html>""",
                    1280,
                    800,
                    tmp / "s2_bg.png",
                )
                pop_active = Image.open(raw_popup_active).convert("RGB")
                s2_bg.paste(pop_active, (760, 106), rounded_mask(400, 600, 16))
                save_rgb_png(s2_bg, OUT_DIR / "02-active-site-popup-1280x800.png")

                # 03 — India Shopping Offers (Amazon India + Flipkart dual showcase, 1280x800)
                s3_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1280px;height:800px;background:radial-gradient(circle at 20% 25%,#FFFFFF 0%,#F5F3EE 100%);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;color:#181A1F;position:relative;">
                      <div style="position:absolute;left:48px;top:148px;width:410px;display:flex;flex-direction:column;gap:16px;">
                        <div style="display:flex;align-items:center;gap:12px;">
                          <div style="width:40px;height:40px;flex-shrink:0;">{icon_svg}</div>
                          <span style="padding:5px 12px;border-radius:999px;background:#FEF3E2;color:#B86B0A;font-size:12px;font-weight:800;letter-spacing:0.05em;">OPTIMIZED FOR INDIA · ₹ INR</span>
                        </div>
                        <h1 style="margin:0;font-size:38px;font-weight:800;line-height:1.12;letter-spacing:-0.025em;">Built for Top Indian Shopping Websites</h1>
                        <p style="margin:0;font-size:16.5px;line-height:1.5;color:#525866;">Covers 33+ Indian stores including Amazon India, Flipkart, Myntra, AJIO, Nykaa, Meesho, Tata CLiQ, Croma, Reliance Digital &amp; JioMart.</p>
                        <div style="display:flex;flex-direction:column;gap:9px;margin-top:6px;">
                          <div style="padding:11px 14px;border-radius:10px;background:#FFFFFF;border:1px solid #1B7D58;font-size:13.5px;font-weight:600;">₹ / Rs. / INR parsing, MOV &amp; Bank / UPI chips</div>
                          <div style="padding:11px 14px;border-radius:10px;background:#FFFFFF;border:1px solid #E2DDD3;font-size:13.5px;font-weight:600;color:#525866;">Routes to DesiDime &amp; Indian deal subreddits</div>
                          <div style="padding:11px 14px;border-radius:10px;background:#FFFFFF;border:1px solid #E2DDD3;font-size:13.5px;font-weight:600;color:#525866;">Protects Delivery Pincode, GSTIN, PAN &amp; UPI boxes</div>
                        </div>
                      </div>
                      <div style="position:absolute;left:496px;top:108px;font-size:12px;font-weight:700;color:#525866;text-transform:uppercase;letter-spacing:0.05em;">Amazon India (amazon.in)</div>
                      <div style="position:absolute;left:496px;top:134px;width:360px;height:540px;border-radius:15px;box-shadow:0 20px 50px rgba(0,0,0,0.16),0 0 0 1px #DFDAD0;"></div>
                      <div style="position:absolute;left:880px;top:108px;font-size:12px;font-weight:700;color:#525866;text-transform:uppercase;letter-spacing:0.05em;">Flipkart (flipkart.com)</div>
                      <div style="position:absolute;left:880px;top:134px;width:360px;height:540px;border-radius:15px;box-shadow:0 20px 50px rgba(0,0,0,0.16),0 0 0 1px #DFDAD0;"></div>
                    </body></html>""",
                    1280,
                    800,
                    tmp / "s3_bg.png",
                )
                amz_img = Image.open(raw_amazon_in).convert("RGB").resize((360, 540), Image.Resampling.LANCZOS)
                fk_img = Image.open(raw_flipkart).convert("RGB").resize((360, 540), Image.Resampling.LANCZOS)
                m3 = rounded_mask(360, 540, 15)
                s3_bg.paste(amz_img, (496, 134), m3)
                s3_bg.paste(fk_img, (880, 134), m3)
                save_rgb_png(s3_bg, OUT_DIR / "03-india-shopping-offers-1280x800.png")

                # 04 — Universal Search & Dark Mode Split Showcase (1280x800)
                s4_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1280px;height:800px;display:grid;grid-template-columns:1fr 1fr;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;">
                      <div style="background:#FAF9F6;color:#181A1F;padding:42px 56px;display:flex;flex-direction:column;align-items:center;border-right:1px solid #E6E2DA;">
                        <span style="padding:4px 11px;border-radius:999px;background:#E6F4EE;color:#12583D;font-size:11.5px;font-weight:800;letter-spacing:0.05em;">UNIVERSAL SEARCH · LIGHT MODE</span>
                        <h2 style="margin:10px 0 6px;font-size:24px;font-weight:800;text-align:center;">Search Any Website or Brand</h2>
                        <p style="margin:0 0 22px;font-size:14px;color:#525866;text-align:center;">Type any URL or store name with instant autocomplete</p>
                        <div style="width:400px;height:580px;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,0.14),0 0 0 1px #DFDAD0;"></div>
                      </div>
                      <div style="background:#141619;color:#F3F2EE;padding:42px 56px;display:flex;flex-direction:column;align-items:center;">
                        <span style="padding:4px 11px;border-radius:999px;background:#163226;color:#84E4BD;font-size:11.5px;font-weight:800;letter-spacing:0.05em;">CHARCOAL &amp; EMERALD · DARK MODE</span>
                        <h2 style="margin:10px 0 6px;font-size:24px;font-weight:800;text-align:center;">Polished System, Light &amp; Dark</h2>
                        <p style="margin:0 0 22px;font-size:14px;color:#A8AEB8;text-align:center;">Saves bookmarks, custom codes &amp; votes locally</p>
                        <div style="width:400px;height:580px;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,0.45),0 0 0 1px #2D313A;"></div>
                      </div>
                    </body></html>""",
                    1280,
                    800,
                    tmp / "s4_bg.png",
                )
                nike_img = Image.open(raw_nike_light).convert("RGB")
                dark_img = Image.open(raw_popup_dark).convert("RGB")
                m4 = rounded_mask(400, 580, 16)
                s4_bg.paste(nike_img, (120, 152), m4)
                s4_bg.paste(dark_img, (760, 152), m4)
                save_rgb_png(s4_bg, OUT_DIR / "04-universal-search-dark-mode-1280x800.png")

                # 05 — Options & Saved Vault (Banner + 1280x720 Options Page)
                s5_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1280px;height:800px;background:#FAF9F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;color:#181A1F;">
                      <div style="height:80px;padding:0 48px;background:#FFFFFF;border-bottom:1px solid #E6E2DA;display:flex;align-items:center;justify-content:space-between;">
                        <div style="display:flex;align-items:center;gap:14px;">
                          <div style="width:40px;height:40px;flex-shrink:0;">{icon_svg}</div>
                          <div>
                            <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">Saved &amp; Custom Vault, JSON Backup &amp; Site Exceptions</div>
                            <div style="font-size:13px;color:#525866;">Bookmark offers, add custom promo codes per store, export/import vault JSON, and mute sites</div>
                          </div>
                        </div>
                        <span style="padding:7px 14px;border-radius:999px;background:#E6F4EE;color:#12583D;font-size:13px;font-weight:700;">Zero Tracking · Local Storage</span>
                      </div>
                    </body></html>""",
                    1280,
                    800,
                    tmp / "s5_bg.png",
                )
                opts_img = Image.open(raw_options).convert("RGB")
                s5_bg.paste(opts_img, (0, 80))
                save_rgb_png(s5_bg, OUT_DIR / "05-options-and-vault-1280x800.png")

                # ------------------------------------------------------------
                # Promo Tiles: Small (440x280) & Marquee (1400x560)
                # ------------------------------------------------------------
                small_promo = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:440px;height:280px;background:linear-gradient(135deg,#1B7D58 0%,#115239 100%);color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;padding:28px 30px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;">
                      <div style="display:flex;align-items:center;justify-content:space-between;">
                        <div style="display:flex;align-items:center;gap:12px;">
                          <div style="width:44px;height:44px;box-sizing:border-box;flex-shrink:0;background:rgba(255,255,255,0.14);border-radius:12px;padding:4px;">{icon_svg}</div>
                          <span style="font-size:24px;font-weight:800;letter-spacing:-0.02em;">Clipwise</span>
                        </div>
                        <span style="padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.16);font-size:11px;font-weight:700;">LOCAL-FIRST</span>
                      </div>
                      <div>
                        <div style="font-size:21px;font-weight:800;line-height:1.22;letter-spacing:-0.02em;">Find Coupons, Bank Offers &amp; Auto-Test at Checkout</div>
                        <div style="margin-top:8px;font-size:13px;color:rgba(255,255,255,0.86);">Works on any site or search · 98+ stores · ₹ &amp; $</div>
                      </div>
                      <div style="display:flex;gap:8px;">
                        <span style="padding:5px 10px;border-radius:8px;background:#FFFFFF;color:#12583D;font-family:ui-monospace,monospace;font-size:12px;font-weight:800;">SAVE20</span>
                        <span style="padding:5px 10px;border-radius:8px;background:rgba(255,255,255,0.16);font-size:12px;font-weight:600;">Zero Tracking</span>
                      </div>
                    </body></html>""",
                    440,
                    280,
                    tmp / "raw_small_promo.png",
                )
                save_rgb_png(small_promo, OUT_DIR / "small-promo-440x280.png")

                marquee_bg = render_html_image(
                    context,
                    f"""<!doctype html><html><body style="margin:0;width:1400px;height:560px;background:radial-gradient(circle at 22% 35%,#FFFFFF 0%,#F3F0EA 100%);color:#181A1F;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;position:relative;overflow:hidden;">
                      <div style="position:absolute;left:76px;top:108px;width:640px;display:flex;flex-direction:column;gap:20px;">
                        <div style="display:flex;align-items:center;gap:14px;">
                          <div style="width:52px;height:52px;flex-shrink:0;">{icon_svg}</div>
                          <div>
                            <div style="font-size:13px;font-weight:800;color:#1B7D58;letter-spacing:0.06em;text-transform:uppercase;">Chrome Extension · Manifest V3</div>
                            <div style="font-size:32px;font-weight:800;letter-spacing:-0.025em;">Clipwise</div>
                          </div>
                        </div>
                        <h1 style="margin:0;font-size:44px;font-weight:800;line-height:1.12;letter-spacing:-0.03em;">Coupons, Bank Deals &amp; Checkout Auto-Testing</h1>
                        <p style="margin:0;font-size:18px;line-height:1.45;color:#525866;">Scan your active store or search any website worldwide—with INR &amp; Indian store support, live source diagnostics, and zero tracking.</p>
                        <div style="display:flex;gap:12px;margin-top:6px;">
                          <div style="padding:10px 14px;border-radius:11px;background:#FFFFFF;border:1px solid #E2DDD3;display:flex;align-items:center;gap:10px;">
                            <span style="padding:4px 8px;border-radius:6px;background:#E6F4EE;color:#12583D;font-weight:800;font-size:12px;">20% OFF</span>
                            <span style="font-family:ui-monospace,monospace;font-weight:700;font-size:13px;">SAVE20</span>
                          </div>
                          <div style="padding:10px 14px;border-radius:11px;background:#FFFFFF;border:1px solid #E2DDD3;display:flex;align-items:center;gap:10px;">
                            <span style="padding:4px 8px;border-radius:6px;background:#FEF3E2;color:#B86B0A;font-weight:800;font-size:12px;">₹500 OFF</span>
                            <span style="font-weight:600;font-size:13px;">HDFC / UPI</span>
                          </div>
                          <div style="padding:10px 14px;border-radius:11px;background:#FFFFFF;border:1px solid #E2DDD3;display:flex;align-items:center;gap:10px;">
                            <span style="padding:4px 8px;border-radius:6px;background:#E6F4EE;color:#12583D;font-weight:800;font-size:12px;">5% Back</span>
                            <span style="font-weight:600;font-size:13px;">Flipkart Axis</span>
                          </div>
                        </div>
                      </div>
                      <div style="position:absolute;left:790px;top:40px;width:270px;height:405px;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,0.16),0 0 0 1px #DFDAD0;"></div>
                      <div style="position:absolute;left:1080px;top:92px;width:270px;height:405px;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,0.16),0 0 0 1px #DFDAD0;"></div>
                    </body></html>""",
                    1400,
                    560,
                    tmp / "raw_marquee.png",
                )
                pop_m1 = pop_active.resize((270, 405), Image.Resampling.LANCZOS)
                pop_m2 = fk_img.resize((270, 405), Image.Resampling.LANCZOS)
                mm = rounded_mask(270, 405, 14)
                marquee_bg.paste(pop_m1, (790, 40), mm)
                marquee_bg.paste(pop_m2, (1080, 92), mm)
                save_rgb_png(marquee_bg, OUT_DIR / "marquee-promo-1400x560.png")
            finally:
                context.close()
                server.shutdown()

    # Strict Chrome Web Store format & dimension verification
    expected = {
        "icon-128x128.png": ((128, 128), None),
        "01-checkout-autotester-1280x800.png": ((1280, 800), "RGB"),
        "02-active-site-popup-1280x800.png": ((1280, 800), "RGB"),
        "03-india-shopping-offers-1280x800.png": ((1280, 800), "RGB"),
        "04-universal-search-dark-mode-1280x800.png": ((1280, 800), "RGB"),
        "05-options-and-vault-1280x800.png": ((1280, 800), "RGB"),
        "small-promo-440x280.png": ((440, 280), "RGB"),
        "marquee-promo-1400x560.png": ((1400, 560), "RGB"),
    }
    for fname, (dims, req_mode) in expected.items():
        fpath = OUT_DIR / fname
        with Image.open(fpath) as im:
            assert im.size == dims, f"{fname} size mismatch: {im.size} != {dims}"
            if req_mode:
                assert im.mode == req_mode, f"{fname} color mode mismatch: {im.mode} != {req_mode}"
            kb = fpath.stat().st_size / 1024
            print(f"Verified {fname}: {im.size[0]}x{im.size[1]} {im.mode} ({kb:.1f} KB)")


if __name__ == "__main__":
    main()

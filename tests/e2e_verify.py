#!/usr/bin/env python3
"""End-to-end real Chromium test for the unpacked Clipwise MV3 extension."""

import http.server
import socketserver
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
SCRATCH_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "19428a4c-3d5c-4dc5-9db6-d3be6563fc7a/scratch"
)
SCRATCH_DIR.mkdir(parents=True, exist_ok=True)


def make_mock_handler():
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
      "description": "Automatic markdowns on outerwear"
    }
  </script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #f8f8f6; color: #181a1f; }
    .banner { background: #181a1f; color: #fff; padding: 10px 20px; text-align: center; font-size: 14px; }
    .wrap { max-width: 720px; margin: 36px auto; background: #fff; padding: 28px; border-radius: 14px; border: 1px solid #e6e2da; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input { width: 100%; height: 38px; padding: 0 10px; border: 1px solid #d5cfc4; border-radius: 8px; box-sizing: border-box; }
    .promo-row { display: flex; gap: 8px; }
    button { height: 38px; padding: 0 16px; border: none; border-radius: 8px; background: #1b7d58; color: #fff; font-weight: 600; cursor: pointer; }
    .summary { margin-top: 20px; padding-top: 16px; border-top: 1px solid #e6e2da; display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; }
    #promo-status { margin-top: 10px; font-size: 13px; min-height: 20px; }
  </style>
</head>
<body>
  <div class="banner promo-banner">Holiday Event: Use promo code SAVE20 for 20% off orders over $50! <a href="/deals" style="color:#84e4bd">View Deals</a></div>
  <main class="wrap">
    <h1>ShopNova Checkout</h1>
    <div class="grid">
      <div>
        <label for="postal-zip">Billing ZIP / Postal Code</label>
        <input id="postal-zip" name="zip" placeholder="ZIP code">
      </div>
      <div>
        <label for="card-cvv">Card Security CVV</label>
        <input id="card-cvv" name="cvv" placeholder="CVV">
      </div>
    </div>

    <form id="promo-form" onsubmit="event.preventDefault(); applyPromo();">
      <label for="promo-code-input">Promo or Coupon Code</label>
      <div class="promo-row">
        <input id="promo-code-input" name="coupon_code" placeholder="Enter promo code">
        <button id="apply-promo-btn" type="submit">Apply</button>
      </div>
      <div id="promo-status" role="alert"></div>
    </form>

    <div class="summary">
      <span>Order Total</span>
      <span id="order-total" class="grand-total">$120.00</span>
    </div>
  </main>

  <script>
    const BASE = 120.00;
    function applyPromo() {
      const code = document.getElementById('promo-code-input').value.trim().toUpperCase();
      const totalEl = document.getElementById('order-total');
      const statusEl = document.getElementById('promo-status');
      if (code === 'SAVE20') {
        totalEl.textContent = '$' + (BASE * 0.80).toFixed(2);
        statusEl.textContent = 'Applied SAVE20 — 20% discount saved!';
      } else if (code === 'WELCOME10') {
        totalEl.textContent = '$' + (BASE - 10).toFixed(2);
        statusEl.textContent = 'Applied WELCOME10 — $10 discount saved!';
      } else if (code === 'FREESHIP') {
        totalEl.textContent = '$' + BASE.toFixed(2);
        statusEl.textContent = 'Applied! Free shipping unlocked.';
      } else {
        totalEl.textContent = '$' + BASE.toFixed(2);
        statusEl.textContent = 'Invalid or expired promo code.';
      }
    }
  </script>
</body>
</html>"""
            else:
                html = """<!doctype html>
<html>
<head><title>ShopNova Storefront</title></head>
<body>
  <div class="promo-banner">Holiday Event: Use promo code SAVE20 for 20% off orders over $50!</div>
  <a href="/deals">Holiday Deals</a>
  <a href="/checkout">Checkout</a>
</body>
</html>"""

            data = html.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    return MockStoreHandler


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_mock_handler())
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"
    print(f"Mock store running at {base_url}")

    page_errors = []
    console_errors = []

    with tempfile.TemporaryDirectory() as user_data_dir:
        with sync_playwright() as p:
            context = p.chromium.launch_persistent_context(
                user_data_dir,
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
                print(f"Loaded unpacked MV3 extension ID: {ext_id}")

                def attach_listeners(pg):
                    pg.on("pageerror", lambda err: page_errors.append(str(err)))
                    pg.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

                # 1. Test Content Script & Shadow DOM Checkout Auto-Test on Mock Store
                store_page = context.new_page()
                attach_listeners(store_page)
                store_page.set_viewport_size({"width": 1100, "height": 760})
                store_page.goto(f"{base_url}/checkout", wait_until="networkidle")

                pill = store_page.locator("#clipwise-checkout-host").locator("#cw-floating-pill")
                pill.wait_for(state="visible", timeout=10000)
                print("Checkout floating pill detected:", pill.inner_text())

                pill.click()
                drawer = store_page.locator("#clipwise-checkout-host").locator("#cw-checkout-drawer")
                drawer.wait_for(state="visible", timeout=5000)
                store_page.screenshot(path=str(SCRATCH_DIR / "checkout_widget.png"))

                store_page.locator("#clipwise-checkout-host").locator("#cw-autotest-btn").click()
                result_banner = store_page.locator("#clipwise-checkout-host").locator("#cw-result-banner")
                result_banner.wait_for(state="visible", timeout=15000)
                banner_text = result_banner.inner_text()
                print("Auto-test banner:", banner_text)
                assert "SAVE20" in banner_text and "$24.00" in banner_text, f"Unexpected auto-test banner: {banner_text}"
                assert store_page.locator("#order-total").inner_text() == "$96.00"
                assert store_page.locator("#postal-zip").input_value() == ""
                assert store_page.locator("#card-cvv").input_value() == ""

                # 2. Test Popup UI against the mock checkout URL (Light Mode)
                popup_page = context.new_page()
                attach_listeners(popup_page)
                popup_page.set_viewport_size({"width": 400, "height": 600})
                popup_url = f"chrome-extension://{ext_id}/popup/popup.html?site={base_url}/checkout"
                popup_page.goto(popup_url, wait_until="networkidle")
                popup_page.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)

                cards_count = popup_page.locator(".ticket-card").count()
                print(f"Popup rendered {cards_count} ticket cards for mock store")
                assert cards_count >= 3

                popup_page.screenshot(path=str(SCRATCH_DIR / "popup_light.png"))

                # Test Copy button morph
                copy_btn = popup_page.locator(".btn-copy").first
                copy_btn.click()
                popup_page.locator(".btn-copy.copied").first.wait_for(state="visible", timeout=3000)
                assert "Copied" in copy_btn.inner_text()

                # Test Save bookmark + Saved tab
                popup_page.locator(".save-btn").first.click()
                popup_page.wait_for_timeout(200)
                assert popup_page.locator("#count-saved").inner_text() == "1"

                # Test Vote button
                worked_btn = popup_page.locator(".vote-btn").first
                worked_btn.click()
                popup_page.wait_for_timeout(200)
                assert "1" in worked_btn.inner_text()

                # Test Sources diagnostics drawer
                popup_page.locator("#sources-toggle-btn").click()
                assert not popup_page.locator("#sources-panel").is_hidden()

                # Test + Add Code flow
                popup_page.locator("#toggle-add-code-btn").click()
                popup_page.locator("#custom-code-input").fill("CUSTOM25")
                popup_page.locator("#custom-title-input").fill("25% Off Custom Code")
                popup_page.locator("#save-custom-code-btn").click()
                popup_page.locator(".code-pill", has_text="CUSTOM25").wait_for(state="visible", timeout=8000)
                print("Custom code CUSTOM25 saved and displayed cleanly")

                # Test Entered Website Search + Autocomplete (`nike.com`)
                search_input = popup_page.locator("#site-search-input")
                search_input.fill("nike")
                popup_page.locator("#autocomplete-list").wait_for(state="visible", timeout=4000)
                popup_page.locator("#site-search-submit").click()
                popup_page.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                subtitle_text = popup_page.locator("#target-subtitle").inner_text()
                print("Entered website search subtitle:", subtitle_text)
                assert "nike.com" in subtitle_text.lower()

                # 3. Test Options Page & Dark Mode
                options_page = context.new_page()
                attach_listeners(options_page)
                options_page.set_viewport_size({"width": 1120, "height": 840})
                options_page.goto(f"chrome-extension://{ext_id}/options/options.html", wait_until="networkidle")
                options_page.locator(".vault-item").first.wait_for(state="visible", timeout=8000)
                vault_text = options_page.locator("#vault-list").inner_text()
                assert "CUSTOM25" in vault_text, f"Expected CUSTOM25 in vault, got: {vault_text}"
                options_page.screenshot(path=str(SCRATCH_DIR / "options_light.png"))

                # Switch theme to dark and capture dark popup screenshot
                options_page.locator("#theme-select").select_option("dark")
                options_page.wait_for_timeout(300)
                assert options_page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"

                popup_dark = context.new_page()
                attach_listeners(popup_dark)
                popup_dark.set_viewport_size({"width": 400, "height": 600})
                popup_dark.goto(popup_url, wait_until="networkidle")
                popup_dark.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                assert popup_dark.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"
                popup_dark.screenshot(path=str(SCRATCH_DIR / "popup_dark.png"))

                print("All E2E browser assertions passed!")
            finally:
                context.close()
                server.shutdown()

    if page_errors:
        raise AssertionError(f"Page errors detected: {page_errors}")
    if console_errors:
        # Filter out transient external network fetches if offline/blocked in test sandbox
        unexpected = [e for e in console_errors if "net::ERR_" not in e and "Failed to load resource" not in e]
        if unexpected:
            raise AssertionError(f"Unexpected console errors: {unexpected}")

    print("E2E verification succeeded with 0 extension errors!")


if __name__ == "__main__":
    main()

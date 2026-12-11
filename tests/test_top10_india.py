#!/usr/bin/env python3
"""
End-to-end verification for Clipwise Indian optimizations:
  Part A: Realistic Indian INR checkout auto-tester (pincode/GSTIN safety, collapsed coupon toggle, ₹ savings)
  Part B: Top 10 Indian shopping websites verification (popup search, official programs, region routing,
          live Chromium visit + DOM collector probe where publicly accessible)
"""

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

TOP_10_INDIAN_SITES = [
    ("Amazon India", "amazon india", "amazon.in", "https://www.amazon.in/"),
    ("Flipkart", "fk", "flipkart.com", "https://www.flipkart.com/"),
    ("Myntra", "myntra", "myntra.com", "https://www.myntra.com/"),
    ("AJIO", "ajio", "ajio.com", "https://www.ajio.com/"),
    ("Nykaa", "nykaa", "nykaa.com", "https://www.nykaa.com/"),
    ("Meesho", "meesho", "meesho.com", "https://www.meesho.com/"),
    ("Tata CLiQ", "tata cliq", "tatacliq.com", "https://www.tatacliq.com/"),
    ("Croma", "croma", "croma.com", "https://www.croma.com/"),
    ("Reliance Digital", "reliance digital", "reliancedigital.in", "https://www.reliancedigital.in/"),
    ("JioMart", "jiomart", "jiomart.com", "https://www.jiomart.com/"),
]


def make_indian_checkout_handler():
    class IndianStoreHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def do_GET(self):
            html = """<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <title>DesiCart India — Checkout</title>
  <meta name="description" content="Apply coupon MYNTRA500 for flat ₹500 off or use code FLAT15 for 15% off on orders above ₹1,999 with HDFC Bank">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #FAF9F6; color: #181A1F; }
    .banner { background: #181A1F; color: #fff; padding: 10px 20px; text-align: center; font-size: 13.5px; }
    .wrap { max-width: 760px; margin: 32px auto; background: #fff; padding: 26px; border-radius: 14px; border: 1px solid #E6E2DA; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input { width: 100%; height: 38px; padding: 0 10px; border: 1px solid #D5CFC4; border-radius: 8px; box-sizing: border-box; }
    .toggle-btn { border: 1px dashed #1B7D58; background: #EEF7F3; color: #12583D; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .coupon-box { margin-top: 12px; display: none; gap: 8px; }
    .coupon-box.open { display: flex; }
    .apply-btn { height: 38px; padding: 0 16px; border: none; border-radius: 8px; background: #1B7D58; color: #fff; font-weight: 600; cursor: pointer; }
    .summary { margin-top: 20px; padding-top: 16px; border-top: 1px solid #E6E2DA; display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; }
    #coupon-status { margin-top: 10px; font-size: 13px; min-height: 20px; }
  </style>
</head>
<body>
  <div class="banner promo-banner">Festive Sale: Apply coupon MYNTRA500 for flat ₹500 off or use code FLAT15 for 15% off on MOV ₹1,999!</div>
  <main class="wrap">
    <h1>DesiCart Bag Checkout</h1>
    <div class="grid">
      <div>
        <label for="delivery-pincode">Delivery Pincode</label>
        <input id="delivery-pincode" name="pincode" placeholder="e.g. 560001">
      </div>
      <div>
        <label for="gstin-input">Business GSTIN (Optional)</label>
        <input id="gstin-input" name="gstin" placeholder="22AAAAA0000A1Z5">
      </div>
    </div>

    <button id="have-coupon-toggle" class="toggle-btn" type="button" onclick="document.getElementById('coupon-form').classList.add('open')">
      Have a Coupon?
    </button>

    <form id="coupon-form" class="coupon-box" onsubmit="event.preventDefault(); applyCoupon();">
      <input id="coupon-code-input" name="coupon_code" placeholder="Enter coupon code">
      <button id="apply-coupon-btn" class="apply-btn" type="submit">Apply Coupon</button>
    </form>
    <div id="coupon-status" role="alert"></div>

    <div class="summary">
      <span>Order Total (incl. GST)</span>
      <span id="order-total" class="grand-total">₹4,999.00</span>
    </div>
  </main>

  <script>
    const BASE = 4999.00;
    function applyCoupon() {
      const code = document.getElementById('coupon-code-input').value.trim().toUpperCase();
      const totalEl = document.getElementById('order-total');
      const statusEl = document.getElementById('coupon-status');
      if (code === 'FLAT15') {
        const next = (BASE * 0.85).toFixed(2);
        totalEl.textContent = '₹' + Number(next).toLocaleString('en-IN', { minimumFractionDigits: 2 });
        statusEl.textContent = 'Applied FLAT15 — 15% discount saved!';
      } else if (code === 'MYNTRA500') {
        const next = (BASE - 500).toFixed(2);
        totalEl.textContent = '₹' + Number(next).toLocaleString('en-IN', { minimumFractionDigits: 2 });
        statusEl.textContent = 'Applied MYNTRA500 — ₹500 discount saved!';
      } else {
        totalEl.textContent = '₹4,999.00';
        statusEl.textContent = 'Invalid coupon code.';
      }
    }
  </script>
</body>
</html>"""
            data = html.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    return IndianStoreHandler


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_indian_checkout_handler())
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"
    print(f"Indian mock checkout running at {base_url}")

    page_errors = []
    extension_console_errors = []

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
                print(f"Extension ID: {ext_id}")

                # --- PART A: Indian INR Checkout Auto-Tester ---
                checkout_page = context.new_page()
                checkout_page.on("pageerror", lambda err: page_errors.append(f"checkout: {err}"))
                checkout_page.set_viewport_size({"width": 1100, "height": 760})
                checkout_page.goto(f"{base_url}/", wait_until="networkidle")

                pill = checkout_page.locator("#clipwise-checkout-host").locator("#cw-floating-pill")
                pill.wait_for(state="visible", timeout=10000)
                print("[Part A] Checkout pill:", pill.inner_text())
                pill.click()

                drawer = checkout_page.locator("#clipwise-checkout-host").locator("#cw-checkout-drawer")
                drawer.wait_for(state="visible", timeout=5000)
                checkout_page.locator("#clipwise-checkout-host").locator("#cw-autotest-btn").click()

                banner = checkout_page.locator("#clipwise-checkout-host").locator("#cw-result-banner")
                banner.wait_for(state="visible", timeout=15000)
                banner_text = banner.inner_text()
                print("[Part A] Auto-test result:", banner_text)
                assert "FLAT15" in banner_text and "₹749.85" in banner_text, f"Unexpected INR banner: {banner_text}"
                assert checkout_page.locator("#order-total").inner_text() == "₹4,249.15"
                assert checkout_page.locator("#delivery-pincode").input_value() == ""
                assert checkout_page.locator("#gstin-input").input_value() == ""
                checkout_page.screenshot(path=str(SCRATCH_DIR / "india_checkout.png"))
                checkout_page.close()

                # --- PART B: Top 10 Indian Shopping Websites ---
                print("\n=== Top 10 Indian Shopping Websites Test Report ===")
                popup_page = context.new_page()
                popup_page.on("pageerror", lambda err: page_errors.append(f"popup: {err}"))
                popup_page.on("console", lambda msg: extension_console_errors.append(msg.text) if msg.type == "error" else None)
                popup_page.set_viewport_size({"width": 400, "height": 600})

                screenshot_targets = {
                    "amazon.in": "india_popup_amazon_in.png",
                    "flipkart.com": "india_popup_flipkart.png",
                    "myntra.com": "india_popup_myntra.png",
                }

                for idx, (name, alias, domain, live_url) in enumerate(TOP_10_INDIAN_SITES, start=1):
                    # 1. Test Popup discovery via alias/domain
                    popup_url = f"chrome-extension://{ext_id}/popup/popup.html?site={domain}"
                    popup_page.goto(popup_url, wait_until="domcontentloaded")
                    popup_page.locator(".ticket-card").first.wait_for(state="visible", timeout=12000)

                    subtitle = popup_page.locator("#target-subtitle").inner_text()
                    total_count = popup_page.locator(".ticket-card").count()
                    popup_page.locator("#sources-toggle-btn").click()
                    sources_text = popup_page.locator("#sources-panel").inner_text().replace("\n", " | ")
                    popup_page.locator("#sources-toggle-btn").click()

                    assert domain in subtitle.lower(), f"Expected {domain} in subtitle, got {subtitle}"
                    assert total_count >= 2, f"Expected >=2 offers for {domain}, got {total_count}"
                    assert "Reddit India" in sources_text and "DesiDime" in sources_text, f"India providers missing for {domain}: {sources_text}"

                    if domain in screenshot_targets:
                        popup_page.screenshot(path=str(SCRATCH_DIR / screenshot_targets[domain]))

                    # Also verify alias search resolution on 3 representative sites
                    if alias in ("fk", "amazon india", "tata cliq"):
                        popup_page.locator("#site-search-input").fill(alias)
                        popup_page.locator("#site-search-submit").click()
                        popup_page.wait_for_function(
                            f"() => (document.getElementById('target-subtitle')?.textContent || '').toLowerCase().includes('{domain}')",
                            timeout=10000,
                        )

                    # 2. Live site probe in real Chromium tab (strictly respects WAF/403 without bypassing)
                    live_status = "err"
                    dom_banners = 0
                    dom_links = 0
                    tab = context.new_page()
                    tab.on("pageerror", lambda _e: None)
                    try:
                        resp = tab.goto(live_url, wait_until="domcontentloaded", timeout=10000)
                        live_status = resp.status if resp else 0
                        if live_status and live_status < 400:
                            tab.wait_for_timeout(1200)
                            sig = popup_page.evaluate(
                                """async (targetDomain) => {
                                    const tabs = await chrome.tabs.query({});
                                    const match = tabs.find((t) => (t.url || '').includes(targetDomain));
                                    if (!match) return null;
                                    try {
                                        return await chrome.tabs.sendMessage(match.id, { type: 'SCAN_PAGE' });
                                    } catch {
                                        return null;
                                    }
                                }""",
                                domain,
                            )
                            if sig:
                                dom_banners = len(sig.get("bannerTexts") or [])
                                dom_links = len(sig.get("dealLinks") or [])
                    except Exception as exc:
                        live_status = f"nav_timeout({type(exc).__name__})"
                    finally:
                        tab.close()

                    print(
                        f"{idx:2d}. {name:<16} ({domain:<18}) | popup_offers={total_count:<2} "
                        f"| live_http={str(live_status):<10} | dom_banners={dom_banners:<2} | dom_deal_links={dom_links}"
                    )

                print("Top 10 Indian shopping websites verification passed!")
            finally:
                context.close()
                server.shutdown()

    if page_errors:
        raise AssertionError(f"Extension page errors: {page_errors}")
    unexpected_console = [
        e for e in extension_console_errors
        if "net::ERR_" not in e and "Failed to load resource" not in e and "403" not in e
    ]
    if unexpected_console:
        raise AssertionError(f"Unexpected extension console errors: {unexpected_console}")

    print("All Indian optimization E2E checks passed with 0 extension errors!")


if __name__ == "__main__":
    main()

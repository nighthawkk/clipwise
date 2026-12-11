#!/usr/bin/env python3
"""
Record a polished 1280x720 HD product demo video (demo/clipwise-demo.mp4)
and an optimized 800x450 looping GIF (demo/clipwise-demo.gif) of the real
unpacked Clipwise Chrome extension running inside Chromium.
"""

import http.server
import math
import shutil
import socketserver
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DEMO_DIR = ROOT / "demo"
MP4_PATH = DEMO_DIR / "clipwise-demo.mp4"
GIF_PATH = DEMO_DIR / "clipwise-demo.gif"
ICON_SVG_PATH = EXT_DIR / "icons" / "icon.svg"

WIDTH = 1280
HEIGHT = 720
POPUP_W = 400
POPUP_H = 600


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
    .store-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .store-mark {
      width: 28px;
      height: 28px;
      border-radius: 7px;
      background: #181A1F;
      color: #FFFFFF;
      display: grid;
      place-items: center;
      font-size: 14px;
      font-weight: 800;
    }
    .step-pill {
      font-size: 12.5px;
      color: #525866;
      font-weight: 600;
    }
    .checkout-layout {
      max-width: 870px;
      margin: 26px 0 24px 48px;
      padding: 0;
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
    .panel h2 {
      margin: 0 0 16px;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .field-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 18px;
    }
    label {
      display: block;
      font-size: 12.5px;
      font-weight: 600;
      color: #525866;
      margin-bottom: 6px;
    }
    input {
      width: 100%;
      height: 40px;
      padding: 0 12px;
      border: 1px solid #D5CFC4;
      border-radius: 9px;
      background: #FAF9F6;
      color: #181A1F;
      font-size: 13.5px;
    }
    .promo-box {
      padding-top: 16px;
      border-top: 1px solid #EAE6DE;
    }
    .promo-row {
      display: flex;
      gap: 8px;
    }
    .promo-row input {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .apply-btn {
      height: 40px;
      padding: 0 18px;
      border: none;
      border-radius: 9px;
      background: #181A1F;
      color: #FFFFFF;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
    }
    #promo-status {
      margin-top: 10px;
      font-size: 13px;
      min-height: 20px;
      font-weight: 500;
    }
    #promo-status.ok { color: #1B7D58; }
    #promo-status.err { color: #C53030; }
    .cart-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid #EFECE6;
    }
    .item-thumb {
      width: 48px;
      height: 48px;
      border-radius: 9px;
      background: #F3F0EA;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .item-info { flex: 1; }
    .item-name { font-size: 13.5px; font-weight: 600; }
    .item-meta { font-size: 12px; color: #767C89; }
    .item-price { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .totals {
      margin-top: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .total-line {
      display: flex;
      justify-content: space-between;
      font-size: 13.5px;
      color: #525866;
      font-variant-numeric: tabular-nums;
    }
    .total-line.discount {
      color: #1B7D58;
      font-weight: 600;
    }
    .total-line.grand {
      margin-top: 6px;
      padding-top: 12px;
      border-top: 1px solid #E6E2DA;
      font-size: 19px;
      font-weight: 800;
      color: #181A1F;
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
    <div class="store-brand">
      <span class="store-mark">S</span>
      <span>ShopNova</span>
    </div>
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
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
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
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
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
        <div class="total-line"><span>Standard Shipping</span><span id="ship-line">$0.00</span></div>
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
        const saved = 10.00;
        totalEl.textContent = '$' + (BASE - saved).toFixed(2);
        discRow.classList.remove('hidden');
        discLbl.textContent = 'Promo (WELCOME10)';
        discAmt.textContent = '-$' + saved.toFixed(2);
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
                html = """<!doctype html>
<html>
<head><title>ShopNova</title></head>
<body>
  <div class="promo-banner">Holiday Event: Use promo code SAVE20 for 20% off orders over $50!</div>
  <a href="/deals">Deals</a> <a href="/checkout">Checkout</a>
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


CURSOR_INIT_JS = """
(() => {
  if (document.getElementById('__cw_demo_cursor')) return;
  const wrap = document.createElement('div');
  wrap.id = '__cw_demo_cursor';
  wrap.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:none;';
  wrap.innerHTML = `
    <div id="__cw_demo_ripple" style="position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;border:2.5px solid #1B7D58;background:rgba(27,125,88,0.18);opacity:0;transform:scale(0.4);"></div>
    <svg width="26" height="28" viewBox="0 0 24 26" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.28));display:block;">
      <path d="M3 2L3 20L8.2 15.2L11.8 22.5L14.8 21L11.2 13.7L18 13.5L3 2Z" fill="#181A1F" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
    </svg>
  `;
  (document.body || document.documentElement).appendChild(wrap);
  window.__cwSetCursor = (x, y, rippleScale = 0) => {
    const el = document.getElementById('__cw_demo_cursor');
    const rp = document.getElementById('__cw_demo_ripple');
    if (el) el.style.transform = `translate(${x}px, ${y}px)`;
    if (rp) {
      if (rippleScale > 0) {
        rp.style.opacity = String(Math.max(0, 1 - (rippleScale - 0.5) * 0.8));
        rp.style.transform = `scale(${rippleScale})`;
      } else {
        rp.style.opacity = '0';
      }
    }
  };
})();
"""


class DemoTimeline:
    def __init__(self, tmp_dir: Path):
        self.tmp_dir = tmp_dir
        self.frames_dir = tmp_dir / "frames"
        self.frames_dir.mkdir(parents=True, exist_ok=True)
        self.entries: list[tuple[Path, float]] = []
        self.cursor_pos = (640.0, 360.0)
        self._frame_idx = 0

    def _next_frame_path(self) -> Path:
        self._frame_idx += 1
        return self.frames_dir / f"frame_{self._frame_idx:05d}.png"

    def add_image(self, image: Image.Image, duration_s: float) -> None:
        p = self._next_frame_path()
        image.convert("RGB").save(p, format="PNG")
        self.entries.append((p, duration_s))

    def capture(self, page, duration_s: float, composite_fn=None) -> None:
        raw_path = self.tmp_dir / "_tmp_raw.png"
        page.screenshot(path=str(raw_path))
        if composite_fn is not None:
            frame = composite_fn(raw_path)
            self.add_image(frame, duration_s)
        else:
            out_path = self._next_frame_path()
            shutil.copy2(raw_path, out_path)
            self.entries.append((out_path, duration_s))

    def ensure_cursor(self, page, x: float, y: float) -> None:
        page.evaluate(CURSOR_INIT_JS)
        page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0)", [x, y])
        self.cursor_pos = (x, y)

    def move_to(self, page, tx: float, ty: float, steps: int = 10, step_dt: float = 0.04, composite_fn=None) -> None:
        page.evaluate(CURSOR_INIT_JS)
        sx, sy = self.cursor_pos
        for i in range(1, steps + 1):
            t = i / steps
            # Cubic ease-in-out
            ease = 3 * t * t - 2 * t * t * t
            cx = sx + (tx - sx) * ease
            cy = sy + (ty - sy) * ease
            page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0)", [cx, cy])
            self.capture(page, step_dt, composite_fn)
        self.cursor_pos = (tx, ty)

    def move_and_click(self, page, locator, steps: int = 10, composite_fn=None) -> None:
        box = locator.bounding_box()
        if not box:
            locator.click()
            return
        tx = box["x"] + box["width"] * 0.5
        ty = box["y"] + box["height"] * 0.5
        self.move_to(page, tx, ty, steps=steps, step_dt=0.04, composite_fn=composite_fn)

        # Brief click ripple
        page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0.7)", [tx, ty])
        self.capture(page, 0.06, composite_fn)
        locator.click()
        page.wait_for_timeout(120)
        page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 1.3)", [tx, ty])
        self.capture(page, 0.06, composite_fn)
        page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0)", [tx, ty])

    def type_slowly(self, page, locator, text: str, composite_fn=None) -> None:
        self.move_and_click(page, locator, steps=9, composite_fn=composite_fn)
        for ch in text:
            page.keyboard.type(ch)
            page.wait_for_timeout(70)
            self.capture(page, 0.09, composite_fn)

    def record_until_visible(self, page, locator, max_s: float = 6.0, fps: int = 12, composite_fn=None) -> None:
        interval = 1.0 / fps
        end_time = time.monotonic() + max_s
        while time.monotonic() < end_time:
            t0 = time.monotonic()
            self.capture(page, interval, composite_fn)
            if locator.is_visible():
                break
            elapsed = time.monotonic() - t0
            if elapsed < interval:
                time.sleep(max(0.0, interval - elapsed))

    def write_concat_file(self, out_txt: Path) -> float:
        lines = []
        total = 0.0
        for path, dur in self.entries:
            lines.append(f"file '{path.as_posix()}'")
            lines.append(f"duration {dur:.4f}")
            total += dur
        if self.entries:
            lines.append(f"file '{self.entries[-1][0].as_posix()}'")
        out_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return total


def render_title_card(browser, icon_svg: str, out_path: Path, eyebrow: str, title: str, subtitle: str, pills: list[str]) -> Image.Image:
    pills_html = "".join(f'<span class="pill">{p}</span>' for p in pills)
    html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    width: 1280px;
    height: 720px;
    background: radial-gradient(circle at 50% 32%, #FFFFFF 0%, #FAF9F6 55%, #F2EFE8 100%);
    color: #181A1F;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    display: grid;
    place-items: center;
    -webkit-font-smoothing: antialiased;
  }}
  .card {{
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 18px;
    max-width: 820px;
  }}
  .logo svg {{
    width: 88px;
    height: 88px;
    filter: drop-shadow(0 12px 26px rgba(18, 91, 64, 0.22));
  }}
  .eyebrow {{
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #1B7D58;
  }}
  h1 {{
    margin: 0;
    font-size: 58px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.06;
  }}
  p {{
    margin: 0;
    font-size: 22px;
    color: #525866;
    line-height: 1.4;
  }}
  .pills {{
    margin-top: 8px;
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
  }}
  .pill {{
    padding: 9px 16px;
    border-radius: 99px;
    background: #FFFFFF;
    border: 1px solid #E2DDD3;
    font-size: 14px;
    font-weight: 600;
    color: #181A1F;
    box-shadow: 0 2px 8px rgba(20, 22, 25, 0.05);
  }}
</style>
</head>
<body>
  <div class="card">
    <div class="logo">{icon_svg}</div>
    <div class="eyebrow">{eyebrow}</div>
    <h1>{title}</h1>
    <p>{subtitle}</p>
    <div class="pills">{pills_html}</div>
  </div>
</body>
</html>"""
    page = browser.new_page()
    page.set_viewport_size({"width": WIDTH, "height": HEIGHT})
    page.set_content(html, wait_until="load")
    page.screenshot(path=str(out_path))
    page.close()
    return Image.open(out_path).convert("RGBA")


def build_studio_backdrop(
    browser,
    icon_svg: str,
    out_path: Path,
    dark_mode: bool,
    step_label: str,
    headline: str,
    subcopy: str,
    bullets: list[tuple[str, bool]],
    badge_text: str = "4",
) -> tuple[Image.Image, tuple[int, int]]:
    """
    Render a 1280x720 studio backdrop with an exact 400x600 slot on the right.
    Returns (backdrop_rgba_image, (slot_x, slot_y)).
    """
    slot_x = 764
    slot_y = 66

    if dark_mode:
        bg = "radial-gradient(circle at 25% 30%, #1C2026 0%, #121417 100%)"
        ink = "#F3F2EE"
        sub = "#A9B0BC"
        card_bg = "#1D2025"
        card_border = "#2D313A"
        accent = "#34B380"
        accent_soft = "#163226"
        accent_ink = "#84E4BD"
        frame_border = "#2D313A"
        chrome_bg = "#242830"
    else:
        bg = "radial-gradient(circle at 25% 30%, #FFFFFF 0%, #F5F3EE 100%)"
        ink = "#181A1F"
        sub = "#525866"
        card_bg = "#FFFFFF"
        card_border = "#E2DDD3"
        accent = "#1B7D58"
        accent_soft = "#E6F4EE"
        accent_ink = "#12583D"
        frame_border = "#DFDAD0"
        chrome_bg = "#EFECE6"

    bullets_html = ""
    for text, active in bullets:
        cls = "bullet active" if active else "bullet"
        bullets_html += f'<div class="{cls}"><span class="dot"></span><span>{text}</span></div>'

    html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    width: 1280px;
    height: 720px;
    background: {bg};
    color: {ink};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    position: relative;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }}
  .left {{
    position: absolute;
    left: 84px;
    top: 112px;
    width: 560px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }}
  .brand-row {{
    display: flex;
    align-items: center;
    gap: 12px;
  }}
  .brand-row svg {{
    width: 38px;
    height: 38px;
  }}
  .step-tag {{
    display: inline-flex;
    align-items: center;
    padding: 5px 12px;
    border-radius: 99px;
    background: {accent_soft};
    color: {accent_ink};
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }}
  h2 {{
    margin: 4px 0 0;
    font-size: 40px;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.12;
  }}
  p {{
    margin: 0;
    font-size: 18px;
    line-height: 1.48;
    color: {sub};
  }}
  .bullets {{
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }}
  .bullet {{
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-radius: 11px;
    background: {card_bg};
    border: 1px solid {card_border};
    font-size: 15px;
    font-weight: 600;
    color: {sub};
  }}
  .bullet.active {{
    border-color: {accent};
    color: {ink};
    box-shadow: 0 4px 14px rgba(27, 125, 88, 0.10);
  }}
  .dot {{
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: {card_border};
    flex-shrink: 0;
  }}
  .bullet.active .dot {{
    background: {accent};
  }}
  .toolbar-anchor {{
    position: absolute;
    left: {slot_x - 8}px;
    top: {slot_y - 44}px;
    width: {POPUP_W + 16}px;
    height: 36px;
    border-radius: 10px;
    background: {chrome_bg};
    border: 1px solid {frame_border};
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    font-size: 12px;
    color: {sub};
  }}
  .ext-pin {{
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    color: {ink};
  }}
  .ext-pin svg {{
    width: 20px;
    height: 20px;
  }}
  .badge {{
    padding: 1px 6px;
    border-radius: 6px;
    background: #1B7D58;
    color: #FFFFFF;
    font-size: 10.5px;
    font-weight: 800;
  }}
  .popup-shadow {{
    position: absolute;
    left: {slot_x}px;
    top: {slot_y}px;
    width: {POPUP_W}px;
    height: {POPUP_H}px;
    border-radius: 16px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25), 0 0 0 1px {frame_border};
  }}
</style>
</head>
<body>
  <div class="left">
    <div class="brand-row">
      {icon_svg}
      <span class="step-tag">{step_label}</span>
    </div>
    <h2>{headline}</h2>
    <p>{subcopy}</p>
    <div class="bullets">{bullets_html}</div>
  </div>

  <div class="toolbar-anchor">
    <span>Chrome Extension Toolbar</span>
    <span class="ext-pin">{icon_svg} Clipwise <span class="badge">{badge_text}</span></span>
  </div>
  <div class="popup-shadow"></div>
</body>
</html>"""
    page = browser.new_page()
    page.set_viewport_size({"width": WIDTH, "height": HEIGHT})
    page.set_content(html, wait_until="load")
    page.screenshot(path=str(out_path))
    page.close()
    return Image.open(out_path).convert("RGBA"), (slot_x, slot_y)


def make_rounded_mask(w: int, h: int, radius: int) -> Image.Image:
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=radius, fill=255)
    return mask


POPUP_MASK = make_rounded_mask(POPUP_W, POPUP_H, 16)


def make_compositor(backdrop: Image.Image, slot_xy: tuple[int, int]):
    sx, sy = slot_xy

    def composite(popup_png_path: Path) -> Image.Image:
        canvas = backdrop.copy()
        popup_img = Image.open(popup_png_path).convert("RGBA").resize((POPUP_W, POPUP_H), Image.Resampling.LANCZOS)
        canvas.paste(popup_img, (sx, sy), POPUP_MASK)
        return canvas

    return composite


def main() -> None:
    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    icon_svg = ICON_SVG_PATH.read_text(encoding="utf-8")

    server = ThreadingHTTPServer(("127.0.0.1", 0), make_mock_store_handler())
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"
    print(f"Mock demo store running at {base_url}")

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp_dir = Path(tmp_str)
        timeline = DemoTimeline(tmp_dir)
        user_data_dir = tmp_dir / "chrome_profile"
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
                print(f"Loaded extension ID: {ext_id}")

                # Pre-render crisp title cards and studio backdrops
                intro_img = render_title_card(
                    context,
                    icon_svg,
                    tmp_dir / "intro.png",
                    eyebrow="Chrome Extension · Manifest V3",
                    title="Clipwise",
                    subtitle="Find every promo code, live offer, and official deal for your active site or any store you search.",
                    pills=["Active Tab Scanner", "Universal Site Search", "Checkout Auto-Tester"],
                )
                outro_img = render_title_card(
                    context,
                    icon_svg,
                    tmp_dir / "outro.png",
                    eyebrow="Open Source · Zero Tracking",
                    title="Clipwise for Chrome",
                    subtitle="Local-first coupon discovery, personal vault, and checkout savings.",
                    pills=["Manifest V3", "65+ Official Store Programs", "Load Unpacked: extension/"],
                )

                backdrop_active, slot_xy = build_studio_backdrop(
                    context,
                    icon_svg,
                    tmp_dir / "bd_active.png",
                    dark_mode=False,
                    step_label="Popup Explorer",
                    headline="Every offer on the current website",
                    subcopy="On-page promos, official store pages, and live feeds merged and scored in one clean ticket list.",
                    bullets=[
                        ("Copy, bookmark & vote worked/failed", True),
                        ("Expand live per-source diagnostics", False),
                        ("Search any other store without leaving", False),
                    ],
                    badge_text="4",
                )
                backdrop_sources, _ = build_studio_backdrop(
                    context,
                    icon_svg,
                    tmp_dir / "bd_sources.png",
                    dark_mode=False,
                    step_label="Live Diagnostics",
                    headline="Transparent multi-source scanning",
                    subcopy="See exactly how many offers came from the active page, merchant site, live feeds, and your vault.",
                    bullets=[
                        ("Copy, bookmark & vote worked/failed", False),
                        ("Expand live per-source diagnostics", True),
                        ("Search any other store without leaving", False),
                    ],
                    badge_text="4",
                )
                backdrop_search, _ = build_studio_backdrop(
                    context,
                    icon_svg,
                    tmp_dir / "bd_search.png",
                    dark_mode=False,
                    step_label="Universal Search",
                    headline="Enter any website or brand name",
                    subcopy="Look up Nike, Sephora, Best Buy, or any domain with instant autocomplete and 1-click return.",
                    bullets=[
                        ("Copy, bookmark & vote worked/failed", False),
                        ("Expand live per-source diagnostics", False),
                        ("Search any other store without leaving", True),
                    ],
                    badge_text="Live",
                )
                backdrop_dark, _ = build_studio_backdrop(
                    context,
                    icon_svg,
                    tmp_dir / "bd_dark.png",
                    dark_mode=True,
                    step_label="Dark Mode",
                    headline="Polished light & dark themes",
                    subcopy="Warm porcelain by day, crisp charcoal & emerald by night — respects system preference or manual choice.",
                    bullets=[
                        ("System, Light & Dark theme options", True),
                        ("Personal vault syncs votes & saves", True),
                        ("Private local storage & JSON export", True),
                    ],
                    badge_text="4",
                )

                # --- INTRO (1.8s) ---
                timeline.add_image(intro_img, 1.8)

                # --- SCENE 1: Live Checkout Auto-Tester (Full 1280x720) ---
                store_page = context.new_page()
                store_page.set_viewport_size({"width": WIDTH, "height": HEIGHT})
                store_page.goto(f"{base_url}/checkout", wait_until="networkidle")

                pill = store_page.locator("#clipwise-checkout-host").locator("#cw-floating-pill")
                pill.wait_for(state="visible", timeout=10000)
                timeline.ensure_cursor(store_page, 640, 340)
                timeline.capture(store_page, 0.9)

                # Glide to floating pill & open drawer
                timeline.move_and_click(store_page, pill, steps=12)
                drawer = store_page.locator("#clipwise-checkout-host").locator("#cw-checkout-drawer")
                drawer.wait_for(state="visible", timeout=5000)
                timeline.capture(store_page, 0.7)

                # Glide to Auto-Test button & click
                autotest_btn = store_page.locator("#clipwise-checkout-host").locator("#cw-autotest-btn")
                box = autotest_btn.bounding_box()
                if box:
                    tx = box["x"] + box["width"] * 0.5
                    ty = box["y"] + box["height"] * 0.5
                    timeline.move_to(store_page, tx, ty, steps=10, step_dt=0.04)
                    store_page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0.75)", [tx, ty])
                    timeline.capture(store_page, 0.06)
                    autotest_btn.click()
                    store_page.evaluate("([x, y]) => window.__cwSetCursor(x, y, 0)", [tx, ty])

                # Record real-time sequential testing and total drop to $96.00
                result_banner = store_page.locator("#clipwise-checkout-host").locator("#cw-result-banner")
                timeline.record_until_visible(store_page, result_banner, max_s=7.0, fps=12)
                result_banner.wait_for(state="visible", timeout=5000)
                timeline.capture(store_page, 1.8)

                # --- SCENE 2: Popup Light Mode Interactions (Studio 1280x720) ---
                comp_active = make_compositor(backdrop_active, slot_xy)
                comp_sources = make_compositor(backdrop_sources, slot_xy)
                comp_search = make_compositor(backdrop_search, slot_xy)
                comp_dark = make_compositor(backdrop_dark, slot_xy)

                popup_page = context.new_page()
                popup_page.set_viewport_size({"width": POPUP_W, "height": POPUP_H})
                popup_url = f"chrome-extension://{ext_id}/popup/popup.html?site={base_url}/checkout"
                popup_page.goto(popup_url, wait_until="networkidle")
                popup_page.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                timeline.ensure_cursor(popup_page, 200, 120)
                timeline.capture(popup_page, 1.0, comp_active)

                # Copy code
                timeline.move_and_click(popup_page, popup_page.locator(".btn-copy").first, steps=10, composite_fn=comp_active)
                popup_page.locator(".btn-copy.copied").first.wait_for(state="visible", timeout=3000)
                timeline.capture(popup_page, 0.7, comp_active)

                # Bookmark offer
                timeline.move_and_click(popup_page, popup_page.locator(".save-btn").first, steps=9, composite_fn=comp_active)
                timeline.capture(popup_page, 0.45, comp_active)

                # Vote worked
                timeline.move_and_click(popup_page, popup_page.locator(".vote-btn").first, steps=8, composite_fn=comp_active)
                timeline.capture(popup_page, 0.45, comp_active)

                # Expand live sources panel
                timeline.move_and_click(popup_page, popup_page.locator("#sources-toggle-btn"), steps=9, composite_fn=comp_sources)
                timeline.capture(popup_page, 1.3, comp_sources)

                # --- SCENE 3: Entered Website Search + Dark Mode (Studio 1280x720) ---
                popup_page.locator("#sources-toggle-btn").click()
                popup_page.wait_for_timeout(120)

                search_input = popup_page.locator("#site-search-input")
                timeline.move_and_click(popup_page, search_input, steps=8, composite_fn=comp_search)
                popup_page.locator("#clear-search-btn").click()
                popup_page.wait_for_timeout(100)
                for ch in "nike":
                    popup_page.keyboard.type(ch)
                    popup_page.wait_for_timeout(75)
                    timeline.capture(popup_page, 0.09, comp_search)

                popup_page.locator("#autocomplete-list").wait_for(state="visible", timeout=4000)
                timeline.capture(popup_page, 0.65, comp_search)

                timeline.move_and_click(popup_page, popup_page.locator("#site-search-submit"), steps=8, composite_fn=comp_search)
                popup_page.wait_for_function(
                    "() => (document.getElementById('target-subtitle')?.textContent || '').toLowerCase().includes('nike.com')",
                    timeout=10000,
                )
                popup_page.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                timeline.capture(popup_page, 1.5, comp_search)

                # Switch theme to dark cleanly via Options page & show dark popup
                options_page = context.new_page()
                options_page.set_viewport_size({"width": WIDTH, "height": HEIGHT})
                options_page.goto(f"chrome-extension://{ext_id}/options/options.html", wait_until="networkidle")
                options_page.locator("#theme-select").select_option("dark")
                options_page.wait_for_timeout(250)

                popup_dark = context.new_page()
                popup_dark.set_viewport_size({"width": POPUP_W, "height": POPUP_H})
                popup_dark.goto(popup_url, wait_until="networkidle")
                popup_dark.locator(".ticket-card").first.wait_for(state="visible", timeout=10000)
                timeline.ensure_cursor(popup_dark, 200, 260)
                timeline.capture(popup_dark, 1.6, comp_dark)

                # --- SCENE 4: Options & Saved Vault (Full 1280x720) ---
                options_page.locator("#theme-select").select_option("light")
                options_page.wait_for_timeout(250)
                options_page.bring_to_front()
                timeline.ensure_cursor(options_page, 480, 200)
                timeline.capture(options_page, 1.0)

                target_scroll = options_page.evaluate(
                    "Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, document.getElementById('vault').offsetTop - 28))"
                )
                for step in range(1, 16):
                    t = step / 15.0
                    ease = 3 * t * t - 2 * t * t * t
                    y_scroll = int(ease * target_scroll)
                    options_page.evaluate("(y) => window.scrollTo(0, y)", y_scroll)
                    timeline.capture(options_page, 0.05)

                timeline.capture(options_page, 1.3)

                # --- OUTRO (1.8s) ---
                timeline.add_image(outro_img, 1.8)
            finally:
                context.close()
                server.shutdown()

        concat_txt = tmp_dir / "frames.txt"
        total_dur = timeline.write_concat_file(concat_txt)
        print(f"Captured {len(timeline.entries)} timeline entries ({total_dur:.2f}s total)")

        # Encode HD MP4 (1280x720, 24fps, H.264)
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_txt),
                "-vf",
                "fps=24,format=yuv420p",
                "-c:v",
                "libx264",
                "-crf",
                "19",
                "-preset",
                "medium",
                "-movflags",
                "+faststart",
                str(MP4_PATH),
            ],
            check=True,
        )

        # Two-pass optimized palette GIF (800x450, 12fps)
        palette_path = tmp_dir / "palette.png"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(MP4_PATH),
                "-vf",
                "fps=12,scale=800:-1:flags=lanczos,palettegen=max_colors=256:stats_mode=diff",
                str(palette_path),
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(MP4_PATH),
                "-i",
                str(palette_path),
                "-lavfi",
                "fps=12,scale=800:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
                "-loop",
                "0",
                str(GIF_PATH),
            ],
            check=True,
        )

    mp4_mb = MP4_PATH.stat().st_size / (1024 * 1024)
    gif_mb = GIF_PATH.stat().st_size / (1024 * 1024)
    print(f"Generated MP4: {MP4_PATH} ({mp4_mb:.2f} MB)")
    print(f"Generated GIF: {GIF_PATH} ({gif_mb:.2f} MB)")


if __name__ == "__main__":
    main()

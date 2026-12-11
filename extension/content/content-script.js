/**
 * Content Script 3: Runtime Message Handler & Shadow DOM Checkout Helper Pill/Drawer
 * Classic script (no ES module import/export) guarded against double-injection.
 */
(() => {
  const ns = (window.__ClipwiseContent = window.__ClipwiseContent || {});
  if (ns.initialized) return;
  ns.initialized = true;

  let widgetState = {
    domain: '',
    brandName: '',
    codes: [],
    expanded: false,
    dismissed: false,
    testing: false,
    stopRequested: false,
    progressText: '',
    resultBanner: ''
  };

  let hostEl = null;
  let shadow = null;
  let lastNotifiedSignature = '';

  function ensureShadowHost() {
    if (hostEl && document.documentElement.contains(hostEl)) {
      return shadow;
    }
    hostEl = document.createElement('div');
    hostEl.id = 'clipwise-checkout-host';
    hostEl.style.position = 'fixed';
    hostEl.style.bottom = '20px';
    hostEl.style.right = '20px';
    hostEl.style.zIndex = '2147483640';
    hostEl.style.fontFamily = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    shadow = hostEl.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      * { box-sizing: border-box; }
      .cw-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 999px;
        border: 1px solid #166547;
        background: #1B7D58;
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 8px 24px rgba(17, 24, 39, 0.18);
        transition: transform 0.15s ease, background 0.15s ease;
      }
      .cw-pill:hover { background: #146345; transform: translateY(-1px); }
      .cw-pill-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #FCD34D;
        flex-shrink: 0;
      }
      .cw-drawer {
        width: 312px;
        background: #FAF9F6;
        color: #181A1F;
        border: 1px solid #E2DDD3;
        border-radius: 14px;
        box-shadow: 0 16px 40px rgba(17, 24, 39, 0.22);
        overflow: hidden;
      }
      .cw-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        background: #FFFFFF;
        border-bottom: 1px solid #EAE6DE;
      }
      .cw-brand {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 700;
        color: #181A1F;
      }
      .cw-mark {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        background: #1B7D58;
        color: #FFFFFF;
        display: grid;
        place-items: center;
        font-size: 12px;
        font-weight: 800;
      }
      .cw-icon-btn {
        border: none;
        background: transparent;
        color: #6B7280;
        cursor: pointer;
        font-size: 15px;
        padding: 2px 6px;
        border-radius: 6px;
      }
      .cw-icon-btn:hover { background: #F1EFEA; color: #181A1F; }
      .cw-body { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
      .cw-sub { font-size: 12px; color: #525866; margin: 0; line-height: 1.4; }
      .cw-primary {
        width: 100%;
        padding: 10px 12px;
        border-radius: 9px;
        border: none;
        background: #1B7D58;
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .cw-primary:hover { background: #146345; }
      .cw-primary:disabled { opacity: 0.6; cursor: default; }
      .cw-stop {
        width: 100%;
        padding: 8px 12px;
        border-radius: 9px;
        border: 1px solid #DC2626;
        background: #FEF2F2;
        color: #B91C1C;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .cw-status {
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 12px;
        background: #E6F4EE;
        color: #12583D;
        border: 1px solid #C3E4D5;
      }
      .cw-list { display: flex; flex-direction: column; gap: 6px; max-height: 190px; overflow-y: auto; }
      .cw-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 9px;
        border-radius: 8px;
        background: #FFFFFF;
        border: 1px solid #E6E2DA;
      }
      .cw-code-pill {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: #181A1F;
      }
      .cw-row-badge { font-size: 11px; color: #1B7D58; font-weight: 600; }
      .cw-apply-btn {
        padding: 4px 10px;
        border-radius: 6px;
        border: 1px solid #1B7D58;
        background: #FFFFFF;
        color: #1B7D58;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .cw-apply-btn:hover { background: #E6F4EE; }
      .cw-foot {
        display: flex;
        justify-content: space-between;
        padding: 8px 14px 10px;
        border-top: 1px solid #EAE6DE;
        font-size: 11px;
      }
      .cw-link-btn {
        border: none;
        background: transparent;
        color: #6B7280;
        cursor: pointer;
        padding: 0;
        font-size: 11px;
      }
      .cw-link-btn:hover { color: #181A1F; text-decoration: underline; }
    `;
    shadow.appendChild(style);
    const root = document.createElement('div');
    root.id = 'cw-root';
    shadow.appendChild(root);

    (document.body || document.documentElement).appendChild(hostEl);
    return shadow;
  }

  function renderWidget() {
    if (widgetState.dismissed || widgetState.codes.length === 0) {
      if (hostEl) hostEl.remove();
      hostEl = null;
      shadow = null;
      return;
    }

    const s = ensureShadowHost();
    const root = s.getElementById('cw-root');
    root.replaceChildren();

    if (!widgetState.expanded) {
      const pill = document.createElement('button');
      pill.id = 'cw-floating-pill';
      pill.className = 'cw-pill';
      pill.type = 'button';

      const dot = document.createElement('span');
      dot.className = 'cw-pill-dot';
      const label = document.createElement('span');
      const count = widgetState.codes.length;
      label.textContent = `Clipwise · ${count} ${count === 1 ? 'code' : 'codes'} found`;

      pill.appendChild(dot);
      pill.appendChild(label);
      pill.addEventListener('click', () => {
        widgetState.expanded = true;
        renderWidget();
      });
      root.appendChild(pill);
      return;
    }

    const drawer = document.createElement('section');
    drawer.id = 'cw-checkout-drawer';
    drawer.className = 'cw-drawer';

    // Header
    const head = document.createElement('div');
    head.className = 'cw-head';
    const brand = document.createElement('div');
    brand.className = 'cw-brand';
    const mark = document.createElement('span');
    mark.className = 'cw-mark';
    mark.textContent = '%';
    const title = document.createElement('span');
    title.textContent = `Clipwise · ${widgetState.brandName || widgetState.domain}`;
    brand.appendChild(mark);
    brand.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.id = 'cw-collapse-btn';
    closeBtn.className = 'cw-icon-btn';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Minimize Clipwise drawer');
    closeBtn.textContent = '—';
    closeBtn.addEventListener('click', () => {
      widgetState.expanded = false;
      renderWidget();
    });

    head.appendChild(brand);
    head.appendChild(closeBtn);
    drawer.appendChild(head);

    // Body
    const body = document.createElement('div');
    body.className = 'cw-body';

    const sub = document.createElement('p');
    sub.className = 'cw-sub';
    sub.textContent = `Promo box detected. Test ${widgetState.codes.length} discovered ${widgetState.codes.length === 1 ? 'code' : 'codes'} automatically or apply one below.`;
    body.appendChild(sub);

    if (widgetState.testing) {
      const stopBtn = document.createElement('button');
      stopBtn.id = 'cw-stop-test-btn';
      stopBtn.className = 'cw-stop';
      stopBtn.type = 'button';
      stopBtn.textContent = widgetState.progressText || 'Stop Auto-Test';
      stopBtn.addEventListener('click', () => {
        widgetState.stopRequested = true;
      });
      body.appendChild(stopBtn);
    } else {
      const testBtn = document.createElement('button');
      testBtn.id = 'cw-autotest-btn';
      testBtn.className = 'cw-primary';
      testBtn.type = 'button';
      testBtn.textContent = `Auto-Test ${widgetState.codes.length} ${widgetState.codes.length === 1 ? 'Code' : 'Codes'}`;
      testBtn.addEventListener('click', () => runWidgetAutoTest());
      body.appendChild(testBtn);
    }

    if (widgetState.resultBanner) {
      const status = document.createElement('div');
      status.id = 'cw-result-banner';
      status.className = 'cw-status';
      status.textContent = widgetState.resultBanner;
      body.appendChild(status);
    }

    const list = document.createElement('div');
    list.className = 'cw-list';
    for (const offer of widgetState.codes) {
      const row = document.createElement('div');
      row.className = 'cw-row';

      const left = document.createElement('div');
      const codeSpan = document.createElement('div');
      codeSpan.className = 'cw-code-pill';
      codeSpan.textContent = offer.code;
      const badgeSpan = document.createElement('div');
      badgeSpan.className = 'cw-row-badge';
      badgeSpan.textContent = offer.badge || 'Promo Code';
      left.appendChild(codeSpan);
      left.appendChild(badgeSpan);

      const applyBtn = document.createElement('button');
      applyBtn.className = 'cw-apply-btn';
      applyBtn.type = 'button';
      applyBtn.textContent = 'Apply';
      applyBtn.addEventListener('click', async () => {
        applyBtn.disabled = true;
        applyBtn.textContent = 'Trying…';
        const res = await ns.applySingleCode(offer.code);
        if (res.applied) {
          applyBtn.textContent = 'Applied ✓';
          widgetState.resultBanner = res.savings > 0
            ? `Applied ${offer.code} — saved ${res.currency}${res.savings.toFixed(2)}!`
            : `Applied ${offer.code}!`;
        } else {
          applyBtn.textContent = 'Apply';
          widgetState.resultBanner = `${offer.code}: ${res.message || 'Not accepted'}`;
        }
        applyBtn.disabled = false;
        renderWidget();
      });

      row.appendChild(left);
      row.appendChild(applyBtn);
      list.appendChild(row);
    }
    body.appendChild(list);
    drawer.appendChild(body);

    // Footer
    const foot = document.createElement('div');
    foot.className = 'cw-foot';

    const muteBtn = document.createElement('button');
    muteBtn.id = 'cw-mute-site-btn';
    muteBtn.className = 'cw-link-btn';
    muteBtn.type = 'button';
    muteBtn.textContent = 'Hide on this site';
    muteBtn.addEventListener('click', async () => {
      widgetState.dismissed = true;
      renderWidget();
      try {
        await chrome.runtime.sendMessage({
          type: 'TOGGLE_MUTED_DOMAIN',
          domain: widgetState.domain,
          forceMute: true
        });
      } catch {
        // Ignore background disconnect
      }
    });

    const dismissBtn = document.createElement('button');
    dismissBtn.id = 'cw-dismiss-btn';
    dismissBtn.className = 'cw-link-btn';
    dismissBtn.type = 'button';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.addEventListener('click', () => {
      widgetState.dismissed = true;
      renderWidget();
    });

    foot.appendChild(muteBtn);
    foot.appendChild(dismissBtn);
    drawer.appendChild(foot);

    root.appendChild(drawer);
  }

  async function runWidgetAutoTest() {
    if (widgetState.testing) return;
    widgetState.testing = true;
    widgetState.stopRequested = false;
    widgetState.resultBanner = '';
    renderWidget();

    const outcome = await ns.autoTestCodes(
      widgetState.codes,
      ({ index, total, code }) => {
        widgetState.progressText = `Testing ${code} (${index}/${total}) · Stop`;
        const btn = shadow?.getElementById('cw-stop-test-btn');
        if (btn) btn.textContent = widgetState.progressText;
      },
      () => widgetState.stopRequested
    );

    widgetState.testing = false;
    if (outcome.best) {
      const s = outcome.best;
      widgetState.resultBanner = s.savings > 0
        ? `Best code ${s.code} applied! Saved ${s.currency}${s.savings.toFixed(2)}.`
        : `Best code ${s.code} applied!`;
    } else if (outcome.stopped) {
      widgetState.resultBanner = 'Auto-test stopped.';
    } else {
      widgetState.resultBanner = 'None of the tested codes lowered the order total.';
    }
    renderWidget();
  }

  async function checkAndNotifyCheckout() {
    if (widgetState.dismissed) return;
    const state = ns.getCheckoutState();
    if (!state.detected) return;

    const sig = `${window.location.href}::${state.hasInput}::${state.hasToggle}`;
    if (sig === lastNotifiedSignature && widgetState.codes.length > 0) return;
    lastNotifiedSignature = sig;

    try {
      const resp = await chrome.runtime.sendMessage({
        type: 'CONTENT_CHECKOUT_READY',
        url: window.location.href
      });
      if (resp?.ok && resp.showWidget && Array.isArray(resp.codes) && resp.codes.length > 0) {
        widgetState.domain = resp.domain || window.location.hostname;
        widgetState.brandName = resp.brandName || widgetState.domain;
        widgetState.codes = resp.codes;
        renderWidget();
      }
    } catch {
      // Service worker may be waking up or muted
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return;

    if (message.type === 'SCAN_PAGE') {
      sendResponse(ns.collectPageSignals());
      return;
    }

    if (message.type === 'GET_CHECKOUT_STATE') {
      sendResponse(ns.getCheckoutState());
      return;
    }

    if (message.type === 'APPLY_CODE') {
      ns.applySingleCode(message.code)
        .then((res) => sendResponse({ ok: true, result: res }))
        .catch((err) => sendResponse({ ok: false, error: err?.message || 'Apply failed' }));
      return true;
    }

    if (message.type === 'AUTO_TEST_CODES') {
      ns.autoTestCodes(message.codes || [])
        .then((res) => sendResponse({ ok: true, result: res }))
        .catch((err) => sendResponse({ ok: false, error: err?.message || 'Auto-test failed' }));
      return true;
    }
  });

  // Initial check + debounced SPA checkout mutation observer
  setTimeout(checkAndNotifyCheckout, 450);

  let mutationTimer = null;
  if (document.body && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver((mutations) => {
      const onlyOwn = mutations.every((m) => m.target === hostEl || (m.target.closest && m.target.closest('#clipwise-checkout-host')));
      if (onlyOwn) return;
      clearTimeout(mutationTimer);
      mutationTimer = setTimeout(checkAndNotifyCheckout, 800);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();

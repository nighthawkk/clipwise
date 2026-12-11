/**
 * Content Script 2: Checkout Promo Detector & Sequential Auto-Tester
 * Classic script (no ES module import/export) guarded against double-injection.
 */
(() => {
  const ns = (window.__ClipwiseContent = window.__ClipwiseContent || {});
  if (ns.getCheckoutState) return;

  const POSITIVE_PROMO_REGEX = /(coupon|promo(?:tion|tional)?|discount|voucher|reduction|offer[_\s-]?code|referral[_\s-]?code)/i;
  const NEGATIVE_FIELD_REGEX = /(cvv|cvc|cid|security|zip|postal|postcode|pincode|pin[_\s-]?code|delivery[_\s-]?pin|pin\b|gstin|gst[_\s-]?no|pan[_\s-]?card|aadhaar|ifsc|upi[_\s-]?id|vpa|card|cc-num|gift[_\s-]?card|phone|tel|area|country|state|verification|otp|2fa|passcode|password|email|search|quantity|qty)/i;
  const TOGGLE_TEXT_REGEX = /(have\s+a\s+(promo|coupon|discount|voucher)|add\s+(a\s+)?(promo|coupon|discount|voucher)|enter\s+(a\s+)?(promo|coupon|voucher)|apply\s+(a\s+)?(promo|coupon|voucher)|view\s+all\s+coupons|promo\s*\/\s*gift\s*voucher)/i;
  const APPLY_BTN_REGEX = /^(apply|redeem|submit|use|add|go|ok|validate)$/i;
  const APPLY_BTN_CONTAINS_REGEX = /\b(apply|redeem|apply\s+coupon|apply\s+voucher)\b/i;

  function isOwnExtensionNode(el) {
    return Boolean(el && el.closest && el.closest('#clipwise-checkout-host'));
  }

  function isVisible(el) {
    if (!el || isOwnExtensionNode(el)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getAssociatedLabelText(input) {
    const parts = [];
    if (input.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
        if (lbl) parts.push(lbl.textContent || '');
      } catch {
        // Ignore invalid CSS escape edge cases
      }
    }
    const parentLabel = input.closest('label');
    if (parentLabel) parts.push(parentLabel.textContent || '');

    const prev = input.previousElementSibling;
    if (prev && /label|span|div|p/i.test(prev.tagName)) {
      parts.push((prev.textContent || '').slice(0, 80));
    }
    return parts.join(' ').trim();
  }

  function getInputSignalString(input) {
    return [
      input.name || '',
      input.id || '',
      input.placeholder || '',
      input.getAttribute('aria-label') || '',
      input.getAttribute('data-testid') || '',
      input.getAttribute('autocomplete') || '',
      input.className || '',
      getAssociatedLabelText(input)
    ].join(' ');
  }

  function findApplyButtonNear(input) {
    const containers = [
      input.parentElement,
      input.closest('form'),
      input.parentElement?.parentElement,
      input.closest('[class*="promo" i], [class*="coupon" i], [class*="discount" i]')
    ].filter(Boolean);

    for (const box of containers) {
      const buttons = box.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]');
      for (const btn of buttons) {
        if (!isVisible(btn) || btn === input) continue;
        const label = (btn.innerText || btn.textContent || btn.value || btn.getAttribute('aria-label') || '').trim();
        if (APPLY_BTN_REGEX.test(label) || APPLY_BTN_CONTAINS_REGEX.test(label)) {
          return btn;
        }
      }
    }
    return null;
  }

  function findPromoToggle() {
    const candidates = document.querySelectorAll('button, a, [role="button"], summary');
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const text = (el.innerText || el.textContent || '').trim();
      if (text.length > 80) continue;
      if (TOGGLE_TEXT_REGEX.test(text)) {
        return el;
      }
    }
    return null;
  }

  ns.findPromoControls = function findPromoControls() {
    const inputs = document.querySelectorAll('input');
    for (const input of inputs) {
      if (!isVisible(input)) continue;
      const type = (input.type || 'text').toLowerCase();
      if (!['text', 'search', ''].includes(type)) continue;
      if (input.readOnly || input.disabled) continue;

      const signal = getInputSignalString(input);
      if (NEGATIVE_FIELD_REGEX.test(signal)) continue;
      if (!POSITIVE_PROMO_REGEX.test(signal)) continue;

      const applyButton = findApplyButtonNear(input);
      return {
        input,
        applyButton,
        toggleButton: null
      };
    }

    const toggleButton = findPromoToggle();
    if (toggleButton) {
      return {
        input: null,
        applyButton: null,
        toggleButton
      };
    }

    return null;
  };

  function parseCurrencyNumber(text) {
    if (!text) return null;
    const match = /(₹|\bRs\.?|\bINR|[$€£])\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i.exec(text);
    if (!match) return null;
    const num = Number.parseFloat(match[2].replace(/,/g, ''));
    if (!Number.isFinite(num)) return null;
    const currency = /^(?:₹|rs\.?|inr)$/i.test(match[1]) ? '₹' : match[1];
    return {
      currency,
      amount: num,
      formatted: `${currency}${num.toFixed(2)}`
    };
  }

  ns.detectOrderTotal = function detectOrderTotal() {
    const selectors = [
      '[data-testid*="grand-total" i]',
      '[data-testid*="order-total" i]',
      '[data-testid*="total" i]',
      '[id*="grand-total" i]',
      '[id*="order-total" i]',
      '[class*="grand-total" i]',
      '[class*="order-total" i]',
      '[id*="total" i]',
      '[class*="total" i]',
      '[class*="subtotal" i]'
    ];

    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        if (!isVisible(el)) continue;
        const text = (el.innerText || el.textContent || '').trim();
        if (text.length > 90) continue;
        // Skip strikethrough original prices
        if (el.tagName === 'S' || el.tagName === 'DEL') continue;
        const parsed = parseCurrencyNumber(text);
        if (parsed && parsed.amount > 0) {
          return parsed;
        }
      }
    }
    return null;
  };

  ns.getCheckoutState = function getCheckoutState() {
    const controls = ns.findPromoControls();
    const total = ns.detectOrderTotal();
    return {
      detected: Boolean(controls),
      hasInput: Boolean(controls?.input),
      hasToggle: Boolean(controls?.toggleButton),
      currentTotal: total ? total.amount : null,
      currency: total ? total.currency : '$',
      formattedTotal: total ? total.formatted : null
    };
  };

  function setInputValueReactSafe(input, value) {
    input.focus();
    const proto = Object.getPrototypeOf(input);
    const descriptor =
      Object.getOwnPropertyDescriptor(proto, 'value') ||
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

    if (descriptor && descriptor.set) {
      descriptor.set.call(input, value);
    } else {
      input.value = value;
    }

    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function detectStatusMessageNear(container) {
    if (!container) return { message: '', looksError: false, looksSuccess: false };
    const statusEl = container.querySelector(
      '[role="alert"], [aria-live], [class*="error" i], [class*="success" i], [class*="status" i], [class*="message" i], [class*="promo" i]'
    );
    const text = statusEl ? (statusEl.innerText || statusEl.textContent || '').trim() : '';
    const looksError = /\b(invalid|expired|not\s+valid|not\s+found|incorrect|error|does\s+not\s+exist|cannot\s+be\s+applied|unavailable)\b/i.test(text);
    const looksSuccess = /\b(applied|saved|discount|success|accepted|activated)\b/i.test(text) && !looksError;
    return { message: text.slice(0, 120), looksError, looksSuccess };
  }

  ns.applySingleCode = async function applySingleCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      return { code, applied: false, error: 'Empty code' };
    }

    let controls = ns.findPromoControls();
    if (controls && !controls.input && controls.toggleButton) {
      controls.toggleButton.click();
      await wait(350);
      controls = ns.findPromoControls();
    }

    if (!controls || !controls.input) {
      return {
        code,
        applied: false,
        beforeTotal: null,
        afterTotal: null,
        savings: 0,
        message: 'No promo code input found on this page'
      };
    }

    const before = ns.detectOrderTotal();
    const beforeTotal = before ? before.amount : null;
    const currency = before ? before.currency : '$';

    setInputValueReactSafe(controls.input, code);
    await wait(80);

    if (controls.applyButton) {
      controls.applyButton.click();
    } else {
      controls.input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true })
      );
      const form = controls.input.closest('form');
      if (form && typeof form.requestSubmit === 'function') {
        try {
          form.requestSubmit();
        } catch {
          // Ignore submit handler constraints
        }
      }
    }

    await wait(750);

    const after = ns.detectOrderTotal();
    const afterTotal = after ? after.amount : beforeTotal;
    const savings =
      beforeTotal !== null && afterTotal !== null && afterTotal < beforeTotal
        ? Math.round((beforeTotal - afterTotal) * 100) / 100
        : 0;

    const statusContainer =
      controls.input.closest('form')?.parentElement ||
      controls.input.closest('form') ||
      controls.input.parentElement?.parentElement ||
      document.body;
    const status = detectStatusMessageNear(statusContainer);
    const applied = savings > 0 || (status.looksSuccess && !status.looksError);

    return {
      code,
      applied,
      beforeTotal,
      afterTotal,
      savings,
      currency,
      message: status.message || (applied ? 'Code applied' : 'Did not lower total')
    };
  };

  ns.autoTestCodes = async function autoTestCodes(codesInput, onProgress = null, shouldStop = null) {
    const uniqueCodes = [];
    const seen = new Set();
    for (const item of codesInput || []) {
      const codeStr = typeof item === 'string' ? item : item?.code;
      const upper = String(codeStr || '').trim().toUpperCase();
      if (upper && !seen.has(upper)) {
        seen.add(upper);
        uniqueCodes.push(upper);
      }
      if (uniqueCodes.length >= 10) break;
    }

    if (uniqueCodes.length === 0) {
      return { best: null, results: [], stopped: false };
    }

    const baseline = ns.detectOrderTotal();
    const baselineAmount = baseline ? baseline.amount : null;
    const currency = baseline ? baseline.currency : '$';

    const results = [];
    let best = null;
    let stopped = false;

    for (let i = 0; i < uniqueCodes.length; i += 1) {
      if (typeof shouldStop === 'function' && shouldStop()) {
        stopped = true;
        break;
      }

      const code = uniqueCodes[i];
      if (typeof onProgress === 'function') {
        onProgress({ index: i + 1, total: uniqueCodes.length, code });
      }

      const outcome = await ns.applySingleCode(code);
      const effectiveSavings =
        baselineAmount !== null && outcome.afterTotal !== null && outcome.afterTotal < baselineAmount
          ? Math.round((baselineAmount - outcome.afterTotal) * 100) / 100
          : outcome.savings;

      const entry = {
        ...outcome,
        applied: outcome.applied || effectiveSavings > 0,
        savings: effectiveSavings,
        currency
      };
      results.push(entry);

      if (entry.applied) {
        if (!best || entry.savings > best.savings) {
          best = entry;
        }
      }
    }

    // Re-apply winning code if any subsequent code test ran after it
    const lastTestedCode = results[results.length - 1]?.code || null;
    if (best && best.code !== lastTestedCode) {
      await ns.applySingleCode(best.code);
    }

    return {
      best,
      results,
      stopped,
      baselineAmount,
      currency
    };
  };
})();

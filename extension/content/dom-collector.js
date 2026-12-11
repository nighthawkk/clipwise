/**
 * Content Script 1: DOM Signal Collector
 * Classic script (no ES module import/export) guarded against double-injection.
 */
(() => {
  const ns = (window.__ClipwiseContent = window.__ClipwiseContent || {});
  if (ns.collectPageSignals) return;

  const PROMO_SELECTOR = [
    'header',
    '[role="banner"]',
    '[class*="promo" i]',
    '[class*="banner" i]',
    '[class*="announcement" i]',
    '[class*="coupon" i]',
    '[class*="discount" i]',
    '[class*="offer" i]',
    '[class*="bank-offer" i]',
    '[class*="offer-list" i]',
    '[class*="coupon-strip" i]',
    '[class*="offer-card" i]',
    '[data-testid*="offer" i]',
    '[class*="topbar" i]',
    '[id*="promo" i]',
    '[id*="banner" i]',
    '[id*="announcement" i]'
  ].join(',');

  const DEAL_LINK_REGEX = /(sale|deals|offers|coupons|promo|clearance|discount|student|outlet|voucher|specials|promotions)/i;
  const PROMO_ALT_REGEX = /(off|sale|deal|save|₹|rs\.?|inr|%|code|coupon|discount|bank|offer|cashback|emi|upi)/i;
  const GENERIC_LINK_LABEL_REGEX = /^(?:go to image|image|shop now|explore|view|view all|banner|click here|learn more|know more)$/i;

  function prettifyLinkTitle(rawText, urlHref) {
    const cleaned = cleanText(rawText);
    if (cleaned && !GENERIC_LINK_LABEL_REGEX.test(cleaned)) {
      return cleaned.slice(0, 70);
    }
    try {
      const segs = new URL(urlHref).pathname
        .split('/')
        .map((s) => s.trim())
        .filter((s) => s && !/^(sections|pages?|c|s|collections?|shop|category)$/i.test(s));
      const slug = segs[segs.length - 1] || '';
      const words = slug.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (words.length >= 3) {
        return words
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
          .slice(0, 70);
      }
    } catch {
      // Fallback below
    }
    return cleaned || 'Official Deals';
  }

  function isOwnExtensionNode(el) {
    return Boolean(el && el.closest && el.closest('#clipwise-checkout-host'));
  }

  function isElementVisible(el) {
    if (!el || isOwnExtensionNode(el)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function cleanText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  ns.collectPageSignals = function collectPageSignals() {
    const metaDescriptions = [];
    const seenMeta = new Set();
    document
      .querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
      .forEach((meta) => {
        const content = cleanText(meta.getAttribute('content'));
        if (content && !seenMeta.has(content)) {
          seenMeta.add(content);
          metaDescriptions.push(content);
        }
      });

    const jsonLdRaw = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
      if (jsonLdRaw.length >= 15) return;
      const text = (script.textContent || '').trim();
      if (text) jsonLdRaw.push(text);
    });

    const bannerTexts = [];
    const seenBanners = new Set();
    document.querySelectorAll(PROMO_SELECTOR).forEach((el) => {
      if (bannerTexts.length >= 25) return;
      if (!isElementVisible(el)) return;
      const text = cleanText(el.innerText || el.textContent);
      if (text.length >= 6 && text.length <= 280 && !seenBanners.has(text)) {
        seenBanners.add(text);
        bannerTexts.push(text);
      }
    });

    document.querySelectorAll('img[alt], [aria-label]').forEach((el) => {
      if (bannerTexts.length >= 34) return;
      if (!isElementVisible(el)) return;
      const raw = cleanText(el.getAttribute('alt') || el.getAttribute('aria-label'));
      if (raw.length >= 8 && raw.length <= 180 && PROMO_ALT_REGEX.test(raw) && !seenBanners.has(raw)) {
        seenBanners.add(raw);
        bannerTexts.push(raw);
      }
    });

    const dealLinks = [];
    const seenUrls = new Set();
    const currentOrigin = window.location.origin;
    const currentHost = window.location.hostname.replace(/^www\./, '');

    document.querySelectorAll('a[href]').forEach((a) => {
      if (dealLinks.length >= 8 || isOwnExtensionNode(a)) return;
      const rawHref = (a.getAttribute('href') || '').trim();
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
      let resolved;
      try {
        resolved = new URL(rawHref, currentOrigin);
      } catch {
        return;
      }
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
      const hostClean = resolved.hostname.replace(/^www\./, '');
      if (hostClean !== currentHost && !hostClean.endsWith(`.${currentHost}`) && !currentHost.endsWith(`.${hostClean}`)) {
        return;
      }

      const linkText = cleanText(a.innerText || a.getAttribute('aria-label') || a.getAttribute('title'));
      const combined = `${resolved.pathname} ${linkText}`;
      if (!DEAL_LINK_REGEX.test(combined)) return;

      const cleanUrl = resolved.href.split('#')[0];
      if (seenUrls.has(cleanUrl)) return;
      seenUrls.add(cleanUrl);
      dealLinks.push({
        title: prettifyLinkTitle(linkText, cleanUrl),
        url: cleanUrl
      });
    });

    // Collect clean visible body excerpt while skipping our own widget
    let bodyExcerpt = '';
    if (document.body) {
      const hostEl = document.getElementById('clipwise-checkout-host');
      const rawBody = cleanText(document.body.innerText || '');
      if (hostEl) {
        const ownText = cleanText(hostEl.shadowRoot?.textContent || '');
        bodyExcerpt = (ownText ? rawBody.replace(ownText, '') : rawBody).slice(0, 12000);
      } else {
        bodyExcerpt = rawBody.slice(0, 12000);
      }
    }

    const checkout = typeof ns.getCheckoutState === 'function'
      ? ns.getCheckoutState()
      : { detected: false, hasToggle: false, currentTotal: null, currency: '$' };

    return {
      url: window.location.href,
      title: document.title || '',
      metaDescriptions,
      jsonLdRaw,
      bannerTexts,
      dealLinks,
      bodyExcerpt,
      checkout
    };
  };
})();

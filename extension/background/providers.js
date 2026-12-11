/**
 * Pluggable offer & coupon discovery providers.
 * All providers return a uniform shape:
 * { id, label, status: 'ok'|'empty'|'unavailable'|'timeout'|'disabled'|'skipped', durationMs, reason?, offers, dealLinks?, checkout? }
 */

import { isSafeHttpUrl, isIpAddress } from '../shared/domain.js';
import { parseMerchantHtml, parseRssFeed } from '../shared/html-parser.js';
import {
  extractOffersFromText,
  extractOffersFromJsonLd,
  parseDiscountInfo,
  isValidPromoCode
} from '../shared/offer-parser.js';
import { findStoreByDomain } from '../shared/store-catalog.js';

export async function fetchWithTimeout(fetchImpl, url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      ...options,
      signal: controller.signal
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export function looksLikeBotChallenge(status, bodyText = '') {
  if (status === 403 || status === 429 || status === 503) return true;
  if (!bodyText || typeof bodyText !== 'string') return false;
  const sample = bodyText.slice(0, 4000).toLowerCase();
  return (
    sample.includes('cf-browser-verification') ||
    sample.includes('challenge-platform') ||
    sample.includes('just a moment...') ||
    sample.includes('verify you are human') ||
    sample.includes('g-recaptcha') ||
    sample.includes('hcaptcha')
  );
}

function mentionsTargetBrand(text, target) {
  if (!text) return false;
  const lower = text.toLowerCase();
  const domainLower = (target.domain || '').toLowerCase();
  const slugLower = (target.brandSlug || '').toLowerCase();
  const nameLower = (target.brandName || '').toLowerCase();

  if (domainLower && lower.includes(domainLower)) return true;
  if (nameLower && nameLower.length >= 3) {
    const escaped = nameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) return true;
  }
  if (slugLower && slugLower.length >= 3) {
    const escaped = slugLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) return true;
  }
  return false;
}

export async function runOnPageProvider({
  target,
  tabId,
  isCurrentTabTarget,
  sendTabMessage,
  injectScripts
}) {
  const start = Date.now();
  const base = { id: 'onPage', label: 'Current Page' };

  if (!isCurrentTabTarget || !tabId || typeof sendTabMessage !== 'function') {
    return { ...base, status: 'skipped', durationMs: 0, offers: [], dealLinks: [] };
  }

  let signals = null;
  try {
    signals = await sendTabMessage(tabId, { type: 'SCAN_PAGE' });
  } catch {
    signals = null;
  }

  if (!signals && typeof injectScripts === 'function') {
    try {
      await injectScripts(tabId, [
        'content/dom-collector.js',
        'content/checkout-helper.js',
        'content/content-script.js'
      ]);
      signals = await sendTabMessage(tabId, { type: 'SCAN_PAGE' });
    } catch {
      signals = null;
    }
  }

  if (!signals || typeof signals !== 'object') {
    return {
      ...base,
      status: 'unavailable',
      durationMs: Date.now() - start,
      reason: 'no_content_script',
      offers: [],
      dealLinks: []
    };
  }

  const offers = [];
  const pageUrl = isSafeHttpUrl(signals.url) ? signals.url : target.url;

  for (const text of signals.bannerTexts || []) {
    offers.push(
      ...extractOffersFromText(text, {
        domain: target.domain,
        source: 'on_page',
        url: pageUrl,
        includeDeals: true
      })
    );
  }

  for (const meta of signals.metaDescriptions || []) {
    offers.push(
      ...extractOffersFromText(meta, {
        domain: target.domain,
        source: 'on_page',
        url: pageUrl,
        includeDeals: true
      })
    );
  }

  if (signals.bodyExcerpt) {
    offers.push(
      ...extractOffersFromText(signals.bodyExcerpt, {
        domain: target.domain,
        source: 'on_page',
        url: pageUrl,
        includeDeals: false
      })
    );
  }

  if (Array.isArray(signals.jsonLdRaw)) {
    const parsedNodes = [];
    for (const raw of signals.jsonLdRaw) {
      try {
        const obj = JSON.parse(raw);
        if (Array.isArray(obj)) parsedNodes.push(...obj);
        else if (obj && Array.isArray(obj['@graph'])) parsedNodes.push(...obj['@graph']);
        else if (obj) parsedNodes.push(obj);
      } catch {
        // Ignore malformed JSON-LD
      }
    }
    offers.push(
      ...extractOffersFromJsonLd(parsedNodes, {
        domain: target.domain,
        source: 'on_page',
        url: pageUrl
      })
    );
  }

  const dealLinks = Array.isArray(signals.dealLinks)
    ? signals.dealLinks.filter((d) => d && isSafeHttpUrl(d.url)).slice(0, 8)
    : [];

  return {
    ...base,
    status: offers.length > 0 ? 'ok' : 'empty',
    durationMs: Date.now() - start,
    offers,
    dealLinks,
    checkout: signals.checkout || { detected: false }
  };
}

export async function runMerchantDirectProvider({ target, fetchImpl }) {
  const start = Date.now();
  const base = { id: 'merchantDirect', label: 'Merchant Site' };

  if (typeof fetchImpl !== 'function' || !target.origin) {
    return { ...base, status: 'unavailable', durationMs: 0, offers: [], dealLinks: [] };
  }

  const homepageUrl = `${target.origin}/`;
  let html = '';
  try {
    const resp = await fetchWithTimeout(
      fetchImpl,
      homepageUrl,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    html = await resp.text();
    if (!resp.ok || looksLikeBotChallenge(resp.status, html)) {
      return {
        ...base,
        status: 'unavailable',
        durationMs: Date.now() - start,
        reason: `http_${resp.status}`,
        offers: [],
        dealLinks: []
      };
    }
  } catch (err) {
    return {
      ...base,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      durationMs: Date.now() - start,
      reason: err?.message || 'fetch_failed',
      offers: [],
      dealLinks: []
    };
  }

  const parsed = parseMerchantHtml(html, homepageUrl);
  const offers = [];

  for (const banner of parsed.bannerTexts) {
    offers.push(
      ...extractOffersFromText(banner, {
        domain: target.domain,
        source: 'merchant_direct',
        url: homepageUrl,
        includeDeals: true
      })
    );
  }

  for (const meta of parsed.metaDescriptions) {
    offers.push(
      ...extractOffersFromText(meta, {
        domain: target.domain,
        source: 'merchant_direct',
        url: homepageUrl,
        includeDeals: true
      })
    );
  }

  if (parsed.textSnippet) {
    offers.push(
      ...extractOffersFromText(parsed.textSnippet, {
        domain: target.domain,
        source: 'merchant_direct',
        url: homepageUrl,
        includeDeals: false
      })
    );
  }

  offers.push(
    ...extractOffersFromJsonLd(parsed.jsonLdOffers, {
      domain: target.domain,
      source: 'merchant_direct',
      url: homepageUrl
    })
  );

  // Follow up to 2 discovered official deal/coupon/sale pages (or probe /deals, /coupons if none found)
  const candidateSubpages = [];
  for (const link of parsed.dealLinks) {
    if (link.url !== homepageUrl && candidateSubpages.length < 2) {
      candidateSubpages.push(link.url);
    }
  }

  const isLocal = target.domain === 'localhost' || isIpAddress(target.domain);
  if (candidateSubpages.length === 0 && !isLocal) {
    candidateSubpages.push(`${target.origin}/coupons`, `${target.origin}/deals`);
  }

  if (candidateSubpages.length > 0) {
    const subResults = await Promise.allSettled(
      candidateSubpages.map(async (subUrl) => {
        const subResp = await fetchWithTimeout(
          fetchImpl,
          subUrl,
          { headers: { Accept: 'text/html,application/xhtml+xml' } },
          3200
        );
        if (!subResp.ok) return null;
        const subHtml = await subResp.text();
        if (looksLikeBotChallenge(subResp.status, subHtml)) return null;
        return { subUrl, parsed: parseMerchantHtml(subHtml, subUrl) };
      })
    );

    for (const res of subResults) {
      if (res.status !== 'fulfilled' || !res.value) continue;
      const { subUrl, parsed: subParsed } = res.value;
      for (const banner of subParsed.bannerTexts) {
        offers.push(
          ...extractOffersFromText(banner, {
            domain: target.domain,
            source: 'merchant_direct',
            url: subUrl,
            includeDeals: true
          })
        );
      }
      if (subParsed.textSnippet) {
        offers.push(
          ...extractOffersFromText(subParsed.textSnippet, {
            domain: target.domain,
            source: 'merchant_direct',
            url: subUrl,
            includeDeals: false
          })
        );
      }
      offers.push(
        ...extractOffersFromJsonLd(subParsed.jsonLdOffers, {
          domain: target.domain,
          source: 'merchant_direct',
          url: subUrl
        })
      );
    }
  }

  return {
    ...base,
    status: offers.length > 0 ? 'ok' : 'empty',
    durationMs: Date.now() - start,
    offers,
    dealLinks: parsed.dealLinks
  };
}

export async function runSlickdealsProvider({ target, fetchImpl, isIndia = false }) {
  const start = Date.now();
  const base = { id: 'slickdeals', label: 'Slickdeals' };

  if (
    isIndia ||
    typeof fetchImpl !== 'function' ||
    !target.brandName ||
    target.domain === 'localhost' ||
    isIpAddress(target.domain)
  ) {
    return { ...base, status: 'skipped', durationMs: 0, offers: [] };
  }

  const query = encodeURIComponent(target.brandName);
  const feedUrl = `https://slickdeals.net/newsearch.php?q=${query}&searcharea=deals&searchin=first&rss=1`;

  try {
    const resp = await fetchWithTimeout(
      fetchImpl,
      feedUrl,
      { headers: { Accept: 'application/rss+xml, application/xml, text/xml' } },
      4500
    );
    const text = await resp.text();
    if (!resp.ok || looksLikeBotChallenge(resp.status, text)) {
      return {
        ...base,
        status: 'unavailable',
        durationMs: Date.now() - start,
        reason: `http_${resp.status}`,
        offers: []
      };
    }

    const items = parseRssFeed(text);
    const offers = [];

    for (const item of items) {
      const combined = `${item.title} ${item.description}`;
      if (!mentionsTargetBrand(combined, target)) continue;

      const extracted = extractOffersFromText(combined, {
        domain: target.domain,
        source: 'slickdeals',
        url: item.link || feedUrl,
        includeDeals: false,
        publishedAt: item.pubDate || null,
        titleHint: item.title
      });

      if (extracted.length > 0) {
        offers.push(...extracted);
      } else {
        const discountInfo = parseDiscountInfo(item.title);
        if (discountInfo.badge || /\b(?:deal|sale|off|promo|coupon|save)\b/i.test(item.title)) {
          offers.push({
            domain: target.domain,
            type: 'deal',
            code: null,
            title: item.title.slice(0, 110),
            description: item.description.slice(0, 180) || item.title,
            badge: discountInfo.badge || 'Deal',
            discountValue: discountInfo.sortValue,
            conditions: {},
            url: isSafeHttpUrl(item.link) ? item.link : '',
            source: 'slickdeals',
            publishedAt: item.pubDate || null
          });
        }
      }
      if (offers.length >= 8) break;
    }

    return {
      ...base,
      status: offers.length > 0 ? 'ok' : 'empty',
      durationMs: Date.now() - start,
      offers
    };
  } catch (err) {
    return {
      ...base,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      durationMs: Date.now() - start,
      reason: err?.message || 'fetch_failed',
      offers: []
    };
  }
}

export async function runDesiDimeProvider({ target, fetchImpl, isIndia = false }) {
  const start = Date.now();
  const base = { id: 'desidime', label: 'DesiDime' };

  if (
    !isIndia ||
    typeof fetchImpl !== 'function' ||
    !target.brandName ||
    target.domain === 'localhost' ||
    isIpAddress(target.domain)
  ) {
    return { ...base, status: 'skipped', durationMs: 0, offers: [] };
  }

  const feedUrl = 'https://www.desidime.com/deals.xml';
  try {
    const resp = await fetchWithTimeout(
      fetchImpl,
      feedUrl,
      { headers: { Accept: 'application/rss+xml, application/xml, text/xml' } },
      4500
    );
    const text = await resp.text();
    if (!resp.ok || looksLikeBotChallenge(resp.status, text)) {
      return {
        ...base,
        status: 'unavailable',
        durationMs: Date.now() - start,
        reason: `http_${resp.status}`,
        offers: []
      };
    }

    const items = parseRssFeed(text);
    const offers = [];

    for (const item of items) {
      const combined = `${item.title} ${item.description}`;
      if (!mentionsTargetBrand(combined, target)) continue;

      const extracted = extractOffersFromText(combined, {
        domain: target.domain,
        source: 'desidime',
        url: item.link || feedUrl,
        includeDeals: false,
        publishedAt: item.pubDate || null,
        titleHint: item.title
      });

      if (extracted.length > 0) {
        offers.push(...extracted);
      } else {
        const discountInfo = parseDiscountInfo(item.title);
        if (discountInfo.badge || /\b(?:deal|sale|off|promo|coupon|save|cashback|instant)\b/i.test(item.title)) {
          offers.push({
            domain: target.domain,
            type: 'deal',
            code: null,
            title: item.title.slice(0, 110),
            description: item.description.slice(0, 180) || item.title,
            badge: discountInfo.badge || 'Deal',
            discountValue: discountInfo.sortValue,
            conditions: {},
            url: isSafeHttpUrl(item.link) ? item.link : '',
            source: 'desidime',
            publishedAt: item.pubDate || null
          });
        }
      }
      if (offers.length >= 8) break;
    }

    return {
      ...base,
      status: offers.length > 0 ? 'ok' : 'empty',
      durationMs: Date.now() - start,
      offers
    };
  } catch (err) {
    return {
      ...base,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      durationMs: Date.now() - start,
      reason: err?.message || 'fetch_failed',
      offers: []
    };
  }
}

export async function runRedditProvider({ target, fetchImpl, isIndia = false }) {
  const start = Date.now();
  const sourceKey = isIndia ? 'reddit_india' : 'reddit';
  const base = { id: 'reddit', label: isIndia ? 'Reddit India' : 'Reddit Deals' };

  if (
    typeof fetchImpl !== 'function' ||
    !target.brandName ||
    target.domain === 'localhost' ||
    isIpAddress(target.domain)
  ) {
    return { ...base, status: 'skipped', durationMs: 0, offers: [] };
  }

  const query = encodeURIComponent(target.brandName);
  const subreddits = isIndia
    ? 'IndianDeals+dealsforindia+IndianBeautyDeals+IndianFashionAddicts+CreditCardsIndia+DesiDeals+coupons'
    : 'coupons+deals+PromoCodeShare+SingleUseCodes+Frugal';
  const apiUrl = `https://www.reddit.com/r/${subreddits}/search.json?q=${query}&restrict_sr=1&sort=new&t=month&limit=15`;

  try {
    const resp = await fetchWithTimeout(
      fetchImpl,
      apiUrl,
      { headers: { Accept: 'application/json' } },
      4500
    );
    const raw = await resp.text();
    if (!resp.ok || looksLikeBotChallenge(resp.status, raw)) {
      return {
        ...base,
        status: 'unavailable',
        durationMs: Date.now() - start,
        reason: `http_${resp.status}`,
        offers: []
      };
    }

    const json = JSON.parse(raw);
    const children = json?.data?.children || [];
    const offers = [];

    for (const child of children) {
      const post = child?.data;
      if (!post || post.removed_by_category) continue;
      const title = String(post.title || '').trim();
      const body = String(post.selftext || '').trim();
      if (body === '[removed]' || body === '[deleted]') continue;

      const combined = `${title} ${body}`;
      if (!mentionsTargetBrand(combined, target)) continue;

      const postUrl = post.permalink ? `https://www.reddit.com${post.permalink}` : '';
      const publishedAt = post.created_utc ? new Date(post.created_utc * 1000).toISOString() : null;

      const extracted = extractOffersFromText(combined, {
        domain: target.domain,
        source: sourceKey,
        url: isSafeHttpUrl(post.url) ? post.url : postUrl,
        includeDeals: false,
        publishedAt,
        titleHint: title
      });

      if (extracted.length > 0) {
        offers.push(...extracted);
      } else {
        const discountInfo = parseDiscountInfo(title);
        if (discountInfo.badge) {
          offers.push({
            domain: target.domain,
            type: 'deal',
            code: null,
            title: title.slice(0, 110),
            description: body.slice(0, 180) || title,
            badge: discountInfo.badge,
            discountValue: discountInfo.sortValue,
            conditions: {},
            url: isSafeHttpUrl(postUrl) ? postUrl : '',
            source: sourceKey,
            publishedAt
          });
        }
      }
      if (offers.length >= 8) break;
    }

    return {
      ...base,
      status: offers.length > 0 ? 'ok' : 'empty',
      durationMs: Date.now() - start,
      offers
    };
  } catch (err) {
    return {
      ...base,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      durationMs: Date.now() - start,
      reason: err?.message || 'fetch_failed',
      offers: []
    };
  }
}

export async function runCatalogProvider({ target }) {
  const start = Date.now();
  const base = { id: 'catalog', label: 'Official Programs' };

  const store = findStoreByDomain(target.domain);
  if (!store) {
    return { ...base, status: 'empty', durationMs: Date.now() - start, offers: [], dealLinks: [] };
  }

  const offers = (store.officialOffers || []).map((o) => ({
    ...o,
    domain: target.domain
  }));
  const dealLinks = isSafeHttpUrl(store.dealsUrl)
    ? [{ title: `${store.name} Official Deals`, url: store.dealsUrl }]
    : [];

  return {
    ...base,
    status: offers.length > 0 ? 'ok' : 'empty',
    durationMs: Date.now() - start,
    offers,
    dealLinks
  };
}

export async function runUserVaultProvider({ target, storage }) {
  const start = Date.now();
  const base = { id: 'userVault', label: 'Your Vault' };

  if (!storage || typeof storage.getUserCodes !== 'function') {
    return { ...base, status: 'empty', durationMs: 0, offers: [] };
  }

  const codes = await storage.getUserCodes(target.domain);
  const offers = codes.map((item) => {
    const discountInfo = parseDiscountInfo(`${item.title} ${item.description}`);
    return {
      domain: target.domain,
      type: 'code',
      code: item.code,
      title: item.title || `Custom code ${item.code}`,
      description: item.description || 'Added to your personal Clipwise vault',
      badge: discountInfo.badge || 'Saved Code',
      discountValue: discountInfo.sortValue,
      conditions: {},
      url: target.url,
      source: 'user_vault',
      publishedAt: item.createdAt ? new Date(item.createdAt).toISOString() : null
    };
  });

  return {
    ...base,
    status: offers.length > 0 ? 'ok' : 'empty',
    durationMs: Date.now() - start,
    offers
  };
}

export async function runCustomFeedProvider({ target, customFeedUrl, fetchImpl }) {
  const start = Date.now();
  const base = { id: 'customFeed', label: 'Custom Feed' };

  if (!customFeedUrl || !isSafeHttpUrl(customFeedUrl) || typeof fetchImpl !== 'function') {
    return { ...base, status: 'skipped', durationMs: 0, offers: [] };
  }

  try {
    const resp = await fetchWithTimeout(
      fetchImpl,
      customFeedUrl,
      { headers: { Accept: 'application/json' } },
      4500
    );
    if (!resp.ok) {
      return {
        ...base,
        status: 'unavailable',
        durationMs: Date.now() - start,
        reason: `http_${resp.status}`,
        offers: []
      };
    }

    const payload = await resp.json();
    const list = Array.isArray(payload) ? payload : Array.isArray(payload?.offers) ? payload.offers : [];
    const offers = [];

    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const itemDomain = String(item.domain || '').toLowerCase().replace(/^www\./, '');
      if (itemDomain && itemDomain !== '*' && itemDomain !== target.domain && !target.domain.endsWith(`.${itemDomain}`)) {
        continue;
      }

      const rawCode = item.code ? String(item.code).trim().toUpperCase() : null;
      const validCode = rawCode && isValidPromoCode(rawCode, { explicitCodeLabel: true, wasQuoted: true })
        ? rawCode
        : null;

      const discountInfo = parseDiscountInfo(`${item.badge || ''} ${item.title || ''} ${item.description || ''}`);
      offers.push({
        domain: target.domain,
        type: validCode ? 'code' : 'deal',
        code: validCode,
        title: String(item.title || (validCode ? `Promo code ${validCode}` : 'Feed Offer')).trim(),
        description: String(item.description || '').trim(),
        badge: String(item.badge || discountInfo.badge || (validCode ? 'Code' : 'Deal')).trim(),
        discountValue: discountInfo.sortValue,
        conditions: item.expiresAt ? { expiryText: String(item.expiresAt) } : {},
        url: isSafeHttpUrl(item.url) ? item.url : target.url,
        source: 'custom_feed',
        publishedAt: item.publishedAt || null
      });
    }

    return {
      ...base,
      status: offers.length > 0 ? 'ok' : 'empty',
      durationMs: Date.now() - start,
      offers
    };
  } catch (err) {
    return {
      ...base,
      status: err?.name === 'AbortError' ? 'timeout' : 'unavailable',
      durationMs: Date.now() - start,
      reason: err?.message || 'feed_error',
      offers: []
    };
  }
}

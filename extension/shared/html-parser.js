/**
 * Pure-JS HTML, JSON-LD, meta, banner, deal-link, and RSS XML parser.
 * Completely safe inside MV3 service workers (zero DOMParser, zero window/document).
 */

import { isSafeHttpUrl, extractRegistrableDomain } from './domain.js';

const MAX_HTML_LENGTH = 2 * 1024 * 1024;
const MAX_TEXT_LENGTH = 36 * 1024;

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  copy: '©',
  reg: '®',
  trade: '™',
  bull: '•',
  hellip: '…'
};

export function decodeHtmlEntities(input) {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower) ? NAMED_ENTITIES[lower] : match;
  });
}

export function stripHtmlTags(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return decodeHtmlEntities(
    raw
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function parseAttributes(attrString) {
  const attrs = {};
  if (!attrString) return attrs;
  const regex = /([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let m;
  while ((m = regex.exec(attrString)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

function collectJsonLdNodes(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdNodes(item, out);
    return;
  }
  if (Array.isArray(node['@graph'])) {
    collectJsonLdNodes(node['@graph'], out);
  }

  const rawType = node['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  const isOfferNode = types.some(
    (t) =>
      typeof t === 'string' &&
      /^(Offer|AggregateOffer|DiscountOffer|SaleEvent|Event|Promotion)$/i.test(t.trim())
  );

  if (isOfferNode) {
    out.push(node);
  }

  // Recurse into nested offers property if present
  if (node.offers) {
    collectJsonLdNodes(node.offers, out);
  }
}

export function extractJsonLdFromHtml(html) {
  const results = [];
  if (!html || typeof html !== 'string') return results;
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const attrs = parseAttributes(match[1]);
    const type = (attrs.type || '').toLowerCase();
    if (!type.includes('ld+json')) continue;
    const rawJson = match[2].trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      collectJsonLdNodes(parsed, results);
    } catch {
      // Ignore malformed JSON-LD blocks cleanly
    }
    if (results.length >= 25) break;
  }
  return results;
}

const PROMO_ATTR_REGEX = /(promo|banner|announcement|coupon|discount|offer|sale|deal|topbar|ribbon|marquee|notice|bank-offer)/i;
const DEAL_LINK_REGEX = /(sale|deals|offers|coupons|promo|clearance|discount|student|outlet|voucher|specials|promotions)/i;
const PROMO_ALT_REGEX = /(off|sale|deal|save|₹|rs\.?|inr|%|code|coupon|discount|bank|offer|cashback|emi|upi)/i;
const GENERIC_LINK_LABEL_REGEX = /^(?:go to image|image|shop now|explore|view|view all|banner|click here|learn more|know more)$/i;

function prettifyDealLinkTitle(rawText, resolvedUrl) {
  const cleaned = String(rawText || '').trim();
  if (cleaned && !GENERIC_LINK_LABEL_REGEX.test(cleaned)) {
    return cleaned.slice(0, 70);
  }
  try {
    const segments = new URL(resolvedUrl).pathname
      .split('/')
      .map((s) => s.trim())
      .filter((s) => s && !/^(sections|pages?|c|s|collections?|shop|category)$/i.test(s));
    const slug = segments[segments.length - 1] || '';
    const words = slug
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (words.length >= 3) {
      return words
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
        .slice(0, 70);
    }
  } catch {
    // Fall back below
  }
  return cleaned || 'Official Deals & Offers';
}

export function parseMerchantHtml(htmlInput, baseUrl = '') {
  if (!htmlInput || typeof htmlInput !== 'string') {
    return {
      title: '',
      metaDescriptions: [],
      jsonLdOffers: [],
      bannerTexts: [],
      dealLinks: [],
      textSnippet: ''
    };
  }

  const html = htmlInput.slice(0, MAX_HTML_LENGTH);

  // Title
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]) : '';

  // Meta descriptions
  const metaDescriptions = [];
  const seenMeta = new Set();
  const metaRegex = /<meta\b([^>]*?)>/gi;
  let metaMatch;
  while ((metaMatch = metaRegex.exec(html)) !== null) {
    const attrs = parseAttributes(metaMatch[1]);
    const key = (attrs.name || attrs.property || '').toLowerCase();
    if (key === 'description' || key === 'og:description' || key === 'twitter:description') {
      const content = (attrs.content || '').trim();
      if (content && !seenMeta.has(content)) {
        seenMeta.add(content);
        metaDescriptions.push(content);
      }
    }
  }

  // JSON-LD before stripping scripts
  const jsonLdOffers = extractJsonLdFromHtml(html);

  // Strip scripts, styles, comments, SVGs
  const cleanedHtml = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ');

  // Extract banner/header blocks
  const bannerTexts = [];
  const seenBanners = new Set();
  const pushBanner = (rawInner) => {
    const text = stripHtmlTags(rawInner);
    if (text && text.length >= 6 && text.length <= 280 && !seenBanners.has(text)) {
      seenBanners.add(text);
      bannerTexts.push(text);
    }
  };

  const headerRegex = /<header\b[^>]*>([\s\S]{1,12000}?)<\/header>/gi;
  let hMatch;
  while ((hMatch = headerRegex.exec(cleanedHtml)) !== null) {
    pushBanner(hMatch[1]);
    if (bannerTexts.length >= 10) break;
  }

  const promoBlockRegex = /<(div|section|aside|p|span|a)\b([^>]*)>([\s\S]{1,2500}?)<\/\1>/gi;
  let bMatch;
  while ((bMatch = promoBlockRegex.exec(cleanedHtml)) !== null) {
    if (!PROMO_ATTR_REGEX.test(bMatch[2])) continue;
    pushBanner(bMatch[3]);
    if (bannerTexts.length >= 25) break;
  }

  // Extract promo-bearing img alt text (common on Indian retail image carousels)
  const imgAltRegex = /<img\b([^>]*?)>/gi;
  let imgMatch;
  let altCount = 0;
  while ((imgMatch = imgAltRegex.exec(cleanedHtml)) !== null) {
    const attrs = parseAttributes(imgMatch[1]);
    const alt = (attrs.alt || '').trim();
    if (alt.length >= 8 && alt.length <= 180 && PROMO_ALT_REGEX.test(alt) && !seenBanners.has(alt)) {
      seenBanners.add(alt);
      bannerTexts.push(alt);
      altCount += 1;
      if (altCount >= 12) break;
    }
  }

  // Extract same-site deal/sale/coupon links
  const dealLinks = [];
  const seenUrls = new Set();
  let baseDomain = '';
  if (isSafeHttpUrl(baseUrl)) {
    try {
      baseDomain = extractRegistrableDomain(new URL(baseUrl).hostname);
    } catch {
      baseDomain = '';
    }
  }

  const anchorRegex = /<a\b([^>]*)>([\s\S]{0,300}?)<\/a>/gi;
  let aMatch;
  while ((aMatch = anchorRegex.exec(cleanedHtml)) !== null) {
    const attrs = parseAttributes(aMatch[1]);
    const href = (attrs.href || '').trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;

    let resolvedUrl = '';
    try {
      resolvedUrl = baseUrl ? new URL(href, baseUrl).href : href;
    } catch {
      continue;
    }
    if (!isSafeHttpUrl(resolvedUrl)) continue;

    if (baseDomain) {
      const linkDomain = extractRegistrableDomain(new URL(resolvedUrl).hostname);
      if (linkDomain !== baseDomain) continue;
    }

    const linkText = stripHtmlTags(aMatch[2]) || attrs['aria-label'] || attrs.title || '';
    const pathAndText = `${new URL(resolvedUrl).pathname} ${linkText}`;
    if (!DEAL_LINK_REGEX.test(pathAndText)) continue;

    // Normalize away trailing hash
    const cleanUrl = resolvedUrl.split('#')[0];
    if (seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);

    dealLinks.push({
      title: prettifyDealLinkTitle(linkText, cleanUrl),
      url: cleanUrl
    });
    if (dealLinks.length >= 8) break;
  }

  const textSnippet = stripHtmlTags(cleanedHtml).slice(0, MAX_TEXT_LENGTH);

  return {
    title,
    metaDescriptions,
    jsonLdOffers,
    bannerTexts,
    dealLinks,
    textSnippet
  };
}

function extractXmlTag(block, tagName) {
  const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  if (!match) return '';
  let inner = match[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/i.exec(inner);
  if (cdata) {
    inner = cdata[1];
  }
  return stripHtmlTags(inner);
}

function extractXmlRawUrl(block, tagName) {
  const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  if (!match) return '';
  let inner = match[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/i.exec(inner);
  if (cdata) {
    inner = cdata[1].trim();
  }
  return decodeHtmlEntities(inner);
}

export function parseRssFeed(xmlInput) {
  if (!xmlInput || typeof xmlInput !== 'string') return [];
  const items = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(xmlInput)) !== null) {
    const block = match[1];
    const title = extractXmlTag(block, 'title');
    const link = extractXmlRawUrl(block, 'link');
    const description = extractXmlTag(block, 'description');
    const pubDate = extractXmlRawUrl(block, 'pubDate') || extractXmlRawUrl(block, 'dc:date');

    if (!title && !description) continue;
    items.push({
      title,
      link: isSafeHttpUrl(link) ? link : '',
      description,
      pubDate
    });
    if (items.length >= 25) break;
  }
  return items;
}

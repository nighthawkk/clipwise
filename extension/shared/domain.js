/**
 * Domain, URL, and brand normalization utilities (MV3 service-worker safe, zero DOM).
 */

import { findStoreByDomain, findStoreByQuery } from './store-catalog.js';

export const MULTI_PART_TLDS = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.br',
  'co.in',
  'net.in',
  'org.in',
  'gen.in',
  'firm.in',
  'ind.in',
  'ac.in',
  'edu.in',
  'gov.in',
  'res.in',
  'com.mx',
  'co.nz',
  'com.sg',
  'com.hk',
  'co.za',
  'com.tr',
  'co.kr',
  'com.cn',
  'com.tw',
  'co.id',
  'com.ar',
  'com.my',
  'com.ph',
  'com.vn'
]);

const NON_WEB_PREFIXES = [
  'chrome:',
  'chrome-extension:',
  'edge:',
  'about:',
  'view-source:',
  'devtools:',
  'file:',
  'javascript:',
  'data:',
  'blob:',
  'moz-extension:'
];

const KNOWN_SUBDOMAIN_HOSTS = new Set([
  'shop.lululemon.com',
  'oldnavy.gap.com',
  'bananarepublic.gap.com',
  'athleta.gap.com'
]);

export function isIndianDomain(domain, storeEntry = null) {
  if (storeEntry && storeEntry.region === 'IN') return true;
  if (!domain || typeof domain !== 'string') return false;
  const clean = domain.toLowerCase().trim();
  if (clean.endsWith('.in')) return true;
  const store = storeEntry || findStoreByDomain(clean);
  return Boolean(store && store.region === 'IN');
}

export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isIpAddress(hostname) {
  if (!hostname) return false;
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':');
}

export function extractRegistrableDomain(hostname) {
  if (!hostname || typeof hostname !== 'string') return '';
  const cleanHost = hostname.toLowerCase().replace(/^\.+|\.+$/g, '').replace(/^www\./, '');
  if (!cleanHost) return '';
  if (cleanHost === 'localhost' || isIpAddress(cleanHost)) {
    return cleanHost;
  }
  if (KNOWN_SUBDOMAIN_HOSTS.has(cleanHost)) {
    return cleanHost;
  }

  const parts = cleanHost.split('.').filter(Boolean);
  if (parts.length <= 2) return cleanHost;

  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }

  return lastTwo;
}

export function extractBrandSlug(domain) {
  if (!domain) return '';
  const clean = domain.toLowerCase().replace(/^www\./, '');
  if (clean === 'localhost' || isIpAddress(clean)) return clean;

  const parts = clean.split('.').filter(Boolean);
  if (parts.length === 0) return '';

  // Handle known multi-label brands like oldnavy.gap.com -> oldnavy
  if (KNOWN_SUBDOMAIN_HOSTS.has(clean)) {
    return parts[0];
  }

  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts[parts.length - 3];
  }
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return parts[0];
}

export function formatBrandName(slugOrDomain) {
  if (!slugOrDomain) return '';
  const store = findStoreByDomain(slugOrDomain);
  if (store) return store.name;
  const slug = extractBrandSlug(slugOrDomain) || slugOrDomain;
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Normalizes any URL, domain, localhost URL, or bare brand name into a structured target.
 *
 * @param {string} rawInput
 * @param {(query: string) => object|null} [catalogLookup]
 */
export function normalizeSiteInput(rawInput, catalogLookup = findStoreByQuery) {
  const emptyResult = (reason) => ({
    valid: false,
    isWebPage: false,
    domain: '',
    host: '',
    origin: '',
    brandSlug: '',
    brandName: '',
    region: 'GLOBAL',
    url: '',
    reason
  });

  if (!rawInput || typeof rawInput !== 'string') {
    return emptyResult('empty_input');
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return emptyResult('empty_input');
  }

  const lower = trimmed.toLowerCase();
  for (const prefix of NON_WEB_PREFIXES) {
    if (lower.startsWith(prefix)) {
      return emptyResult('non_web_page');
    }
  }

  // If input has spaces or no dot/protocol/port, check brand alias or treat as bare brand name
  const hasWhitespace = /\s/.test(trimmed);
  const looksLikeUrlOrHost =
    /^https?:\/\//i.test(trimmed) ||
    /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
    /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed) ||
    (!hasWhitespace && /^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(trimmed));

  if (!looksLikeUrlOrHost) {
    const matchedStore = typeof catalogLookup === 'function' ? catalogLookup(trimmed) : null;
    if (matchedStore) {
      const domain = matchedStore.domain;
      return {
        valid: true,
        isWebPage: true,
        domain,
        host: domain,
        origin: `https://${domain}`,
        brandSlug: extractBrandSlug(domain),
        brandName: matchedStore.name,
        region: isIndianDomain(domain, matchedStore) ? 'IN' : 'GLOBAL',
        url: `https://${domain}`,
        reason: 'catalog_match'
      };
    }

    // Fall back to constructing `<slug>.com` when user typed a clean single/multi-word brand name
    const slug = lower.replace(/[^a-z0-9]+/g, '');
    if (slug.length >= 2 && slug.length <= 40) {
      const guessedDomain = `${slug}.com`;
      return {
        valid: true,
        isWebPage: true,
        domain: guessedDomain,
        host: guessedDomain,
        origin: `https://${guessedDomain}`,
        brandSlug: slug,
        brandName: formatBrandName(trimmed.replace(/\s+/g, '-')),
        region: 'GLOBAL',
        url: `https://${guessedDomain}`,
        reason: 'brand_guessed_com'
      };
    }

    return emptyResult('invalid_site_input');
  }

  let candidateUrl = trimmed;
  if (!/^https?:\/\//i.test(candidateUrl)) {
    const isLocal =
      /^localhost(:\d+)?(\/|$)/i.test(candidateUrl) ||
      /^127\.0\.0\.1(:\d+)?(\/|$)/.test(candidateUrl);
    candidateUrl = `${isLocal ? 'http' : 'https'}://${candidateUrl}`;
  }

  let parsed;
  try {
    parsed = new URL(candidateUrl);
  } catch {
    return emptyResult('malformed_url');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return emptyResult('non_web_page');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return emptyResult('missing_host');
  }

  const isLocalHost = hostname === 'localhost' || isIpAddress(hostname);
  if (!isLocalHost && !hostname.includes('.')) {
    return emptyResult('invalid_hostname');
  }

  const host = parsed.port ? `${hostname}:${parsed.port}` : hostname;
  const domain = extractRegistrableDomain(hostname);
  const matchedStore = findStoreByDomain(domain);
  const brandSlug = extractBrandSlug(domain);
  const brandName = matchedStore ? matchedStore.name : formatBrandName(brandSlug);

  return {
    valid: true,
    isWebPage: true,
    domain,
    host,
    origin: `${parsed.protocol}//${host}`,
    brandSlug,
    brandName,
    region: isIndianDomain(domain, matchedStore) ? 'IN' : 'GLOBAL',
    url: parsed.href,
    reason: 'ok'
  };
}

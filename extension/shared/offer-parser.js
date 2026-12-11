/**
 * High-precision coupon code extraction, discount/condition parsing,
 * deduplication, and confidence ranking. Pure JS (zero DOM).
 */

import { isSafeHttpUrl } from './domain.js';

export const CODE_STOPWORDS = new Set([
  'FREE', 'SALE', 'DEAL', 'DEALS', 'OFF', 'OFFER', 'OFFERS', 'CODE', 'CODES',
  'PROMO', 'COUPON', 'COUPONS', 'DISCOUNT', 'DISCOUNTS', 'VOUCHER', 'VOUCHERS',
  'NOW', 'HERE', 'TODAY', 'TONIGHT', 'SOON', 'ONLY', 'MORE', 'LESS', 'BEST',
  'NEW', 'NEXT', 'ALL', 'ANY', 'FOR', 'AND', 'THE', 'WITH', 'FROM', 'THIS',
  'THAT', 'YOUR', 'OUR', 'YOU', 'ARE', 'WAS', 'NOT', 'BUT', 'CAN', 'WILL',
  'USE', 'APPLY', 'ENTER', 'CLICK', 'SHOP', 'SAVE', 'SAVING', 'SAVINGS',
  'BUY', 'GET', 'GIFT', 'CARD', 'CARDS', 'CART', 'BAG', 'ORDER', 'ORDERS',
  'CHECKOUT', 'SHIPPING', 'DELIVERY', 'ONLINE', 'STORE', 'SITE', 'SITEWIDE',
  'VALID', 'EXPIRES', 'EXPIRE', 'EXPIRED', 'LIMITED', 'TIME', 'TERMS',
  'DETAILS', 'VIEW', 'READ', 'LEARN', 'SIGN', 'LOGIN', 'JOIN', 'EMAIL',
  'APP', 'MOBILE', 'WEB', 'PAGE', 'HOME', 'HELP', 'INFO', 'ABOUT', 'NULL',
  'UNDEFINED', 'TRUE', 'FALSE', 'NONE', 'AUTO', 'NONE', 'SELECT', 'INPUT',
  'BUTTON', 'FORM', 'CLASS', 'STYLE', 'SCRIPT', 'HTML', 'BODY', 'HEAD',
  'DIV', 'SPAN', 'HREF', 'HTTP', 'HTTPS', 'WWW', 'COM', 'ORG', 'NET',
  'JSON', 'XML', 'UTF', 'RGB', 'RGBA', 'HEX', 'FONT', 'BOLD', 'ITALIC',
  'LEFT', 'RIGHT', 'CENTER', 'WIDTH', 'HEIGHT', 'BORDER', 'MARGIN',
  'PADDING', 'COLOR', 'BLACK', 'WHITE', 'GREEN', 'BLUE', 'RED', 'GRAY',
  'GREY', 'BLOCK', 'FLEX', 'GRID', 'INLINE', 'HIDDEN', 'VISIBLE', 'ACTIVE',
  'HOVER', 'FOCUS', 'ERROR', 'SUCCESS', 'STATUS', 'LOADING', 'DEFAULT',
  'VALUE', 'PRICE', 'TOTAL', 'SUBTOTAL', 'TAX', 'ITEM', 'ITEMS', 'PRODUCT',
  'PRODUCTS', 'CATEGORY', 'BRAND', 'SEARCH', 'FILTER', 'SORT', 'CLEAR',
  'CLOSE', 'OPEN', 'BACK', 'SUBMIT', 'CANCEL', 'CONFIRM', 'BELOW', 'ABOVE',
  'INSIDE', 'AUTOMATICALLY', 'APPLIED', 'AUTOMATIC', 'REQUIRED', 'OPTIONAL',
  'AVAILABLE', 'UNAVAILABLE', 'EXCLUDED', 'EXCLUSIONS', 'SELECT', 'SELECTED',
  'ELIGIBLE', 'MINIMUM', 'MAXIMUM', 'PERCENT', 'DOLLAR', 'DOLLARS', 'ONLY',
  'RS', 'INR', 'MRP', 'EMI', 'UPI', 'COD', 'GST', 'GSTIN', 'PAN', 'KYC',
  'OTP', 'PIN', 'PINCODE', 'BANK', 'FLAT', 'UPTO', 'MOV', 'PLUS', 'INSIDER',
  'SUPERCOIN', 'SUPERCOINS', 'CASHBACK', 'INSTANT', 'PAYTM', 'PHONEPE', 'GPAY',
  'RUPAY', 'NEUCOINS', 'HDFC', 'ICICI', 'SBI', 'AXIS', 'KOTAK'
]);

const CSS_UNIT_REGEX = /^\d+(PX|REM|EM|VH|VW|PT|MS|DEG|FR)$/i;
const HEX_COLOR_6_REGEX = /^[0-9A-F]{6}$/;
const YEAR_OR_PURE_DIGITS = /^\d+$/;

const SOURCE_LABELS = {
  user_vault: 'Your Vault',
  on_page: 'On This Page',
  merchant_direct: 'Official Site',
  custom_feed: 'Custom Feed',
  official_program: 'Official Program',
  slickdeals: 'Slickdeals',
  desidime: 'DesiDime',
  reddit: 'Reddit Deals',
  reddit_india: 'Reddit India'
};

const SOURCE_TRUST_WEIGHT = {
  user_vault: 86,
  on_page: 84,
  merchant_direct: 82,
  custom_feed: 76,
  official_program: 72,
  slickdeals: 68,
  desidime: 68,
  reddit_india: 66,
  reddit: 64
};

export function getSourceLabel(source) {
  return SOURCE_LABELS[source] || source || 'Live Scan';
}

export function isValidPromoCode(rawCode, meta = {}) {
  if (!rawCode || typeof rawCode !== 'string') return false;
  const trimmed = rawCode.trim();
  if (trimmed.length < 3 || trimmed.length > 22) return false;
  if (!/^[A-Z0-9][A-Z0-9_-]{2,21}$/i.test(trimmed)) return false;

  const upper = trimmed.toUpperCase();
  if (CODE_STOPWORDS.has(upper)) return false;
  if (CSS_UNIT_REGEX.test(upper)) return false;

  const {
    wasQuoted = false,
    hadOriginalUpper = trimmed === upper && /[A-Z]/.test(trimmed),
    explicitCodeLabel = false,
    precededByHash = false
  } = meta;

  if (precededByHash && HEX_COLOR_6_REGEX.test(upper)) return false;

  // Reject bare 6-char hex codes like FFFFFF / 000000 / A1B2C3 unless quoted or explicitly labeled
  if (HEX_COLOR_6_REGEX.test(upper) && !wasQuoted && !explicitCodeLabel) {
    // Allow codes like SAVE20 (contains non-hex letters like S, V) - hex only has A-F & 0-9
    return false;
  }

  // Reject standalone 4-digit years or short numbers unless explicitly labeled as a 5-12 digit coupon code
  if (YEAR_OR_PURE_DIGITS.test(upper)) {
    if (!explicitCodeLabel || upper.length < 5 || upper.length > 12) {
      return false;
    }
    // Reject obvious dates like 20250101 or 20261231 if 8 digits starting with 202x
    if (/^20[2-3]\d(0[1-9]|1[0-2])([0-2]\d|3[01])$/.test(upper)) return false;
    return true;
  }

  // Require at least one letter for standard codes
  if (!/[A-Z]/.test(upper)) return false;

  // Require strong typographic signal: contains a digit, ALL-CAPS in source text, or explicitly quoted
  const hasDigit = /\d/.test(upper);
  if (!hasDigit && !hadOriginalUpper && !wasQuoted) {
    return false;
  }

  // Reject single short generic 3-letter words unless they include a digit or were quoted
  if (upper.length <= 3 && !hasDigit && !wasQuoted) {
    return false;
  }

  return true;
}

function normalizeCurrencySymbol(raw) {
  if (!raw) return '$';
  if (/^(?:₹|rs\.?|inr)$/i.test(raw.trim())) return '₹';
  return raw.trim();
}

function formatDiscountAmount(amount, currency) {
  if (currency === '₹') {
    if (Number.isInteger(amount)) {
      return amount.toLocaleString('en-IN');
    }
    return amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

export function parseDiscountInfo(text) {
  const empty = {
    badge: '',
    type: 'promo',
    percent: null,
    amount: null,
    currency: null,
    isUpTo: false,
    sortValue: 0
  };
  if (!text || typeof text !== 'string') return empty;

  const pctMatch = /(up\s*to\s+)?(\d{1,2})\s*%\s*(?:off|discount|instant\s+discount|cashback|cash\s*back|savings)?/i.exec(text);
  let pctResult = null;
  if (pctMatch) {
    const pct = Number.parseInt(pctMatch[2], 10);
    if (pct > 0 && pct <= 95) {
      const isUpTo = Boolean(pctMatch[1]);
      pctResult = {
        index: pctMatch.index,
        info: {
          badge: isUpTo ? `Up to ${pct}%` : `${pct}% Off`,
          type: 'percent',
          percent: pct,
          amount: null,
          currency: null,
          isUpTo,
          sortValue: isUpTo ? pct * 0.85 : pct
        }
      };
    }
  }

  const suffixCurrMatch = /(up\s*to\s+|flat\s+)?(₹|Rs\.?|INR|[$€£])\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(off|discount|instant\s+discount|credit|cash\s*back|cashback|savings)\b/i.exec(text);
  const prefixCurrMatch = !suffixCurrMatch
    ? /(?:save|get|flat|extra|take|enjoy)\s+(up\s*to\s+)?(₹|Rs\.?|INR|[$€£])\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*\+)/i.exec(text)
    : null;
  const currMatch = suffixCurrMatch || prefixCurrMatch;

  let currResult = null;
  if (currMatch) {
    const mod = currMatch[1] || '';
    const isUpTo = /up\s*to/i.test(mod) || (currMatch.index > 0 && /\bup\s*to\s*$/i.test(text.slice(Math.max(0, currMatch.index - 8), currMatch.index)));
    const currency = normalizeCurrencySymbol(currMatch[2]);
    const amount = Number.parseFloat(currMatch[3].replace(/,/g, ''));
    const maxAllowed = currency === '₹' ? 200000 : 5000;
    const beforeSlice = text.slice(Math.max(0, currMatch.index - 26), currMatch.index);
    const looksMinSpend = /\b(?:orders?\s+(?:over|of|above)|spend|minimum|min\.?(?:\s+order)?|mov)\s*$/i.test(beforeSlice);
    if (!looksMinSpend && amount > 0 && amount <= maxAllowed) {
      const formatted = formatDiscountAmount(amount, currency);
      const sortValue = currency === '₹'
        ? Math.min(60, Math.max(8, Math.round(amount / 40)))
        : Math.min(80, amount);
      currResult = {
        index: currMatch.index,
        info: {
          badge: isUpTo ? `Up to ${currency}${formatted}` : `${currency}${formatted} Off`,
          type: 'amount',
          percent: null,
          amount,
          currency,
          isUpTo,
          sortValue
        }
      };
    }
  }

  if (pctResult && currResult) {
    return currResult.index < pctResult.index ? currResult.info : pctResult.info;
  }
  if (pctResult) return pctResult.info;
  if (currResult) return currResult.info;

  if (/\b(?:bogo|buy\s+(?:one|1)\s*,?\s*get\s+(?:one|1))\b/i.test(text)) {
    return {
      badge: 'BOGO',
      type: 'bogo',
      percent: 50,
      amount: null,
      currency: null,
      isUpTo: false,
      sortValue: 35
    };
  }

  if (/\bfree\s+(?:standard\s+|express\s+|2-day\s+|home\s+)?(?:shipping|delivery)\b/i.test(text)) {
    return {
      badge: 'Free Ship',
      type: 'shipping',
      percent: null,
      amount: null,
      currency: null,
      isUpTo: false,
      sortValue: 18
    };
  }

  if (/\bfree\s+(?:gift|sample|trial|item|bonus|mini)\b/i.test(text)) {
    return {
      badge: 'Free Gift',
      type: 'gift',
      percent: null,
      amount: null,
      currency: null,
      isUpTo: false,
      sortValue: 16
    };
  }

  return empty;
}

function normalizeMinSpendToken(raw) {
  return String(raw || '')
    .replace(/\s+/g, '')
    .replace(/^(?:rs\.?|inr)/i, '₹');
}

function extractBankOfferLabel(text) {
  const bankPatterns = [
    [/\bAmazon\s+Pay\s+ICICI\b/i, 'Amazon Pay ICICI'],
    [/\bFlipkart\s+Axis\b/i, 'Flipkart Axis'],
    [/\bHDFC(?:\s+Bank)?\b/i, 'HDFC Bank'],
    [/\bICICI(?:\s+Bank)?\b/i, 'ICICI Bank'],
    [/\bSBI(?:\s+Card|\s+Bank)?\b/i, 'SBI Card'],
    [/\bAxis(?:\s+Bank)?\b/i, 'Axis Bank'],
    [/\bKotak(?:\s+Bank)?\b/i, 'Kotak Bank'],
    [/\bNo\s+Cost\s+EMI\b/i, 'No Cost EMI'],
    [/\bRuPay\b/i, 'RuPay'],
    [/\bAmex\b/i, 'Amex'],
    [/\bAmazon\s+Pay\b/i, 'Amazon Pay'],
    [/\bPhonePe\b/i, 'PhonePe'],
    [/\bPaytm\b/i, 'Paytm'],
    [/\bCRED\b/, 'CRED'],
    [/\bUPI\b/, 'UPI']
  ];
  for (const [regex, label] of bankPatterns) {
    if (regex.test(text)) return label;
  }
  return '';
}

export function parseConditions(text) {
  const conditions = {};
  if (!text || typeof text !== 'string') return conditions;

  const numGroup = '(?:\\d{1,3}(?:,\\d{2,3})*(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';
  const curGroup = '(?:₹|Rs\\.?|INR|[$€£])';

  const minRegex = new RegExp(
    `(?:orders?\\s+(?:over|of|above)\\s+|orders?\\s+|spend\\s+|mov\\s+|min\\.?\\s*order(?:\\s+value)?\\s*(?:of\\s+)?|minimum\\s+(?:spend|purchase|order|value)?\\s*(?:of\\s+)?)(${curGroup}\\s*${numGroup}\\+?)|\\bon\\s+(${curGroup}\\s*${numGroup}\\+?)`,
    'i'
  );
  const minMatch = minRegex.exec(text);
  if (minMatch) {
    conditions.minSpend = normalizeMinSpendToken(minMatch[1] || minMatch[2]);
  }

  const expMatch = /(?:expires?|valid\s+(?:through|thru|until|till)|ends?)\s*:?\s*([A-Za-z]{3,9}\s+\d{1,2}(?:,?\s*\d{2,4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|tonight|today|soon)/i.exec(text);
  if (expMatch) {
    conditions.expiryText = expMatch[1].trim();
  }

  const bankOffer = extractBankOfferLabel(text);
  if (bankOffer) {
    conditions.bankOffer = bankOffer;
  }

  if (/\b(?:first\s+order|new\s+customers?|new\s+users?|welcome\s+offer|first-time)\b/i.test(text)) {
    conditions.firstOrderOnly = true;
  }
  if (/\b(?:app\s+only|in[- ]app\s+only|mobile\s+app\s+exclusive)\b/i.test(text)) {
    conditions.appOnly = true;
  }
  if (/\b(?:students?|edu\s+email|\.edu|unidays|student\s+beans|sheerid)\b/i.test(text)) {
    conditions.studentOnly = true;
  }

  return conditions;
}

function extractContextSentence(text, index, length) {
  const start = Math.max(0, index - 140);
  const end = Math.min(text.length, index + length + 140);
  let slice = text.slice(start, end).replace(/\s+/g, ' ').trim();

  // Try to trim cleanly to sentence boundaries if available
  const before = text.slice(start, index);
  const lastBreak = Math.max(before.lastIndexOf('. '), before.lastIndexOf('! '), before.lastIndexOf(' | '), before.lastIndexOf('\n'));
  if (lastBreak !== -1 && lastBreak > before.length - 100) {
    const afterOffset = start + lastBreak + 2;
    slice = text.slice(afterOffset, end).replace(/\s+/g, ' ').trim();
  }

  if (slice.length > 160) {
    slice = `${slice.slice(0, 157).trim()}…`;
  }
  return slice;
}

function buildReadableCodeTitle(code, sentence, discountInfo) {
  if (discountInfo.badge && discountInfo.type === 'percent') {
    return `${discountInfo.badge} with code ${code}`;
  }
  if (discountInfo.badge && discountInfo.type === 'amount') {
    return `${discountInfo.badge} with code ${code}`;
  }
  if (discountInfo.type === 'shipping') {
    return `Free shipping with code ${code}`;
  }
  if (discountInfo.type === 'bogo') {
    return `Buy 1 Get 1 offer with code ${code}`;
  }
  if (sentence && sentence.length >= 12) {
    return sentence;
  }
  return `Promo code ${code}`;
}

export function extractOffersFromText(textInput, context = {}) {
  if (!textInput || typeof textInput !== 'string') return [];
  const text = textInput.replace(/\s+/g, ' ').trim();
  if (!text) return [];

  const {
    domain = '',
    source = 'on_page',
    url = '',
    includeDeals = true,
    publishedAt = null,
    titleHint = ''
  } = context;

  const offers = [];
  const foundCodes = new Set();

  const patterns = [
    {
      regex: /(?:promo|coupon|discount|voucher|offer|referral|extra|bonus)\s*code\s*(?:is|:|=|-)?\s*(#?)(["'“”`]?)([A-Z0-9][A-Z0-9_-]{2,21})\2/gi,
      explicitCodeLabel: true
    },
    {
      regex: /(?:use|enter|apply|try|redeem|with|type|add|avail)\s+(?:the\s+)?(?:promo|coupon|discount|voucher)(?:\s*code)?\s*(?:is|:|=|-)?\s*(#?)(["'“”`]?)([A-Z0-9][A-Z0-9_-]{2,21})\2/gi,
      explicitCodeLabel: true
    },
    {
      regex: /(?:use|enter|apply|try|redeem|with|type|add)\s+(?:the\s+)?code\s*(?:is|:|=|-)?\s*(#?)(["'“”`]?)([A-Z0-9][A-Z0-9_-]{2,21})\2/gi,
      explicitCodeLabel: true
    },
    {
      regex: /\b(?:code|coupon|voucher)\s*[:=-]\s*(#?)(["'“”`]?)([A-Z0-9][A-Z0-9_-]{2,21})\2/gi,
      explicitCodeLabel: true
    },
    {
      regex: /\bcode\s+(#?)(["“'`])([A-Z0-9][A-Z0-9_-]{2,21})\2/gi,
      explicitCodeLabel: false
    },
    {
      regex: /\bcode\s+(#?)()([A-Z0-9][A-Z0-9_-]{3,21})\b/g,
      explicitCodeLabel: false
    }
  ];

  for (const { regex, explicitCodeLabel } of patterns) {
    let match;
    while ((match = regex.exec(text)) !== null) {
      const precededByHash = match[1] === '#';
      const quote = match[2] || '';
      const rawCandidate = match[3] || '';
      const wasQuoted = quote.length > 0;
      const hadOriginalUpper = rawCandidate === rawCandidate.toUpperCase() && /[A-Z]/.test(rawCandidate);

      if (
        !isValidPromoCode(rawCandidate, {
          wasQuoted,
          hadOriginalUpper,
          explicitCodeLabel,
          precededByHash
        })
      ) {
        continue;
      }

      const code = rawCandidate.toUpperCase();
      if (foundCodes.has(code)) continue;
      foundCodes.add(code);

      const sentence = extractContextSentence(text, match.index, match[0].length);
      const rawAfter = text.slice(match.index + match[0].length, Math.min(text.length, match.index + match[0].length + 38));
      const clauseEnd = rawAfter.search(/\s+\bor\s+(?:use|apply|enter|try|code|coupon)\b/i);
      const localAfter = `${match[0]}${clauseEnd >= 0 ? rawAfter.slice(0, clauseEnd) : rawAfter}`;
      const localAfterInfo = parseDiscountInfo(localAfter);
      const discountInfo = localAfterInfo.badge
        ? localAfterInfo
        : parseDiscountInfo(`${titleHint} ${sentence}`);
      const conditions = parseConditions(localAfter.length >= 24 && localAfterInfo.badge ? localAfter : sentence);
      const title = buildReadableCodeTitle(code, titleHint || sentence, discountInfo);

      offers.push({
        domain,
        type: 'code',
        code,
        title,
        description: sentence,
        badge: discountInfo.badge || 'Code',
        discountValue: discountInfo.sortValue,
        conditions,
        url: isSafeHttpUrl(url) ? url : '',
        source,
        publishedAt
      });
    }
  }

  // Optionally detect non-code promo deals/sales if sentence clearly contains discount value
  if (includeDeals) {
    const sentences = text.split(/(?<=[.!?|])\s+|\s+\|\s+/).filter((s) => s.length >= 16 && s.length <= 240);
    const seenDealTitles = new Set();

    for (const sentence of sentences.slice(0, 12)) {
      const hasDealKeyword = /\b(?:off|save|sale|discount|cashback|cash\s*back|instant|flat|upto|free\s+(?:shipping|delivery|gift)|bogo|clearance|deal|promo)\b/i.test(sentence);
      if (!hasDealKeyword) continue;

      const discountInfo = parseDiscountInfo(sentence);
      if (!discountInfo.badge) continue;

      // Avoid duplicating a sentence whose code we already extracted
      const upperSentence = sentence.toUpperCase();
      let containsExtractedCode = false;
      for (const code of foundCodes) {
        if (upperSentence.includes(code)) {
          containsExtractedCode = true;
          break;
        }
      }
      if (containsExtractedCode) continue;

      const cleanTitle = sentence.length > 96 ? `${sentence.slice(0, 93).trim()}…` : sentence;
      const key = cleanTitle.toLowerCase();
      if (seenDealTitles.has(key)) continue;
      seenDealTitles.add(key);

      offers.push({
        domain,
        type: 'deal',
        code: null,
        title: cleanTitle,
        description: sentence,
        badge: discountInfo.badge,
        discountValue: discountInfo.sortValue,
        conditions: parseConditions(sentence),
        url: isSafeHttpUrl(url) ? url : '',
        source,
        publishedAt
      });

      if (offers.filter((o) => o.type === 'deal').length >= 4) break;
    }
  }

  return offers;
}

export function extractOffersFromJsonLd(jsonLdNodes, context = {}) {
  if (!Array.isArray(jsonLdNodes) || jsonLdNodes.length === 0) return [];
  const { domain = '', source = 'on_page', url = '' } = context;
  const results = [];

  for (const node of jsonLdNodes) {
    if (!node || typeof node !== 'object') continue;
    const rawName = typeof node.name === 'string' ? node.name.trim() : '';
    const rawDesc = typeof node.description === 'string' ? node.description.trim() : '';
    const combined = `${rawName} ${rawDesc}`.trim();
    if (!combined) continue;

    // Extract any embedded promo codes first
    const extracted = extractOffersFromText(combined, {
      domain,
      source,
      url: isSafeHttpUrl(node.url) ? node.url : url,
      includeDeals: false,
      titleHint: rawName
    });
    results.push(...extracted);

    // Also include explicit discount/sale events as structured deals
    const discountInfo = parseDiscountInfo(combined);
    const hasSaleSignal =
      Boolean(discountInfo.badge) ||
      /SaleEvent|DiscountOffer|Promotion/i.test(String(node['@type'] || '')) ||
      /\b(?:sale|discount|promo|off|deal|savings)\b/i.test(combined);

    if (hasSaleSignal && extracted.length === 0) {
      results.push({
        domain,
        type: 'deal',
        code: null,
        title: rawName || (rawDesc.length > 90 ? `${rawDesc.slice(0, 87)}…` : rawDesc),
        description: rawDesc || rawName,
        badge: discountInfo.badge || 'Offer',
        discountValue: discountInfo.sortValue,
        conditions: {
          ...parseConditions(combined),
          ...(node.validThrough ? { expiryText: String(node.validThrough).slice(0, 10) } : {})
        },
        url: isSafeHttpUrl(node.url) ? node.url : isSafeHttpUrl(url) ? url : '',
        source,
        publishedAt: node.validFrom || null
      });
    }
  }

  return results;
}

function buildOfferId(offer) {
  const dom = (offer.domain || 'site').toLowerCase();
  if (offer.type === 'code' && offer.code) {
    return `code:${dom}:${offer.code.toUpperCase()}`;
  }
  if (offer.id && offer.id.startsWith('catalog:')) {
    return offer.id;
  }
  const slug = String(offer.title || offer.description || 'deal')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `deal:${dom}:${slug || 'offer'}`;
}

function computeConfidence(offer, voteRecord) {
  const primaryTrust = SOURCE_TRUST_WEIGHT[offer.primarySource] || 60;
  const corroborationBonus = Math.min(14, Math.max(0, (offer.sources.length - 1) * 7));
  const discountBonus = offer.discountValue > 0 ? 5 : 0;
  const codeBonus = offer.type === 'code' ? 4 : 0;

  let recencyBonus = 0;
  if (offer.publishedAt) {
    const ts = Date.parse(offer.publishedAt);
    if (Number.isFinite(ts)) {
      const ageDays = Math.max(0, (Date.now() - ts) / (1000 * 60 * 60 * 24));
      if (ageDays <= 3) recencyBonus = 6;
      else if (ageDays <= 14) recencyBonus = 3;
    }
  }

  const worked = voteRecord?.worked || 0;
  const failed = voteRecord?.failed || 0;
  const voteDelta = Math.min(12, worked * 4) - Math.min(36, failed * 12);

  const rawScore = primaryTrust + corroborationBonus + discountBonus + codeBonus + recencyBonus + voteDelta;
  return Math.max(10, Math.min(99, Math.round(rawScore)));
}

export function mergeAndRankOffers(rawOffers = [], voteMap = {}, savedIds = new Set()) {
  const byKey = new Map();

  for (const item of rawOffers) {
    if (!item || typeof item !== 'object') continue;
    const type = item.type === 'code' && item.code ? 'code' : 'deal';
    const code = type === 'code' ? String(item.code).trim().toUpperCase() : null;
    const source = item.source || 'on_page';

    const id = item.id && item.id.startsWith('catalog:')
      ? item.id
      : buildOfferId({ ...item, type, code });

    const sourceList = Array.isArray(item.sources) && item.sources.length > 0
      ? [...new Set(item.sources)]
      : [source];

    const existing = byKey.get(id);
    if (!existing) {
      byKey.set(id, {
        id,
        domain: (item.domain || '').toLowerCase(),
        type,
        code,
        title: (item.title || (code ? `Promo code ${code}` : 'Special Offer')).trim(),
        description: (item.description || '').trim(),
        badge: item.badge || (code ? 'Code' : 'Deal'),
        discountValue: Number(item.discountValue) || parseDiscountInfo(`${item.badge || ''} ${item.title || ''}`).sortValue || 0,
        conditions: { ...(item.conditions || {}) },
        url: isSafeHttpUrl(item.url) ? item.url : '',
        sources: sourceList,
        primarySource: source,
        sourceLabel: getSourceLabel(source),
        publishedAt: item.publishedAt || null
      });
    } else {
      for (const s of sourceList) {
        if (!existing.sources.includes(s)) {
          existing.sources.push(s);
        }
      }
      // Prefer higher-trust source as primarySource
      const currentTrust = SOURCE_TRUST_WEIGHT[existing.primarySource] || 0;
      const incomingTrust = SOURCE_TRUST_WEIGHT[source] || 0;
      if (incomingTrust > currentTrust) {
        existing.primarySource = source;
        existing.sourceLabel = getSourceLabel(source);
      }
      // Upgrade badge / title / url if richer
      const incomingDiscount = Number(item.discountValue) || 0;
      if (incomingDiscount > existing.discountValue) {
        existing.discountValue = incomingDiscount;
        if (item.badge) existing.badge = item.badge;
      }
      if ((!existing.description || existing.description.length < 20) && item.description) {
        existing.description = item.description.trim();
      }
      if (item.title && item.title.length > existing.title.length && existing.title.startsWith('Promo code')) {
        existing.title = item.title.trim();
      }
      if (!existing.url && isSafeHttpUrl(item.url)) {
        existing.url = item.url;
      }
      existing.conditions = { ...item.conditions, ...existing.conditions };
      if (!existing.publishedAt && item.publishedAt) {
        existing.publishedAt = item.publishedAt;
      }
    }
  }

  const normalized = [];
  for (const offer of byKey.values()) {
    const voteRecord = voteMap[offer.id] || { worked: 0, failed: 0, userVote: null };
    const confidence = computeConfidence(offer, voteRecord);
    normalized.push({
      ...offer,
      confidence,
      workedCount: voteRecord.worked || 0,
      failedCount: voteRecord.failed || 0,
      userVote: voteRecord.userVote || null,
      isSaved: savedIds instanceof Set ? savedIds.has(offer.id) : Boolean(savedIds[offer.id])
    });
  }

  normalized.sort((a, b) => {
    const aScore = (a.type === 'code' ? 12 : 0) + a.confidence + Math.min(10, a.discountValue * 0.12);
    const bScore = (b.type === 'code' ? 12 : 0) + b.confidence + Math.min(10, b.discountValue * 0.12);
    if (bScore !== aScore) return bScore - aScore;
    return (b.discountValue || 0) - (a.discountValue || 0);
  });

  return normalized;
}

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isValidPromoCode,
  parseDiscountInfo,
  parseConditions,
  extractOffersFromText,
  extractOffersFromJsonLd,
  mergeAndRankOffers
} from '../extension/shared/offer-parser.js';

test('isValidPromoCode accepts real promo codes and rejects stopwords, CSS, hex, and years', () => {
  assert.equal(isValidPromoCode('SAVE20', { hadOriginalUpper: true }), true);
  assert.equal(isValidPromoCode('SPRING-25', { hadOriginalUpper: true }), true);
  assert.equal(isValidPromoCode('welcome10', { wasQuoted: true }), true);
  assert.equal(isValidPromoCode('123456', { explicitCodeLabel: true }), true);

  assert.equal(isValidPromoCode('FREE', { hadOriginalUpper: true }), false);
  assert.equal(isValidPromoCode('NOW', { hadOriginalUpper: true }), false);
  assert.equal(isValidPromoCode('HERE', { hadOriginalUpper: true }), false);
  assert.equal(isValidPromoCode('CHECKOUT', { hadOriginalUpper: true }), false);
  assert.equal(isValidPromoCode('FFFFFF', { precededByHash: true }), false);
  assert.equal(isValidPromoCode('FFFFFF', { wasQuoted: false, explicitCodeLabel: false }), false);
  assert.equal(isValidPromoCode('14PX', { hadOriginalUpper: true }), false);
  assert.equal(isValidPromoCode('2026', { explicitCodeLabel: true }), false);
  assert.equal(isValidPromoCode('inside', { wasQuoted: false, hadOriginalUpper: false }), false);
});

test('parseDiscountInfo and parseConditions extract clean badges, amounts, and limits', () => {
  assert.equal(parseDiscountInfo('Save 25% off sitewide').badge, '25% Off');
  assert.equal(parseDiscountInfo('Up to 40% off outerwear').badge, 'Up to 40%');
  assert.equal(parseDiscountInfo('$20 off your first order').badge, '$20 Off');
  assert.equal(parseDiscountInfo('€15 off').badge, '€15 Off');
  assert.equal(parseDiscountInfo('Buy 1 Get 1 Free').badge, 'BOGO');
  assert.equal(parseDiscountInfo('Free standard shipping on orders $50+').badge, 'Free Ship');

  const cond = parseConditions('20% off orders over $75 for new customers. Expires Dec 31');
  assert.equal(cond.minSpend, '$75');
  assert.equal(cond.firstOrderOnly, true);
  assert.equal(cond.expiryText, 'Dec 31');
});

test('extractOffersFromText extracts all contextual code patterns and avoids false positives', () => {
  const sample = `
    Enter promo code SAVE20 for 20% off orders over $50!
    Or use code "WELCOME10" to save $10 on your first order.
    Code: FREESHIP unlocks free shipping today.
    Also check code 'FALL15' for 15% off.
    Do not enter code here or code now or color code #FFFFFF or 14PX or 2026.
  `;

  const offers = extractOffersFromText(sample, {
    domain: 'shopnova.example',
    source: 'on_page',
    url: 'https://shopnova.example',
    includeDeals: false
  });

  const codes = offers.map((o) => o.code).sort();
  assert.deepEqual(codes, ['FALL15', 'FREESHIP', 'SAVE20', 'WELCOME10']);
});

test('extractOffersFromJsonLd extracts structured deals and embedded promo codes', () => {
  const nodes = [
    {
      '@type': 'SaleEvent',
      name: 'Cyber Flash Sale',
      description: 'Use promo code CYBER30 for 30% off everything',
      url: 'https://shopnova.example/sale'
    },
    {
      '@type': 'Offer',
      name: '25% Off Select Footwear',
      description: 'Automatic holiday savings in cart',
      validThrough: '2026-12-31'
    }
  ];

  const offers = extractOffersFromJsonLd(nodes, {
    domain: 'shopnova.example',
    source: 'merchant_direct',
    url: 'https://shopnova.example'
  });

  assert.equal(offers.length, 2);
  assert.equal(offers[0].code, 'CYBER30');
  assert.equal(offers[1].type, 'deal');
  assert.equal(offers[1].badge, '25% Off');
  assert.equal(offers[1].conditions.expiryText, '2026-12-31');
});

test('mergeAndRankOffers deduplicates multi-source codes and adjusts score with votes', () => {
  const raw = [
    {
      domain: 'nike.com',
      type: 'code',
      code: 'SAVE20',
      title: 'Promo code SAVE20',
      badge: 'Code',
      source: 'reddit'
    },
    {
      domain: 'nike.com',
      type: 'code',
      code: 'SAVE20',
      title: '20% Off with code SAVE20',
      badge: '20% Off',
      discountValue: 20,
      source: 'merchant_direct'
    },
    {
      domain: 'nike.com',
      type: 'code',
      code: 'BAD10',
      title: '10% Off with code BAD10',
      badge: '10% Off',
      discountValue: 10,
      source: 'reddit'
    }
  ];

  const votes = {
    'code:nike.com:BAD10': { worked: 0, failed: 3, userVote: 'failed' }
  };
  const saved = new Set(['code:nike.com:SAVE20']);

  const ranked = mergeAndRankOffers(raw, votes, saved);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].code, 'SAVE20');
  assert.equal(ranked[0].primarySource, 'merchant_direct');
  assert.deepEqual(ranked[0].sources.sort(), ['merchant_direct', 'reddit']);
  assert.equal(ranked[0].isSaved, true);
  assert.ok(ranked[0].confidence > ranked[1].confidence);
});

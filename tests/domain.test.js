import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeSiteInput,
  extractRegistrableDomain,
  extractBrandSlug,
  isSafeHttpUrl
} from '../extension/shared/domain.js';

test('extractRegistrableDomain handles standard domains, subdomains, ccTLDs, and localhost', () => {
  assert.equal(extractRegistrableDomain('www.nike.com'), 'nike.com');
  assert.equal(extractRegistrableDomain('shop.lululemon.com'), 'shop.lululemon.com');
  assert.equal(extractRegistrableDomain('www.amazon.co.uk'), 'amazon.co.uk');
  assert.equal(extractRegistrableDomain('store.nike.com.au'), 'nike.com.au');
  assert.equal(extractRegistrableDomain('localhost'), 'localhost');
  assert.equal(extractRegistrableDomain('127.0.0.1'), '127.0.0.1');
});

test('extractBrandSlug pulls clean brand slug from ccTLD and subdomain hosts', () => {
  assert.equal(extractBrandSlug('amazon.co.uk'), 'amazon');
  assert.equal(extractBrandSlug('oldnavy.gap.com'), 'oldnavy');
  assert.equal(extractBrandSlug('sephora.com'), 'sephora');
});

test('normalizeSiteInput handles full URLs, protocol-less domains, and bare store names', () => {
  const full = normalizeSiteInput('https://www.nike.com/w/sale?sort=asc');
  assert.equal(full.valid, true);
  assert.equal(full.isWebPage, true);
  assert.equal(full.domain, 'nike.com');
  assert.equal(full.brandName, 'Nike');
  assert.equal(full.origin, 'https://www.nike.com');

  const noProto = normalizeSiteInput('sephora.com/beauty-offers');
  assert.equal(noProto.valid, true);
  assert.equal(noProto.domain, 'sephora.com');
  assert.equal(noProto.origin, 'https://sephora.com');

  const brandQuery = normalizeSiteInput('Best Buy');
  assert.equal(brandQuery.valid, true);
  assert.equal(brandQuery.domain, 'bestbuy.com');
  assert.equal(brandQuery.brandName, 'Best Buy');

  const unknownBrand = normalizeSiteInput('allbirds');
  assert.equal(unknownBrand.valid, true);
  assert.equal(unknownBrand.domain, 'allbirds.com');

  const localUrl = normalizeSiteInput('http://localhost:8765/checkout');
  assert.equal(localUrl.valid, true);
  assert.equal(localUrl.isWebPage, true);
  assert.equal(localUrl.domain, 'localhost');
  assert.equal(localUrl.origin, 'http://localhost:8765');
});

test('normalizeSiteInput rejects non-web schemes cleanly', () => {
  for (const bad of ['chrome://extensions', 'about:blank', 'chrome-extension://abc/popup.html', 'javascript:alert(1)', 'file:///etc/passwd', '']) {
    const res = normalizeSiteInput(bad);
    assert.equal(res.valid, false, `Expected ${bad} to be invalid`);
    assert.equal(res.isWebPage, false);
  }
});

test('isSafeHttpUrl allows only http/https protocols', () => {
  assert.equal(isSafeHttpUrl('https://nike.com/deals'), true);
  assert.equal(isSafeHttpUrl('http://127.0.0.1:8080/cart'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
  assert.equal(isSafeHttpUrl('chrome://settings'), false);
});

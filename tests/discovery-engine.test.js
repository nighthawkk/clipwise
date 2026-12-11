import test from 'node:test';
import assert from 'node:assert/strict';

import { createStorageClient, createMemoryStorageAdapter } from '../extension/shared/storage.js';
import { createDiscoveryEngine } from '../extension/background/discovery-engine.js';

function createResponse(body, { status = 200, contentType = 'text/html' } = {}) {
  const textBody = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Map([['content-type', contentType]]),
    async text() {
      return textBody;
    },
    async json() {
      return JSON.parse(textBody);
    }
  };
}

test('discoveryEngine merges all parallel providers, handles 403/timeout gracefully, and caches results', async () => {
  const storage = createStorageClient(createMemoryStorageAdapter());
  await storage.addUserCode({
    domain: 'shopnova.com',
    code: 'VIP15',
    title: '15% Off VIP Vault Code'
  });

  let fetchCalls = 0;
  const mockFetch = async (url, opts = {}) => {
    fetchCalls += 1;
    if (url === 'https://shopnova.com/') {
      return createResponse(`
        <html>
          <head><meta name="description" content="Get 20% off with promo code SAVE20"></head>
          <body>
            <div class="promo-banner">Use code SAVE20 for 20% off $50+</div>
            <a href="/deals">Official Deals</a>
          </body>
        </html>
      `);
    }
    if (url === 'https://shopnova.com/deals') {
      return createResponse(`
        <html><body><div class="banner">Extra code FREESHIP for free shipping!</div></body></html>
      `);
    }
    if (url.includes('slickdeals.net')) {
      // Simulate rate limit 429 — must degrade cleanly without throwing
      return createResponse('Too Many Requests', { status: 429 });
    }
    if (url.includes('reddit.com')) {
      return createResponse({
        data: {
          children: [
            {
              data: {
                title: 'ShopNova 25% off code NOVA25 working!',
                selftext: 'Apply promo code NOVA25 at checkout',
                permalink: '/r/coupons/comments/xyz/shopnova/',
                created_utc: Math.floor(Date.now() / 1000)
              }
            }
          ]
        }
      }, { contentType: 'application/json' });
    }
    if (opts?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    return createResponse('', { status: 404 });
  };

  const mockSendTabMessage = async (_tabId, msg) => {
    if (msg.type === 'SCAN_PAGE') {
      return {
        url: 'https://shopnova.com/checkout',
        title: 'Checkout — ShopNova',
        metaDescriptions: [],
        jsonLdRaw: [],
        bannerTexts: ['Use promo code SAVE20 for 20% off orders over $50'],
        dealLinks: [{ title: 'ShopNova Deals', url: 'https://shopnova.com/deals' }],
        bodyExcerpt: '',
        checkout: { detected: true, hasInput: true, currentTotal: 120, currency: '$' }
      };
    }
    if (msg.type === 'GET_CHECKOUT_STATE') {
      return { detected: true, hasInput: true, currentTotal: 120, currency: '$' };
    }
    return null;
  };

  const engine = createDiscoveryEngine({
    storage,
    fetchImpl: mockFetch,
    sendTabMessage: mockSendTabMessage
  });

  const first = await engine.discover({
    tabId: 101,
    tabUrl: 'https://shopnova.com/checkout'
  });

  assert.equal(first.target.domain, 'shopnova.com');
  assert.equal(first.isCurrentTabTarget, true);
  assert.equal(first.checkoutDetected, true);
  assert.equal(first.fromCache, false);

  const codes = first.offers.filter((o) => o.type === 'code').map((o) => o.code);
  assert.ok(codes.includes('SAVE20'));
  assert.ok(codes.includes('FREESHIP'));
  assert.ok(codes.includes('NOVA25'));
  assert.ok(codes.includes('VIP15'));

  const sdDiag = first.providers.find((p) => p.id === 'slickdeals');
  assert.equal(sdDiag.status, 'unavailable');

  // SAVE20 appeared on both on_page and merchant_direct -> corroborated
  const save20 = first.offers.find((o) => o.code === 'SAVE20');
  assert.ok(save20.sources.includes('on_page'));
  assert.ok(save20.sources.includes('merchant_direct'));

  // Second call hits cache without extra fetches
  const callsAfterFirst = fetchCalls;
  const cached = await engine.discover({
    tabId: 101,
    tabUrl: 'https://shopnova.com/checkout'
  });
  assert.equal(cached.fromCache, true);
  assert.equal(fetchCalls, callsAfterFirst);
  assert.equal(cached.checkoutDetected, true);

  // Force refresh bypasses cache
  const refreshed = await engine.discover({
    rawInput: 'shopnova.com',
    tabId: 101,
    tabUrl: 'https://other-store.com/',
    forceRefresh: true
  });
  assert.equal(refreshed.fromCache, false);
  assert.equal(refreshed.isCurrentTabTarget, false);
  assert.ok(fetchCalls > callsAfterFirst);
});

test('discoveryEngine supports custom HTTPS JSON feed when enabled', async () => {
  const storage = createStorageClient(createMemoryStorageAdapter());
  await storage.updateSettings({
    providers: {
      onPage: false,
      merchantDirect: false,
      slickdeals: false,
      reddit: false,
      catalog: false,
      userVault: false,
      customFeed: true
    },
    customFeedUrl: 'https://feeds.example.org/coupons.json'
  });

  const engine = createDiscoveryEngine({
    storage,
    fetchImpl: async (url) => {
      if (url === 'https://feeds.example.org/coupons.json') {
        return createResponse([
          { domain: 'nike.com', code: 'TEAM30', title: '30% Off Team Feed' },
          { domain: 'adidas.com', code: 'OTHER10', title: '10% Off Other' }
        ], { contentType: 'application/json' });
      }
      return createResponse('', { status: 404 });
    }
  });

  const res = await engine.discover({ rawInput: 'nike.com' });
  assert.equal(res.offers.length, 1);
  assert.equal(res.offers[0].code, 'TEAM30');
  assert.equal(res.offers[0].primarySource, 'custom_feed');
});

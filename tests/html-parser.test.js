import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decodeHtmlEntities,
  parseMerchantHtml,
  parseRssFeed
} from '../extension/shared/html-parser.js';

test('decodeHtmlEntities decodes named, decimal, and hex entities', () => {
  assert.equal(decodeHtmlEntities('Save 20% &amp; Free Shipping &#36;10 &#x2014; Today!'), 'Save 20% & Free Shipping $10 — Today!');
});

test('parseMerchantHtml extracts banners, meta, JSON-LD, deal links, and strips scripts/styles', () => {
  const sampleHtml = `
    <!doctype html>
    <html>
      <head>
        <title>ShopNova &amp; Co</title>
        <meta name="description" content="Use promo code META15 for 15% off today!">
        <style>.promo { color: #FFFFFF; font-size: 14px; }</style>
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "SaleEvent",
                "name": "Winter Clearance 30% Off",
                "description": "Save 30% off seasonal favorites automatically",
                "url": "https://shopnova.example/sale"
              }
            ]
          }
        </script>
      </head>
      <body>
        <div class="announcement-banner">Flash Offer: Use code SAVE20 for 20% off orders over $50!</div>
        <nav>
          <a href="/deals">Holiday Deals</a>
          <a href="/sale">Clearance Sale</a>
          <a href="https://external.example/deals">External Ignored</a>
          <a href="javascript:void(0)">Bad Link</a>
        </nav>
        <script>const secret = "NOT_A_COUPON";</script>
      </body>
    </html>
  `;

  const parsed = parseMerchantHtml(sampleHtml, 'https://shopnova.example/');
  assert.equal(parsed.title, 'ShopNova & Co');
  assert.equal(parsed.metaDescriptions[0], 'Use promo code META15 for 15% off today!');
  assert.equal(parsed.jsonLdOffers.length, 1);
  assert.equal(parsed.jsonLdOffers[0].name, 'Winter Clearance 30% Off');
  assert.ok(parsed.bannerTexts.some((t) => t.includes('SAVE20')));
  assert.equal(parsed.dealLinks.length, 2);
  assert.equal(parsed.dealLinks[0].url, 'https://shopnova.example/deals');
  assert.ok(!parsed.textSnippet.includes('NOT_A_COUPON'));
  assert.ok(!parsed.textSnippet.includes('font-size'));
});

test('parseRssFeed extracts CDATA titles, descriptions, links, and dates', () => {
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <item>
          <title><![CDATA[Nike: 25% Off Select Footwear w/ code NIKE25]]></title>
          <link>https://slickdeals.net/f/123456</link>
          <description><![CDATA[Use promo code <b>NIKE25</b> at checkout. Valid on orders over $75.]]></description>
          <pubDate>Thu, 10 Dec 2026 12:00:00 GMT</pubDate>
        </item>
        <item>
          <title>Unsafe Link Item</title>
          <link>javascript:alert(1)</link>
          <description>Some description</description>
        </item>
      </channel>
    </rss>`;

  const items = parseRssFeed(rss);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Nike: 25% Off Select Footwear w/ code NIKE25');
  assert.equal(items[0].link, 'https://slickdeals.net/f/123456');
  assert.ok(items[0].description.includes('NIKE25'));
  assert.equal(items[1].link, '');
});

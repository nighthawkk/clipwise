import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeSiteInput, extractRegistrableDomain, isIndianDomain } from '../extension/shared/domain.js';
import { parseMerchantHtml } from '../extension/shared/html-parser.js';
import {
  isValidPromoCode,
  parseDiscountInfo,
  parseConditions,
  extractOffersFromText
} from '../extension/shared/offer-parser.js';
import { createStorageClient, createMemoryStorageAdapter } from '../extension/shared/storage.js';
import { createDiscoveryEngine } from '../extension/background/discovery-engine.js';

const TOP_10_INDIAN_STORES = [
  ['amazon india', 'amazon.in'],
  ['fk', 'flipkart.com'],
  ['myntra', 'myntra.com'],
  ['ajio', 'ajio.com'],
  ['nykaa', 'nykaa.com'],
  ['meesho', 'meesho.com'],
  ['tata cliq', 'tatacliq.com'],
  ['croma', 'croma.com'],
  ['reliance digital', 'reliancedigital.in'],
  ['jiomart', 'jiomart.com']
];

test('Indian second-level TLDs and all Top 10 Indian shopping domains/aliases normalize cleanly', () => {
  assert.equal(extractRegistrableDomain('www.dominos.co.in'), 'dominos.co.in');
  assert.equal(extractRegistrableDomain('shop.example.net.in'), 'example.net.in');
  assert.equal(extractRegistrableDomain('luxury.tatacliq.com'), 'tatacliq.com');

  for (const [alias, expectedDomain] of TOP_10_INDIAN_STORES) {
    const res = normalizeSiteInput(alias);
    assert.equal(res.valid, true, `Expected alias "${alias}" to normalize`);
    assert.equal(res.domain, expectedDomain);
    assert.equal(res.region, 'IN');
    assert.equal(isIndianDomain(expectedDomain), true);
  }
});

test('parseDiscountInfo handles ₹, Rs., INR, Indian commas, upto/flat/cashback, and rejects min-spend', () => {
  assert.equal(parseDiscountInfo('Flat ₹500 off on sneakers').badge, '₹500 Off');
  assert.equal(parseDiscountInfo('Flat ₹1,500 off on winterwear').badge, '₹1,500 Off');
  assert.equal(parseDiscountInfo('Upto ₹10,000 Instant Discount on laptops').badge, 'Up to ₹10,000');
  assert.equal(parseDiscountInfo('Save Rs. 250 on grocery orders').badge, '₹250 Off');
  assert.equal(parseDiscountInfo('Get INR 300 cashback via UPI').badge, '₹300 Off');
  assert.equal(parseDiscountInfo('Upto 40% instant discount on appliances').badge, 'Up to 40%');

  const big = parseDiscountInfo('Save ₹1,24,999 off flagship bundle');
  assert.equal(big.badge, '₹1,24,999 Off');
  assert.equal(big.currency, '₹');
  assert.equal(big.amount, 124999);

  // Min-spend must NOT become discount badge
  assert.equal(parseDiscountInfo('Free delivery on orders ₹499+').badge, 'Free Ship');
});

test('parseConditions extracts Indian MOV, Rs., and bank/UPI offer labels', () => {
  const c1 = parseConditions('Flat ₹500 off with HDFC Bank card on MOV ₹999');
  assert.equal(c1.minSpend, '₹999');
  assert.equal(c1.bankOffer, 'HDFC Bank');

  const c2 = parseConditions('10% instant discount on ICICI Bank & No Cost EMI on orders above Rs. 1,499');
  assert.equal(c2.minSpend, '₹1,499');
  assert.equal(c2.bankOffer, 'ICICI Bank');

  const c3 = parseConditions('Extra ₹150 cashback via UPI on minimum order INR 799');
  assert.equal(c3.minSpend, '₹799');
  assert.equal(c3.bankOffer, 'UPI');
});

test('extractOffersFromText supports Indian coupon phrasing and rejects Indian noise stopwords', () => {
  const text = `
    Apply coupon MYNTRA300 for ₹300 off on MOV ₹1,499!
    Use coupon AJIO500 to get flat ₹500 off with SBI Card.
    Voucher: NYKAA10 for 10% off.
    MRP ₹1999 inclusive of GST. Check PINCODE for COD or UPI or EMI options.
  `;
  const offers = extractOffersFromText(text, {
    domain: 'myntra.com',
    source: 'on_page',
    url: 'https://www.myntra.com',
    includeDeals: false
  });
  const codes = offers.map((o) => o.code).sort();
  assert.deepEqual(codes, ['AJIO500', 'MYNTRA300', 'NYKAA10']);

  for (const noise of ['INR', 'MRP', 'EMI', 'UPI', 'COD', 'GST', 'GSTIN', 'PINCODE', 'FLAT', 'UPTO', 'MOV']) {
    assert.equal(isValidPromoCode(noise, { hadOriginalUpper: true }), false, `Should reject stopword ${noise}`);
  }
});

test('parseMerchantHtml scans >500KB Indian SSR pages, promo img[alt], and prettifies generic deal links', () => {
  const bigCss = `.x{color:#000;}`.repeat(35000); // ~490 KB inline style before body
  const html = `<!doctype html>
    <html>
      <head>
        <title>Flipkart Big Deals</title>
        <style>${bigCss}</style>
      </head>
      <body>
        <img src="/banner.jpg" alt="Flipkart Sale: Apply coupon FK500 for ₹500 off with HDFC Bank">
        <a href="/sections/winter-sale/">Go to Image</a>
        <a href="/offers-store">Shop Now</a>
      </body>
    </html>`;

  const parsed = parseMerchantHtml(html, 'https://www.reliancedigital.in/');
  assert.ok(parsed.bannerTexts.some((t) => t.includes('FK500')));
  assert.equal(parsed.dealLinks[0].title, 'Winter Sale');
  assert.equal(parsed.dealLinks[1].title, 'Offers Store');
});

test('discoveryEngine routes Indian stores to DesiDime + Reddit India and skips US Slickdeals', async () => {
  const storage = createStorageClient(createMemoryStorageAdapter());
  const calledUrls = [];

  const mockFetch = async (url) => {
    calledUrls.push(url);
    if (url === 'https://www.desidime.com/deals.xml') {
      return {
        ok: true,
        status: 200,
        async text() {
          return `<rss><channel><item>
            <title><![CDATA[Myntra EORS: Apply coupon MYNTRA400 for ₹400 off]]></title>
            <link>https://www.desidime.com/deals/myntra-eors</link>
            <description><![CDATA[Valid on orders above ₹1,599]]></description>
          </item></channel></rss>`;
        }
      };
    }
    if (url.includes('reddit.com/r/IndianDeals')) {
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            data: {
              children: [
                {
                  data: {
                    title: 'Myntra 15% off coupon EORS15 working today',
                    selftext: 'Apply coupon EORS15 in bag',
                    permalink: '/r/IndianDeals/comments/abc/myntra/',
                    created_utc: Math.floor(Date.now() / 1000)
                  }
                }
              ]
            }
          });
        }
      };
    }
    return {
      ok: false,
      status: 403,
      async text() {
        return 'Forbidden';
      }
    };
  };

  const engine = createDiscoveryEngine({ storage, fetchImpl: mockFetch });
  const res = await engine.discover({ rawInput: 'myntra.com' });

  assert.equal(res.target.region, 'IN');
  assert.ok(calledUrls.some((u) => u.includes('desidime.com')));
  assert.ok(calledUrls.some((u) => u.includes('IndianDeals')));
  assert.ok(!calledUrls.some((u) => u.includes('slickdeals.net')));

  const sdDiag = res.providers.find((p) => p.id === 'slickdeals');
  const ddDiag = res.providers.find((p) => p.id === 'desidime');
  const rdDiag = res.providers.find((p) => p.id === 'reddit');
  assert.equal(sdDiag.status, 'skipped');
  assert.equal(ddDiag.status, 'ok');
  assert.equal(rdDiag.label, 'Reddit India');

  const codes = res.offers.filter((o) => o.type === 'code').map((o) => o.code);
  assert.ok(codes.includes('MYNTRA400'));
  assert.ok(codes.includes('EORS15'));
});

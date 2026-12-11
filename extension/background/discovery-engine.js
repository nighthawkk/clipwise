/**
 * Parallel offer discovery orchestrator, cache manager, and result merger.
 */

import { normalizeSiteInput, isSafeHttpUrl } from '../shared/domain.js';
import { mergeAndRankOffers } from '../shared/offer-parser.js';
import {
  runOnPageProvider,
  runMerchantDirectProvider,
  runSlickdealsProvider,
  runDesiDimeProvider,
  runRedditProvider,
  runCatalogProvider,
  runUserVaultProvider,
  runCustomFeedProvider
} from './providers.js';

export function createDiscoveryEngine({
  storage,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  sendTabMessage = null,
  injectScripts = null
}) {
  async function hydrateOffersWithLiveState(offers) {
    const [savedOffers, votes] = await Promise.all([
      storage.getSavedOffers(),
      storage.getVotes()
    ]);
    const savedIds = new Set(savedOffers.map((item) => item.id));
    return mergeAndRankOffers(
      offers.map((o) => ({
        ...o,
        source: o.primarySource || (o.sources && o.sources[0]) || 'on_page'
      })),
      votes,
      savedIds
    ).map((ranked) => {
      const orig = offers.find((o) => o.id === ranked.id);
      if (orig && Array.isArray(orig.sources) && orig.sources.length > ranked.sources.length) {
        return { ...ranked, sources: orig.sources };
      }
      return ranked;
    });
  }

  async function discover({
    rawInput = '',
    tabId = null,
    tabUrl = '',
    forceRefresh = false,
    skipCacheWrite = false
  }) {
    const sourceInput = rawInput ? String(rawInput).trim() : String(tabUrl || '').trim();
    const target = normalizeSiteInput(sourceInput);
    const activeTabTarget = tabUrl ? normalizeSiteInput(tabUrl) : null;
    const isCurrentTabTarget = Boolean(
      target.valid &&
      activeTabTarget?.valid &&
      target.domain === activeTabTarget.domain &&
      tabId
    );

    if (!target.valid || !target.isWebPage) {
      return {
        target,
        isCurrentTabTarget: false,
        offers: [],
        dealLinks: [],
        providers: [],
        checkoutDetected: false,
        checkoutState: { detected: false },
        scannedAt: Date.now(),
        fromCache: false
      };
    }

    const settings = await storage.getSettings();
    const mutedDomains = await storage.getMutedDomains();
    const isMuted = mutedDomains.includes(target.domain);
    const cacheKey = target.host || target.domain;

    // Check cache when not explicitly refreshed
    if (!forceRefresh) {
      const cached = await storage.getCachedScan(cacheKey, settings.cacheTtlMinutes);
      if (cached) {
        let checkoutState = cached.checkoutState || { detected: false };
        if (isCurrentTabTarget && typeof sendTabMessage === 'function') {
          try {
            const liveState = await sendTabMessage(tabId, { type: 'GET_CHECKOUT_STATE' });
            if (liveState && typeof liveState.detected === 'boolean') {
              checkoutState = liveState;
            }
          } catch {
            // Keep cached checkout state cleanly
          }
        }
        const hydratedOffers = await hydrateOffersWithLiveState(cached.offers || []);
        return {
          ...cached,
          target,
          isCurrentTabTarget,
          isMuted,
          offers: hydratedOffers,
          checkoutDetected: Boolean(checkoutState?.detected),
          checkoutState,
          fromCache: true
        };
      }
    }

    const pCfg = settings.providers || {};
    const isIndia = settings.region === 'IN' || (settings.region !== 'GLOBAL' && target.region === 'IN');

    const tasks = [
      pCfg.onPage !== false
        ? runOnPageProvider({
            target,
            tabId,
            isCurrentTabTarget,
            sendTabMessage,
            injectScripts
          })
        : Promise.resolve({ id: 'onPage', label: 'Current Page', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.merchantDirect !== false
        ? runMerchantDirectProvider({ target, fetchImpl })
        : Promise.resolve({ id: 'merchantDirect', label: 'Merchant Site', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.slickdeals !== false
        ? runSlickdealsProvider({ target, fetchImpl, isIndia })
        : Promise.resolve({ id: 'slickdeals', label: 'Slickdeals', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.desidime !== false
        ? runDesiDimeProvider({ target, fetchImpl, isIndia })
        : Promise.resolve({ id: 'desidime', label: 'DesiDime', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.reddit !== false
        ? runRedditProvider({ target, fetchImpl, isIndia })
        : Promise.resolve({ id: 'reddit', label: isIndia ? 'Reddit India' : 'Reddit Deals', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.catalog !== false
        ? runCatalogProvider({ target })
        : Promise.resolve({ id: 'catalog', label: 'Official Programs', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.userVault !== false
        ? runUserVaultProvider({ target, storage })
        : Promise.resolve({ id: 'userVault', label: 'Your Vault', status: 'disabled', durationMs: 0, offers: [] }),

      pCfg.customFeed && settings.customFeedUrl
        ? runCustomFeedProvider({
            target,
            customFeedUrl: settings.customFeedUrl,
            fetchImpl
          })
        : Promise.resolve({ id: 'customFeed', label: 'Custom Feed', status: 'disabled', durationMs: 0, offers: [] })
    ];

    const settled = await Promise.allSettled(tasks);

    const rawOffers = [];
    const dealLinksMap = new Map();
    const providerDiagnostics = [];
    let checkoutState = { detected: false };

    for (const outcome of settled) {
      if (outcome.status !== 'fulfilled' || !outcome.value) continue;
      const res = outcome.value;
      rawOffers.push(...(res.offers || []));

      for (const link of res.dealLinks || []) {
        if (link && isSafeHttpUrl(link.url) && !dealLinksMap.has(link.url)) {
          dealLinksMap.set(link.url, {
            title: String(link.title || 'Official Deals').slice(0, 70),
            url: link.url
          });
        }
      }

      if (res.id === 'onPage' && res.checkout) {
        checkoutState = res.checkout;
      }

      providerDiagnostics.push({
        id: res.id,
        label: res.label,
        status: res.status,
        count: (res.offers || []).length,
        durationMs: res.durationMs || 0,
        reason: res.reason || null
      });
    }

    const [savedOffers, votes] = await Promise.all([
      storage.getSavedOffers(),
      storage.getVotes()
    ]);
    const savedIds = new Set(savedOffers.map((item) => item.id));
    const offers = mergeAndRankOffers(rawOffers, votes, savedIds);
    const dealLinks = Array.from(dealLinksMap.values()).slice(0, 8);

    const result = {
      target,
      isCurrentTabTarget,
      isMuted,
      offers,
      dealLinks,
      providers: providerDiagnostics,
      checkoutDetected: Boolean(checkoutState?.detected),
      checkoutState,
      scannedAt: Date.now(),
      fromCache: false
    };

    if (!skipCacheWrite) {
      await storage.setCachedScan(cacheKey, {
        ...result,
        // Don't persist transient tab-specific flag in domain cache
        isCurrentTabTarget: false
      });
    }

    return result;
  }

  return {
    discover
  };
}

/**
 * MV3 Service Worker — routes popup/content/options messages, updates toolbar badges,
 * manages context menus, and prunes expired cache via chrome.alarms.
 */

import { createStorageClient } from '../shared/storage.js';
import { normalizeSiteInput, isSafeHttpUrl } from '../shared/domain.js';
import { createDiscoveryEngine } from './discovery-engine.js';

const storage = createStorageClient();

async function sendTabMessageSafe(tabId, message) {
  if (!tabId) return null;
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    return null;
  }
}

async function injectContentScripts(tabId, files) {
  if (!tabId || !chrome.scripting) return;
  await chrome.scripting.executeScript({
    target: { tabId },
    files
  });
}

const discoveryEngine = createDiscoveryEngine({
  storage,
  fetchImpl: (...args) => fetch(...args),
  sendTabMessage: sendTabMessageSafe,
  injectScripts: injectContentScripts
});

async function updateTabBadge(tabId, count) {
  if (!tabId || !chrome.action) return;
  try {
    const settings = await storage.getSettings();
    if (!settings.showBadge || !count || count <= 0) {
      await chrome.action.setBadgeText({ tabId, text: '' });
      return;
    }
    const label = count > 99 ? '99+' : String(count);
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#1B7D58' });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
    }
    await chrome.action.setBadgeText({ tabId, text: label });
  } catch {
    // Tab may have closed or be restricted (chrome://, Web Store)
  }
}

async function getActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tabs && tabs[0]) return tabs[0];
    const allActive = await chrome.tabs.query({ active: true });
    return allActive[0] || null;
  } catch {
    return null;
  }
}

async function scanTabForBadge(tab) {
  if (!tab || !tab.id || !tab.url || !isSafeHttpUrl(tab.url)) {
    if (tab?.id) await updateTabBadge(tab.id, 0);
    return;
  }
  const settings = await storage.getSettings();
  if (!settings.autoScan) {
    await updateTabBadge(tab.id, 0);
    return;
  }
  const target = normalizeSiteInput(tab.url);
  if (!target.valid || !target.isWebPage) {
    await updateTabBadge(tab.id, 0);
    return;
  }
  const muted = await storage.getMutedDomains();
  if (muted.includes(target.domain)) {
    await updateTabBadge(tab.id, 0);
    return;
  }
  try {
    const result = await discoveryEngine.discover({
      tabId: tab.id,
      tabUrl: tab.url,
      forceRefresh: false
    });
    await updateTabBadge(tab.id, result.offers.length);
  } catch {
    await updateTabBadge(tab.id, 0);
  }
}

// Context menus setup
function setupContextMenus() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'clipwise-scan-page',
      title: 'Find coupons for this website',
      contexts: ['page']
    });
    chrome.contextMenus.create({
      id: 'clipwise-scan-link',
      title: 'Find coupons for this link',
      contexts: ['link']
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
  if (chrome.alarms) {
    chrome.alarms.create('clipwise-prune-cache', { periodInMinutes: 60 });
  }
});

chrome.runtime.onStartup?.addListener(() => {
  setupContextMenus();
});

chrome.alarms?.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'clipwise-prune-cache') {
    const settings = await storage.getSettings();
    await storage.pruneExpiredCache(settings.cacheTtlMinutes);
  }
});

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  const targetUrl =
    info.menuItemId === 'clipwise-scan-link' && isSafeHttpUrl(info.linkUrl)
      ? info.linkUrl
      : isSafeHttpUrl(tab?.url)
        ? tab.url
        : '';

  if (!targetUrl) return;

  try {
    if (chrome.storage.session) {
      await chrome.storage.session.set({ pendingSearchUrl: targetUrl });
    }
  } catch {
    // Continue to open popup fallback
  }

  try {
    await chrome.action.openPopup();
  } catch {
    const popupUrl = chrome.runtime.getURL(`popup/popup.html?site=${encodeURIComponent(targetUrl)}`);
    await chrome.windows.create({
      url: popupUrl,
      type: 'popup',
      width: 420,
      height: 620
    });
  }
});

chrome.tabs?.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab?.active) {
    scanTabForBadge(tab);
  }
});

chrome.tabs?.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    await scanTabForBadge(tab);
  } catch {
    // Ignore transient tab errors
  }
});

async function handleMessage(message, sender) {
  if (!message || typeof message.type !== 'string') {
    return { ok: false, error: 'Invalid message' };
  }

  switch (message.type) {
    case 'GET_POPUP_INITIAL_STATE': {
      const activeTab = await getActiveTab();
      const [settings, history, savedOffers, mutedDomains] = await Promise.all([
        storage.getSettings(),
        storage.getSearchHistory(),
        storage.getSavedOffers(),
        storage.getMutedDomains()
      ]);

      let pendingSearchUrl = '';
      try {
        if (chrome.storage.session) {
          const sess = await chrome.storage.session.get('pendingSearchUrl');
          if (sess?.pendingSearchUrl) {
            pendingSearchUrl = sess.pendingSearchUrl;
            await chrome.storage.session.remove('pendingSearchUrl');
          }
        }
      } catch {
        pendingSearchUrl = '';
      }

      return {
        ok: true,
        activeTab: activeTab
          ? {
              id: activeTab.id,
              url: activeTab.url || '',
              title: activeTab.title || ''
            }
          : null,
        pendingSearchUrl,
        settings,
        history,
        savedCount: savedOffers.length,
        mutedDomains
      };
    }

    case 'SCAN_CURRENT_TAB': {
      const activeTab = message.tabId
        ? { id: message.tabId, url: message.tabUrl || '' }
        : await getActiveTab();

      const result = await discoveryEngine.discover({
        rawInput: '',
        tabId: activeTab?.id || null,
        tabUrl: activeTab?.url || '',
        forceRefresh: Boolean(message.forceRefresh)
      });

      if (activeTab?.id && result.target?.valid) {
        await updateTabBadge(activeTab.id, result.offers.length);
      }
      return { ok: true, result };
    }

    case 'SCAN_SITE': {
      const activeTab = await getActiveTab();
      const result = await discoveryEngine.discover({
        rawInput: message.rawInput || '',
        tabId: activeTab?.id || null,
        tabUrl: activeTab?.url || '',
        forceRefresh: Boolean(message.forceRefresh)
      });

      if (result.target?.valid && result.target?.isWebPage) {
        await storage.addSearchHistory({
          domain: result.target.domain,
          brandName: result.target.brandName
        });
      }
      const history = await storage.getSearchHistory();
      return { ok: true, result, history };
    }

    case 'CONTENT_CHECKOUT_READY': {
      const tabId = sender?.tab?.id;
      const tabUrl = sender?.tab?.url || message.url || '';
      if (!tabUrl || !isSafeHttpUrl(tabUrl)) {
        return { ok: false, showWidget: false };
      }
      const settings = await storage.getSettings();
      const target = normalizeSiteInput(tabUrl);
      const muted = await storage.getMutedDomains();
      if (!target.valid || muted.includes(target.domain)) {
        return { ok: false, showWidget: false };
      }

      const result = await discoveryEngine.discover({
        tabId,
        tabUrl,
        forceRefresh: false
      });

      if (tabId) {
        await updateTabBadge(tabId, result.offers.length);
      }

      const codeOffers = result.offers.filter((o) => o.type === 'code' && o.code);
      return {
        ok: true,
        showWidget: Boolean(settings.showCheckoutHelper && codeOffers.length > 0),
        domain: target.domain,
        brandName: target.brandName,
        codes: codeOffers.slice(0, 10),
        dealsCount: result.offers.length - codeOffers.length
      };
    }

    case 'GET_SETTINGS': {
      const [settings, mutedDomains] = await Promise.all([
        storage.getSettings(),
        storage.getMutedDomains()
      ]);
      return { ok: true, settings, mutedDomains };
    }

    case 'UPDATE_SETTINGS': {
      const settings = await storage.updateSettings(message.patch || {});
      return { ok: true, settings };
    }

    case 'CLEAR_CACHE': {
      await storage.clearCache();
      return { ok: true };
    }

    case 'GET_SAVED_OFFERS': {
      const [savedOffers, userCodes] = await Promise.all([
        storage.getSavedOffers(),
        storage.getUserCodes()
      ]);
      return { ok: true, savedOffers, userCodes };
    }

    case 'TOGGLE_SAVE_OFFER': {
      const out = await storage.toggleSavedOffer(message.offer);
      return { ok: true, ...out };
    }

    case 'REMOVE_SAVED_OFFER': {
      const savedOffers = await storage.removeSavedOffer(message.offerId);
      return { ok: true, savedOffers };
    }

    case 'ADD_USER_CODE': {
      const entry = await storage.addUserCode(message.payload || {});
      await storage.clearCache();
      return { ok: true, entry };
    }

    case 'DELETE_USER_CODE': {
      const userCodes = await storage.deleteUserCode(message.id);
      await storage.clearCache();
      return { ok: true, userCodes };
    }

    case 'RECORD_VOTE': {
      const votes = await storage.recordVote(message.offerId, message.voteType);
      return { ok: true, votes };
    }

    case 'GET_SEARCH_HISTORY': {
      const history = await storage.getSearchHistory();
      return { ok: true, history };
    }

    case 'TOGGLE_MUTED_DOMAIN': {
      const out = await storage.toggleMutedDomain(message.domain, message.forceMute ?? null);
      return { ok: true, ...out };
    }

    case 'EXPORT_VAULT': {
      const data = await storage.exportVaultData();
      return { ok: true, data };
    }

    case 'IMPORT_VAULT': {
      const data = await storage.importVaultData(message.payload);
      return { ok: true, data };
    }

    default:
      return { ok: false, error: `Unknown message type: ${message.type}` };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then((response) => sendResponse(response))
    .catch((err) => sendResponse({ ok: false, error: err?.message || 'Internal error' }));
  return true;
});

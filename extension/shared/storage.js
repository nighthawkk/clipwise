/**
 * Typed storage wrapper around chrome.storage.local (with injectable adapter for Node tests).
 */

import { isSafeHttpUrl } from './domain.js';

export const STORAGE_KEYS = {
  SETTINGS: 'clipwise_settings',
  CACHE: 'clipwise_cache',
  SAVED: 'clipwise_saved',
  USER_CODES: 'clipwise_user_codes',
  VOTES: 'clipwise_votes',
  HISTORY: 'clipwise_history',
  MUTED: 'clipwise_muted'
};

export const DEFAULT_SETTINGS = {
  theme: 'system',
  region: 'auto',
  autoScan: true,
  showBadge: true,
  showCheckoutHelper: true,
  cacheTtlMinutes: 15,
  providers: {
    onPage: true,
    merchantDirect: true,
    slickdeals: true,
    desidime: true,
    reddit: true,
    catalog: true,
    userVault: true,
    customFeed: false
  },
  customFeedUrl: ''
};

export function createMemoryStorageAdapter(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    async get(keys) {
      if (typeof keys === 'string') {
        return store.has(keys) ? { [keys]: structuredClone(store.get(keys)) } : {};
      }
      if (Array.isArray(keys)) {
        const res = {};
        for (const k of keys) {
          if (store.has(k)) res[k] = structuredClone(store.get(k));
        }
        return res;
      }
      const res = {};
      for (const [k, v] of store.entries()) res[k] = structuredClone(v);
      return res;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) {
        store.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    }
  };
}

function getDefaultAdapter() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    return chrome.storage.local;
  }
  return createMemoryStorageAdapter();
}

export function createStorageClient(adapter = getDefaultAdapter()) {
  async function readKey(key, fallback) {
    const data = await adapter.get(key);
    return data && Object.prototype.hasOwnProperty.call(data, key) ? data[key] : fallback;
  }

  async function writeKey(key, value) {
    await adapter.set({ [key]: value });
    return value;
  }

  async function getSettings() {
    const saved = await readKey(STORAGE_KEYS.SETTINGS, {});
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      providers: {
        ...DEFAULT_SETTINGS.providers,
        ...(saved?.providers || {})
      }
    };
  }

  async function updateSettings(patch) {
    const current = await getSettings();
    const next = {
      ...current,
      ...patch,
      providers: {
        ...current.providers,
        ...(patch?.providers || {})
      }
    };
    if (!['system', 'light', 'dark'].includes(next.theme)) {
      next.theme = 'system';
    }
    if (!['auto', 'IN', 'GLOBAL'].includes(next.region)) {
      next.region = 'auto';
    }
    const ttl = Number(next.cacheTtlMinutes);
    next.cacheTtlMinutes = Number.isFinite(ttl) && ttl >= 1 && ttl <= 1440 ? ttl : 15;
    if (next.customFeedUrl && !isSafeHttpUrl(next.customFeedUrl)) {
      next.customFeedUrl = '';
    }
    return writeKey(STORAGE_KEYS.SETTINGS, next);
  }

  async function getCachedScan(domain, ttlMinutes) {
    if (!domain) return null;
    const cache = await readKey(STORAGE_KEYS.CACHE, {});
    const entry = cache[domain.toLowerCase()];
    if (!entry || !entry.cachedAt) return null;
    const ttlMs = (ttlMinutes ?? 15) * 60 * 1000;
    if (Date.now() - entry.cachedAt > ttlMs) {
      return null;
    }
    return entry.data;
  }

  async function setCachedScan(domain, data) {
    if (!domain) return;
    const key = domain.toLowerCase();
    const cache = await readKey(STORAGE_KEYS.CACHE, {});
    cache[key] = {
      cachedAt: Date.now(),
      data
    };
    // Keep at most 40 cached domains to stay comfortably within storage limits
    const entries = Object.entries(cache).sort((a, b) => (b[1]?.cachedAt || 0) - (a[1]?.cachedAt || 0));
    const trimmed = Object.fromEntries(entries.slice(0, 40));
    await writeKey(STORAGE_KEYS.CACHE, trimmed);
  }

  async function clearCache() {
    await writeKey(STORAGE_KEYS.CACHE, {});
  }

  async function pruneExpiredCache(ttlMinutes = 15) {
    const cache = await readKey(STORAGE_KEYS.CACHE, {});
    const ttlMs = ttlMinutes * 60 * 1000;
    const now = Date.now();
    const kept = {};
    for (const [k, entry] of Object.entries(cache)) {
      if (entry && entry.cachedAt && now - entry.cachedAt <= ttlMs) {
        kept[k] = entry;
      }
    }
    await writeKey(STORAGE_KEYS.CACHE, kept);
  }

  async function getSavedOffers() {
    const list = await readKey(STORAGE_KEYS.SAVED, []);
    return Array.isArray(list) ? list : [];
  }

  async function toggleSavedOffer(offer) {
    if (!offer || !offer.id) return { saved: false, items: await getSavedOffers() };
    const list = await getSavedOffers();
    const idx = list.findIndex((item) => item.id === offer.id);
    let saved = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      saved = false;
    } else {
      list.unshift({
        ...offer,
        isSaved: true,
        savedAt: Date.now()
      });
      saved = true;
    }
    await writeKey(STORAGE_KEYS.SAVED, list.slice(0, 250));
    return { saved, items: list };
  }

  async function removeSavedOffer(offerId) {
    const list = await getSavedOffers();
    const next = list.filter((item) => item.id !== offerId);
    await writeKey(STORAGE_KEYS.SAVED, next);
    return next;
  }

  async function getUserCodes(domain = null) {
    const list = await readKey(STORAGE_KEYS.USER_CODES, []);
    const clean = Array.isArray(list) ? list : [];
    if (!domain) return clean;
    const target = domain.toLowerCase();
    return clean.filter((item) => (item.domain || '').toLowerCase() === target);
  }

  async function addUserCode({ domain, code, title, description }) {
    const cleanDomain = String(domain || '').trim().toLowerCase().replace(/^www\./, '');
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanDomain || !cleanCode) {
      throw new Error('Domain and promo code are required.');
    }
    const list = await getUserCodes();
    const id = `user:${cleanDomain}:${cleanCode}`;
    const entry = {
      id,
      domain: cleanDomain,
      type: 'code',
      code: cleanCode,
      title: String(title || `Custom code ${cleanCode}`).trim(),
      description: String(description || 'Added to your personal Clipwise vault').trim(),
      source: 'user_vault',
      createdAt: Date.now()
    };
    const filtered = list.filter((item) => item.id !== id);
    filtered.unshift(entry);
    await writeKey(STORAGE_KEYS.USER_CODES, filtered.slice(0, 250));
    return entry;
  }

  async function deleteUserCode(id) {
    const list = await getUserCodes();
    const next = list.filter((item) => item.id !== id);
    await writeKey(STORAGE_KEYS.USER_CODES, next);
    return next;
  }

  async function getVotes() {
    const votes = await readKey(STORAGE_KEYS.VOTES, {});
    return votes && typeof votes === 'object' ? votes : {};
  }

  async function recordVote(offerId, voteType) {
    if (!offerId || (voteType !== 'worked' && voteType !== 'failed')) {
      return getVotes();
    }
    const votes = await getVotes();
    const current = votes[offerId] || { worked: 0, failed: 0, userVote: null };

    if (current.userVote === voteType) {
      // Toggle off vote
      current[voteType] = Math.max(0, (current[voteType] || 1) - 1);
      current.userVote = null;
    } else {
      if (current.userVote) {
        current[current.userVote] = Math.max(0, (current[current.userVote] || 1) - 1);
      }
      current[voteType] = (current[voteType] || 0) + 1;
      current.userVote = voteType;
    }

    votes[offerId] = current;
    await writeKey(STORAGE_KEYS.VOTES, votes);
    return votes;
  }

  async function getSearchHistory() {
    const list = await readKey(STORAGE_KEYS.HISTORY, []);
    return Array.isArray(list) ? list : [];
  }

  async function addSearchHistory({ domain, brandName }) {
    if (!domain) return [];
    const list = await getSearchHistory();
    const filtered = list.filter((item) => item.domain !== domain);
    filtered.unshift({
      domain,
      brandName: brandName || domain,
      searchedAt: Date.now()
    });
    const trimmed = filtered.slice(0, 10);
    await writeKey(STORAGE_KEYS.HISTORY, trimmed);
    return trimmed;
  }

  async function getMutedDomains() {
    const list = await readKey(STORAGE_KEYS.MUTED, []);
    return Array.isArray(list) ? list : [];
  }

  async function toggleMutedDomain(domain, forceMute = null) {
    const clean = String(domain || '').trim().toLowerCase().replace(/^www\./, '');
    if (!clean) return { muted: false, list: await getMutedDomains() };
    const list = await getMutedDomains();
    const exists = list.includes(clean);
    const shouldMute = forceMute === null ? !exists : Boolean(forceMute);

    let next;
    if (shouldMute && !exists) {
      next = [clean, ...list];
    } else if (!shouldMute && exists) {
      next = list.filter((d) => d !== clean);
    } else {
      next = list;
    }
    await writeKey(STORAGE_KEYS.MUTED, next);
    return { muted: shouldMute, list: next };
  }

  async function exportVaultData() {
    const [savedOffers, userCodes, mutedDomains, settings] = await Promise.all([
      getSavedOffers(),
      getUserCodes(),
      getMutedDomains(),
      getSettings()
    ]);
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      savedOffers,
      userCodes,
      mutedDomains,
      settings
    };
  }

  async function importVaultData(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid Clipwise vault JSON.');
    }
    if (Array.isArray(payload.savedOffers)) {
      const existing = await getSavedOffers();
      const map = new Map(existing.map((o) => [o.id, o]));
      for (const item of payload.savedOffers) {
        if (item && item.id && item.title) {
          map.set(item.id, { ...item, isSaved: true });
        }
      }
      await writeKey(STORAGE_KEYS.SAVED, Array.from(map.values()).slice(0, 250));
    }
    if (Array.isArray(payload.userCodes)) {
      const existing = await getUserCodes();
      const map = new Map(existing.map((c) => [c.id, c]));
      for (const item of payload.userCodes) {
        if (item && item.domain && item.code) {
          const id = `user:${String(item.domain).toLowerCase()}:${String(item.code).toUpperCase()}`;
          map.set(id, {
            ...item,
            id,
            domain: String(item.domain).toLowerCase(),
            code: String(item.code).toUpperCase(),
            type: 'code',
            source: 'user_vault'
          });
        }
      }
      await writeKey(STORAGE_KEYS.USER_CODES, Array.from(map.values()).slice(0, 250));
    }
    if (Array.isArray(payload.mutedDomains)) {
      const existing = new Set(await getMutedDomains());
      for (const dom of payload.mutedDomains) {
        if (typeof dom === 'string' && dom.trim()) {
          existing.add(dom.trim().toLowerCase());
        }
      }
      await writeKey(STORAGE_KEYS.MUTED, Array.from(existing));
    }
    return exportVaultData();
  }

  return {
    getSettings,
    updateSettings,
    getCachedScan,
    setCachedScan,
    clearCache,
    pruneExpiredCache,
    getSavedOffers,
    toggleSavedOffer,
    removeSavedOffer,
    getUserCodes,
    addUserCode,
    deleteUserCode,
    getVotes,
    recordVote,
    getSearchHistory,
    addSearchHistory,
    getMutedDomains,
    toggleMutedDomain,
    exportVaultData,
    importVaultData
  };
}

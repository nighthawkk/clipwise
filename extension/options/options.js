import { isSafeHttpUrl, normalizeSiteInput } from '../shared/domain.js';

const els = {
  themeSelect: document.getElementById('theme-select'),
  regionSelect: document.getElementById('region-select'),
  toggleAutoscan: document.getElementById('toggle-autoscan'),
  toggleBadge: document.getElementById('toggle-badge'),
  toggleCheckoutHelper: document.getElementById('toggle-checkout-helper'),
  cacheTtlSelect: document.getElementById('cache-ttl-select'),
  clearCacheBtn: document.getElementById('clear-cache-btn'),
  provOnpage: document.getElementById('prov-onpage'),
  provMerchant: document.getElementById('prov-merchant'),
  provSlickdeals: document.getElementById('prov-slickdeals'),
  provDesidime: document.getElementById('prov-desidime'),
  provReddit: document.getElementById('prov-reddit'),
  provCatalog: document.getElementById('prov-catalog'),
  provVault: document.getElementById('prov-vault'),
  provCustomfeed: document.getElementById('prov-customfeed'),
  customFeedForm: document.getElementById('custom-feed-form'),
  customFeedUrl: document.getElementById('custom-feed-url'),
  exportVaultBtn: document.getElementById('export-vault-btn'),
  importVaultInput: document.getElementById('import-vault-input'),
  vaultAddForm: document.getElementById('vault-add-form'),
  vaultDomainInput: document.getElementById('vault-domain-input'),
  vaultCodeInput: document.getElementById('vault-code-input'),
  vaultTitleInput: document.getElementById('vault-title-input'),
  vaultSearchInput: document.getElementById('vault-search-input'),
  vaultCountLabel: document.getElementById('vault-count-label'),
  vaultList: document.getElementById('vault-list'),
  muteDomainForm: document.getElementById('mute-domain-form'),
  muteDomainInput: document.getElementById('mute-domain-input'),
  mutedList: document.getElementById('muted-list'),
  optionsToast: document.getElementById('options-toast')
};

let state = {
  settings: null,
  savedOffers: [],
  userCodes: [],
  mutedDomains: [],
  toastTimer: null
};

async function sendRuntime(message) {
  return chrome.runtime.sendMessage(message);
}

function showToast(text) {
  clearTimeout(state.toastTimer);
  els.optionsToast.textContent = text;
  els.optionsToast.classList.remove('hidden');
  state.toastTimer = setTimeout(() => {
    els.optionsToast.classList.add('hidden');
  }, 2400);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'system');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function populateSettingsUI(settings) {
  if (!settings) return;
  applyTheme(settings.theme);
  els.themeSelect.value = settings.theme || 'system';
  els.regionSelect.value = settings.region || 'auto';
  els.toggleAutoscan.checked = Boolean(settings.autoScan);
  els.toggleBadge.checked = Boolean(settings.showBadge);
  els.toggleCheckoutHelper.checked = Boolean(settings.showCheckoutHelper);
  els.cacheTtlSelect.value = String(settings.cacheTtlMinutes || 15);

  const p = settings.providers || {};
  els.provOnpage.checked = p.onPage !== false;
  els.provMerchant.checked = p.merchantDirect !== false;
  els.provSlickdeals.checked = p.slickdeals !== false;
  els.provDesidime.checked = p.desidime !== false;
  els.provReddit.checked = p.reddit !== false;
  els.provCatalog.checked = p.catalog !== false;
  els.provVault.checked = p.userVault !== false;
  els.provCustomfeed.checked = Boolean(p.customFeed);
  els.customFeedUrl.value = settings.customFeedUrl || '';
}

function renderVaultList() {
  const q = els.vaultSearchInput.value.trim().toLowerCase();
  const combined = [
    ...state.userCodes.map((c) => ({ ...c, _kind: 'user' })),
    ...state.savedOffers.map((s) => ({ ...s, _kind: 'saved' }))
  ];

  const filtered = combined.filter((item) => {
    if (!q) return true;
    const text = `${item.domain || ''} ${item.code || ''} ${item.title || ''} ${item.description || ''}`.toLowerCase();
    return text.includes(q);
  });

  els.vaultCountLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;
  els.vaultList.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-inline';
    empty.textContent = q
      ? 'No saved offers or custom codes match your filter.'
      : 'Your vault is empty. Bookmark deals in the popup or add custom codes above.';
    els.vaultList.appendChild(empty);
    return;
  }

  for (const item of filtered) {
    const row = document.createElement('div');
    row.className = 'vault-item';

    const main = document.createElement('div');
    main.className = 'vault-item-main';

    const top = document.createElement('div');
    top.className = 'vault-item-top';

    const domTag = document.createElement('span');
    domTag.className = 'vault-domain-tag';
    domTag.textContent = item.domain || 'general';
    top.appendChild(domTag);

    const kindTag = document.createElement('span');
    kindTag.className = 'vault-domain-tag';
    kindTag.textContent = item._kind === 'user' ? 'Custom Code' : 'Bookmarked';
    top.appendChild(kindTag);

    if (item.code) {
      const codeChip = document.createElement('span');
      codeChip.className = 'vault-code-chip';
      codeChip.textContent = item.code;
      top.appendChild(codeChip);
    }

    const title = document.createElement('div');
    title.className = 'vault-item-title';
    title.textContent = item.title || item.code || 'Saved Offer';

    main.appendChild(top);
    main.appendChild(title);

    const actions = document.createElement('div');
    actions.className = 'vault-item-actions';

    if (item.code) {
      const copyBtn = document.createElement('button');
      copyBtn.className = 'btn-outline';
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        if (await copyText(item.code)) {
          showToast(`Copied ${item.code}`);
        }
      });
      actions.appendChild(copyBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-danger-sm';
    delBtn.type = 'button';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', async () => {
      if (item._kind === 'user') {
        const resp = await sendRuntime({ type: 'DELETE_USER_CODE', id: item.id });
        if (resp?.ok) state.userCodes = resp.userCodes || [];
      } else {
        const resp = await sendRuntime({ type: 'REMOVE_SAVED_OFFER', offerId: item.id });
        if (resp?.ok) state.savedOffers = resp.savedOffers || [];
      }
      renderVaultList();
      showToast('Removed from vault');
    });
    actions.appendChild(delBtn);

    row.appendChild(main);
    row.appendChild(actions);
    els.vaultList.appendChild(row);
  }
}

function renderMutedList() {
  els.mutedList.replaceChildren();
  if (state.mutedDomains.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-inline';
    empty.textContent = 'No muted sites. Clipwise is active on all standard websites.';
    els.mutedList.appendChild(empty);
    return;
  }

  for (const domain of state.mutedDomains) {
    const chip = document.createElement('div');
    chip.className = 'muted-chip';

    const label = document.createElement('span');
    label.textContent = domain;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'muted-remove-btn';
    removeBtn.type = 'button';
    removeBtn.setAttribute('aria-label', `Unmute ${domain}`);
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', async () => {
      const resp = await sendRuntime({
        type: 'TOGGLE_MUTED_DOMAIN',
        domain,
        forceMute: false
      });
      if (resp?.ok) {
        state.mutedDomains = resp.list || [];
        renderMutedList();
        showToast(`Unmuted ${domain}`);
      }
    });

    chip.appendChild(label);
    chip.appendChild(removeBtn);
    els.mutedList.appendChild(chip);
  }
}

async function saveSettingsPatch(patch) {
  const resp = await sendRuntime({ type: 'UPDATE_SETTINGS', patch });
  if (resp?.ok) {
    state.settings = resp.settings;
    populateSettingsUI(state.settings);
    showToast('Settings saved');
  }
}

function bindSidebarNav() {
  const links = document.querySelectorAll('.nav-link');
  links.forEach((link) => {
    link.addEventListener('click', () => {
      links.forEach((l) => l.classList.remove('active'));
      link.classList.add('active');
    });
  });
}

function bindEvents() {
  bindSidebarNav();

  els.themeSelect.addEventListener('change', () => {
    saveSettingsPatch({ theme: els.themeSelect.value });
  });

  els.regionSelect.addEventListener('change', () => {
    saveSettingsPatch({ region: els.regionSelect.value });
  });

  els.toggleAutoscan.addEventListener('change', () => {
    saveSettingsPatch({ autoScan: els.toggleAutoscan.checked });
  });

  els.toggleBadge.addEventListener('change', () => {
    saveSettingsPatch({ showBadge: els.toggleBadge.checked });
  });

  els.toggleCheckoutHelper.addEventListener('change', () => {
    saveSettingsPatch({ showCheckoutHelper: els.toggleCheckoutHelper.checked });
  });

  els.cacheTtlSelect.addEventListener('change', () => {
    saveSettingsPatch({ cacheTtlMinutes: Number.parseInt(els.cacheTtlSelect.value, 10) });
  });

  els.clearCacheBtn.addEventListener('click', async () => {
    await sendRuntime({ type: 'CLEAR_CACHE' });
    showToast('Scan cache cleared');
  });

  const providerCheckboxes = [
    [els.provOnpage, 'onPage'],
    [els.provMerchant, 'merchantDirect'],
    [els.provSlickdeals, 'slickdeals'],
    [els.provDesidime, 'desidime'],
    [els.provReddit, 'reddit'],
    [els.provCatalog, 'catalog'],
    [els.provVault, 'userVault'],
    [els.provCustomfeed, 'customFeed']
  ];

  for (const [checkbox, key] of providerCheckboxes) {
    checkbox.addEventListener('change', () => {
      saveSettingsPatch({ providers: { [key]: checkbox.checked } });
    });
  }

  els.customFeedForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const url = els.customFeedUrl.value.trim();
    if (url && !isSafeHttpUrl(url)) {
      showToast('Enter a valid https:// or http:// feed URL');
      return;
    }
    await saveSettingsPatch({
      customFeedUrl: url,
      providers: { customFeed: Boolean(url) }
    });
  });

  els.vaultAddForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const parsed = normalizeSiteInput(els.vaultDomainInput.value);
    const domain = parsed.valid ? parsed.domain : els.vaultDomainInput.value.trim().toLowerCase();
    const code = els.vaultCodeInput.value.trim().toUpperCase();
    const title = els.vaultTitleInput.value.trim();

    if (!domain || !code) return;
    const resp = await sendRuntime({
      type: 'ADD_USER_CODE',
      payload: { domain, code, title }
    });
    if (resp?.ok) {
      els.vaultDomainInput.value = '';
      els.vaultCodeInput.value = '';
      els.vaultTitleInput.value = '';
      const vaultResp = await sendRuntime({ type: 'GET_SAVED_OFFERS' });
      if (vaultResp?.ok) {
        state.savedOffers = vaultResp.savedOffers || [];
        state.userCodes = vaultResp.userCodes || [];
      }
      renderVaultList();
      showToast(`Added ${code} for ${domain}`);
    }
  });

  els.vaultSearchInput.addEventListener('input', renderVaultList);

  els.exportVaultBtn.addEventListener('click', async () => {
    const resp = await sendRuntime({ type: 'EXPORT_VAULT' });
    if (!resp?.ok) return;
    const blob = new Blob([JSON.stringify(resp.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clipwise-vault-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported vault JSON');
  });

  els.importVaultInput.addEventListener('change', async () => {
    const file = els.importVaultInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const resp = await sendRuntime({ type: 'IMPORT_VAULT', payload });
      if (resp?.ok && resp.data) {
        state.savedOffers = resp.data.savedOffers || [];
        state.userCodes = resp.data.userCodes || [];
        state.mutedDomains = resp.data.mutedDomains || [];
        renderVaultList();
        renderMutedList();
        showToast('Imported vault data');
      } else {
        showToast(resp?.error || 'Import failed');
      }
    } catch {
      showToast('Invalid JSON file');
    } finally {
      els.importVaultInput.value = '';
    }
  });

  els.muteDomainForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const parsed = normalizeSiteInput(els.muteDomainInput.value);
    const domain = parsed.valid ? parsed.domain : els.muteDomainInput.value.trim().toLowerCase();
    if (!domain) return;

    const resp = await sendRuntime({
      type: 'TOGGLE_MUTED_DOMAIN',
      domain,
      forceMute: true
    });
    if (resp?.ok) {
      els.muteDomainInput.value = '';
      state.mutedDomains = resp.list || [];
      renderMutedList();
      showToast(`Muted ${domain}`);
    }
  });
}

async function init() {
  bindEvents();
  const [settingsResp, vaultResp] = await Promise.all([
    sendRuntime({ type: 'GET_SETTINGS' }),
    sendRuntime({ type: 'GET_SAVED_OFFERS' })
  ]);

  if (settingsResp?.ok) {
    state.settings = settingsResp.settings;
    state.mutedDomains = settingsResp.mutedDomains || [];
    populateSettingsUI(state.settings);
    renderMutedList();
  }

  if (vaultResp?.ok) {
    state.savedOffers = vaultResp.savedOffers || [];
    state.userCodes = vaultResp.userCodes || [];
    renderVaultList();
  }
}

init();

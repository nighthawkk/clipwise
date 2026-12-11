import { searchCatalogStores } from '../shared/store-catalog.js';
import { normalizeSiteInput, isSafeHttpUrl } from '../shared/domain.js';
import { getSourceLabel } from '../shared/offer-parser.js';

const els = {
  targetSubtitle: document.getElementById('target-subtitle'),
  toggleAddCodeBtn: document.getElementById('toggle-add-code-btn'),
  refreshScanBtn: document.getElementById('refresh-scan-btn'),
  openOptionsBtn: document.getElementById('open-options-btn'),
  siteSearchForm: document.getElementById('site-search-form'),
  siteSearchInput: document.getElementById('site-search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  autocompleteList: document.getElementById('autocomplete-list'),
  contextSwitcher: document.getElementById('context-switcher'),
  contextSwitcherLabel: document.getElementById('context-switcher-label'),
  backToTabBtn: document.getElementById('back-to-tab-btn'),
  addCodeDrawer: document.getElementById('add-code-drawer'),
  addCodeForm: document.getElementById('add-code-form'),
  addCodeDomain: document.getElementById('add-code-domain'),
  closeAddCodeBtn: document.getElementById('close-add-code-btn'),
  customCodeInput: document.getElementById('custom-code-input'),
  customTitleInput: document.getElementById('custom-title-input'),
  customNotesInput: document.getElementById('custom-notes-input'),
  checkoutStrip: document.getElementById('checkout-strip'),
  checkoutStripText: document.getElementById('checkout-strip-text'),
  popupAutotestBtn: document.getElementById('popup-autotest-btn'),
  controlsBar: document.getElementById('controls-bar'),
  countAll: document.getElementById('count-all'),
  countCodes: document.getElementById('count-codes'),
  countDeals: document.getElementById('count-deals'),
  countSaved: document.getElementById('count-saved'),
  sourcesToggleBtn: document.getElementById('sources-toggle-btn'),
  sourcesSummaryText: document.getElementById('sources-summary-text'),
  sourcesPanel: document.getElementById('sources-panel'),
  sortSelect: document.getElementById('sort-select'),
  mainContent: document.getElementById('main-content'),
  toastBanner: document.getElementById('toast-banner')
};

const QUICK_POPULAR_SITES_GLOBAL = [
  'amazon.in',
  'flipkart.com',
  'myntra.com',
  'nike.com',
  'sephora.com',
  'target.com'
];

const QUICK_POPULAR_SITES_IN = [
  'amazon.in',
  'flipkart.com',
  'myntra.com',
  'ajio.com',
  'nykaa.com',
  'croma.com'
];

let state = {
  activeTab: null,
  activeTabDomain: '',
  settings: null,
  history: [],
  savedOffers: [],
  scanResult: null,
  filter: 'all',
  sort: 'best',
  loading: false,
  autocompleteItems: [],
  autocompleteIndex: -1,
  expandedDetails: new Set(),
  toastTimer: null
};

async function sendRuntime(message) {
  return chrome.runtime.sendMessage(message);
}

function showToast(text) {
  clearTimeout(state.toastTimer);
  els.toastBanner.textContent = text;
  els.toastBanner.classList.remove('hidden');
  state.toastTimer = setTimeout(() => {
    els.toastBanner.classList.add('hidden');
  }, 2400);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'system');
}

function formatAge(ts) {
  if (!ts) return 'just now';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'just now';
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  return `${hrs}h ago`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

function renderLoadingSkeletons() {
  els.mainContent.replaceChildren();
  for (let i = 0; i < 3; i += 1) {
    const sk = document.createElement('div');
    sk.className = 'skeleton-card';
    els.mainContent.appendChild(sk);
  }
}

function renderWelcomeState(reasonText = '') {
  els.controlsBar.classList.add('hidden');
  els.checkoutStrip.classList.add('hidden');
  els.contextSwitcher.classList.add('hidden');
  els.targetSubtitle.textContent = 'Search any store or website';
  els.addCodeDomain.textContent = 'a store';

  const card = document.createElement('div');
  card.className = 'state-card';

  const title = document.createElement('h2');
  title.className = 'state-title';
  title.textContent = reasonText || 'Find coupons for any website';

  const desc = document.createElement('p');
  desc.className = 'state-desc';
  desc.textContent = 'Open any store tab or enter a website URL or brand name above to discover promo codes and official offers.';

  const chipsWrap = document.createElement('div');
  chipsWrap.className = 'quick-chips';

  const defaults = state.settings?.region === 'IN' ? QUICK_POPULAR_SITES_IN : QUICK_POPULAR_SITES_GLOBAL;
  const candidates = state.history.length > 0
    ? state.history.slice(0, 6).map((h) => h.domain)
    : defaults;

  for (const dom of candidates) {
    const btn = document.createElement('button');
    btn.className = 'quick-chip';
    btn.type = 'button';
    btn.textContent = dom;
    btn.addEventListener('click', () => {
      els.siteSearchInput.value = dom;
      updateClearBtn();
      runSiteSearch(dom);
    });
    chipsWrap.appendChild(btn);
  }

  card.appendChild(title);
  card.appendChild(desc);
  card.appendChild(chipsWrap);
  els.mainContent.replaceChildren(card);
}

function getDisplayedOffers() {
  if (state.filter === 'saved') {
    const list = [...state.savedOffers];
    return sortOffers(list);
  }

  const offers = [...(state.scanResult?.offers || [])];
  const filtered = offers.filter((o) => {
    if (state.filter === 'code') return o.type === 'code';
    if (state.filter === 'deal') return o.type === 'deal';
    return true;
  });

  return sortOffers(filtered);
}

function sortOffers(list) {
  const copy = [...list];
  if (state.sort === 'discount') {
    copy.sort((a, b) => (b.discountValue || 0) - (a.discountValue || 0) || b.confidence - a.confidence);
  } else if (state.sort === 'newest') {
    copy.sort((a, b) => (Date.parse(b.publishedAt || 0) || 0) - (Date.parse(a.publishedAt || 0) || 0));
  } else if (state.sort === 'worked') {
    copy.sort((a, b) => ((b.workedCount || 0) - (b.failedCount || 0)) - ((a.workedCount || 0) - (a.failedCount || 0)) || b.confidence - a.confidence);
  }
  return copy;
}

function renderSourcesPanel(providers = []) {
  els.sourcesPanel.replaceChildren();
  for (const p of providers) {
    const row = document.createElement('div');
    row.className = 'source-diag-row';

    const label = document.createElement('span');
    label.textContent = p.label;

    const badge = document.createElement('span');
    badge.className = `source-diag-badge ${p.status}`;
    if (p.status === 'ok') {
      badge.textContent = `${p.count} found`;
    } else if (p.status === 'empty') {
      badge.textContent = '0 found';
    } else if (p.status === 'unavailable' || p.status === 'timeout') {
      badge.textContent = 'unavailable';
    } else if (p.status === 'disabled') {
      badge.textContent = 'off';
    } else {
      badge.textContent = 'skipped';
    }

    row.appendChild(label);
    row.appendChild(badge);
    els.sourcesPanel.appendChild(row);
  }

  const activeCount = providers.filter((p) => p.status === 'ok' || p.status === 'empty').length;
  const ageText = formatAge(state.scanResult?.scannedAt);
  els.sourcesSummaryText.textContent = `${activeCount} sources · ${ageText}`;
}

function buildConditionChips(offer) {
  const chips = [];
  const cond = offer.conditions || {};
  if (cond.bankOffer) chips.push(cond.bankOffer);
  if (cond.minSpend) chips.push(`Min ${cond.minSpend}`);
  if (cond.expiryText) chips.push(`Ends ${cond.expiryText}`);
  if (cond.firstOrderOnly) chips.push('New customers');
  if (cond.studentOnly) chips.push('Student');
  if (cond.appOnly) chips.push('App only');
  return chips;
}

function createBookmarkIcon(filled) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', filled ? 'currentColor' : 'none');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M4.2 2.5H11.8C12.35 2.5 12.8 2.95 12.8 3.5V13.5L8 10.7L3.2 13.5V3.5C3.2 2.95 3.65 2.5 4.2 2.5Z');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.45');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

function createTicketCard(offer, showApply) {
  const card = document.createElement('article');
  card.className = `ticket-card ${offer.type === 'code' ? 'is-code' : 'is-deal'}`;
  card.dataset.offerId = offer.id;

  // Left Stub
  const stub = document.createElement('div');
  stub.className = 'ticket-stub';

  const stubBadge = document.createElement('div');
  stubBadge.className = 'stub-badge';
  stubBadge.textContent = offer.badge || (offer.type === 'code' ? 'Code' : 'Deal');

  const stubKind = document.createElement('div');
  stubKind.className = 'stub-kind';
  stubKind.textContent = offer.type === 'code' ? 'CODE' : 'OFFER';

  stub.appendChild(stubBadge);
  stub.appendChild(stubKind);

  // Right Body
  const body = document.createElement('div');
  body.className = 'ticket-body';

  // Top row (Title + Save)
  const top = document.createElement('div');
  top.className = 'ticket-top';

  const title = document.createElement('h3');
  title.className = 'ticket-title';
  title.textContent = offer.title;

  const saveBtn = document.createElement('button');
  saveBtn.className = `save-btn ${offer.isSaved ? 'saved' : ''}`;
  saveBtn.type = 'button';
  saveBtn.title = offer.isSaved ? 'Remove from Saved' : 'Save offer';
  saveBtn.setAttribute('aria-label', offer.isSaved ? 'Remove from Saved' : 'Save offer');
  saveBtn.appendChild(createBookmarkIcon(Boolean(offer.isSaved)));
  saveBtn.addEventListener('click', () => handleToggleSave(offer));

  top.appendChild(title);
  top.appendChild(saveBtn);
  body.appendChild(top);

  // Meta Chips Row
  const meta = document.createElement('div');
  meta.className = 'ticket-meta';

  if (state.filter === 'saved' && offer.domain) {
    const domChip = document.createElement('span');
    domChip.className = 'meta-chip';
    domChip.textContent = offer.domain;
    meta.appendChild(domChip);
  }

  const sourceChip = document.createElement('span');
  sourceChip.className = 'meta-chip';
  sourceChip.textContent = offer.sourceLabel || getSourceLabel(offer.primarySource);
  meta.appendChild(sourceChip);

  if (offer.confidence) {
    const confChip = document.createElement('span');
    confChip.className = 'meta-chip confidence';
    confChip.textContent = `${offer.confidence}% match`;
    meta.appendChild(confChip);
  }

  for (const condText of buildConditionChips(offer).slice(0, 2)) {
    const condChip = document.createElement('span');
    condChip.className = 'meta-chip';
    condChip.textContent = condText;
    meta.appendChild(condChip);
  }

  body.appendChild(meta);

  // Action Row
  if (offer.type === 'code' && offer.code) {
    const codeRow = document.createElement('div');
    codeRow.className = 'ticket-code-row';

    const pill = document.createElement('div');
    pill.className = 'code-pill';
    pill.textContent = offer.code;
    pill.title = offer.code;

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-copy';
    copyBtn.type = 'button';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(offer.code);
      if (ok) {
        copyBtn.textContent = '✓ Copied';
        copyBtn.classList.add('copied');
        showToast(`Copied ${offer.code} to clipboard`);
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
          copyBtn.classList.remove('copied');
        }, 1600);
      }
    });

    codeRow.appendChild(pill);
    codeRow.appendChild(copyBtn);

    if (showApply) {
      const applyBtn = document.createElement('button');
      applyBtn.className = 'btn-apply';
      applyBtn.type = 'button';
      applyBtn.textContent = 'Apply';
      applyBtn.addEventListener('click', async () => {
        applyBtn.disabled = true;
        applyBtn.textContent = '…';
        try {
          const resp = await chrome.tabs.sendMessage(state.activeTab.id, {
            type: 'APPLY_CODE',
            code: offer.code
          });
          if (resp?.ok && resp.result?.applied) {
            applyBtn.textContent = 'Applied ✓';
            const r = resp.result;
            showToast(r.savings > 0 ? `Applied ${offer.code} · saved ${r.currency}${r.savings.toFixed(2)}` : `Applied ${offer.code}`);
          } else {
            applyBtn.textContent = 'Apply';
            showToast(resp?.result?.message || 'Code not accepted on page');
          }
        } catch {
          applyBtn.textContent = 'Apply';
          showToast('Could not access checkout input');
        }
        applyBtn.disabled = false;
      });
      codeRow.appendChild(applyBtn);
    }

    body.appendChild(codeRow);
  } else if (isSafeHttpUrl(offer.url)) {
    const dealRow = document.createElement('div');
    dealRow.className = 'ticket-code-row';

    const openBtn = document.createElement('button');
    openBtn.className = 'btn-open-deal';
    openBtn.type = 'button';
    openBtn.textContent = 'Open Offer ↗';
    openBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: offer.url });
    });

    dealRow.appendChild(openBtn);
    body.appendChild(dealRow);
  }

  // Footer Votes + Details
  const footer = document.createElement('div');
  footer.className = 'ticket-footer';

  const votes = document.createElement('div');
  votes.className = 'vote-group';

  const workedBtn = document.createElement('button');
  workedBtn.className = `vote-btn ${offer.userVote === 'worked' ? 'active-worked' : ''}`;
  workedBtn.type = 'button';
  workedBtn.title = 'Mark as worked';
  workedBtn.textContent = `👍 ${offer.workedCount || 0}`;
  workedBtn.addEventListener('click', () => handleVote(offer.id, 'worked'));

  const failedBtn = document.createElement('button');
  failedBtn.className = `vote-btn ${offer.userVote === 'failed' ? 'active-failed' : ''}`;
  failedBtn.type = 'button';
  failedBtn.title = 'Mark as expired or failed';
  failedBtn.textContent = `👎 ${offer.failedCount || 0}`;
  failedBtn.addEventListener('click', () => handleVote(offer.id, 'failed'));

  votes.appendChild(workedBtn);
  votes.appendChild(failedBtn);

  const isExpanded = state.expandedDetails.has(offer.id);
  const detailsBtn = document.createElement('button');
  detailsBtn.className = 'details-btn';
  detailsBtn.type = 'button';
  detailsBtn.textContent = isExpanded ? 'Hide details' : 'Details';
  detailsBtn.addEventListener('click', () => {
    if (state.expandedDetails.has(offer.id)) {
      state.expandedDetails.delete(offer.id);
    } else {
      state.expandedDetails.add(offer.id);
    }
    renderFeed();
  });

  footer.appendChild(votes);
  footer.appendChild(detailsBtn);
  body.appendChild(footer);

  if (isExpanded) {
    const detailsBox = document.createElement('div');
    detailsBox.className = 'ticket-details';

    if (offer.description) {
      const descP = document.createElement('div');
      descP.textContent = offer.description;
      detailsBox.appendChild(descP);
    }

    const sourcesText = (offer.sources || [offer.primarySource]).map(getSourceLabel).join(', ');
    const srcLine = document.createElement('div');
    srcLine.textContent = `Sources: ${sourcesText}`;
    detailsBox.appendChild(srcLine);

    if (isSafeHttpUrl(offer.url)) {
      const openLinkBtn = document.createElement('button');
      openLinkBtn.className = 'details-btn';
      openLinkBtn.type = 'button';
      openLinkBtn.style.textAlign = 'left';
      openLinkBtn.style.padding = '0';
      openLinkBtn.textContent = 'Visit source page ↗';
      openLinkBtn.addEventListener('click', () => chrome.tabs.create({ url: offer.url }));
      detailsBox.appendChild(openLinkBtn);
    }

    body.appendChild(detailsBox);
  }

  card.appendChild(stub);
  card.appendChild(body);
  return card;
}

function renderDealLinksSection(dealLinks = []) {
  if (!Array.isArray(dealLinks) || dealLinks.length === 0) return null;
  const sec = document.createElement('section');
  sec.className = 'deal-links-section';

  const heading = document.createElement('h3');
  heading.className = 'deal-links-heading';
  heading.textContent = 'Official Store Deal Pages';

  const list = document.createElement('div');
  list.className = 'deal-links-list';

  for (const link of dealLinks) {
    if (!isSafeHttpUrl(link.url)) continue;
    const btn = document.createElement('button');
    btn.className = 'deal-link-chip';
    btn.type = 'button';
    btn.textContent = `${link.title} ↗`;
    btn.addEventListener('click', () => chrome.tabs.create({ url: link.url }));
    list.appendChild(btn);
  }

  if (list.children.length === 0) return null;
  sec.appendChild(heading);
  sec.appendChild(list);
  return sec;
}

function renderFeed() {
  const result = state.scanResult;
  if (!result || !result.target?.valid) {
    renderWelcomeState();
    return;
  }

  els.controlsBar.classList.remove('hidden');

  const allOffers = result.offers || [];
  const codeOffers = allOffers.filter((o) => o.type === 'code');
  const dealOffers = allOffers.filter((o) => o.type === 'deal');

  els.countAll.textContent = String(allOffers.length);
  els.countCodes.textContent = String(codeOffers.length);
  els.countDeals.textContent = String(dealOffers.length);
  els.countSaved.textContent = String(state.savedOffers.length);

  // Header & context switcher
  const target = result.target;
  els.targetSubtitle.textContent =
    target.brandName && target.brandName.toLowerCase() !== target.domain.toLowerCase()
      ? `${target.brandName} · ${target.domain}`
      : target.domain;
  els.addCodeDomain.textContent = target.domain;

  if (!result.isCurrentTabTarget && state.activeTabDomain) {
    els.contextSwitcher.classList.remove('hidden');
    els.contextSwitcherLabel.textContent = `Viewing ${target.domain}`;
    els.backToTabBtn.textContent = `Back to ${state.activeTabDomain}`;
  } else {
    els.contextSwitcher.classList.add('hidden');
  }

  // Checkout action strip
  const showApply = Boolean(result.isCurrentTabTarget && result.checkoutDetected);
  if (showApply && codeOffers.length > 0) {
    els.checkoutStrip.classList.remove('hidden');
    els.checkoutStripText.textContent = `Promo box detected · ${codeOffers.length} ${codeOffers.length === 1 ? 'code' : 'codes'} ready`;
    els.popupAutotestBtn.textContent = `Auto-Test ${Math.min(10, codeOffers.length)} ${codeOffers.length === 1 ? 'Code' : 'Codes'}`;
  } else {
    els.checkoutStrip.classList.add('hidden');
  }

  // Update active tab button visuals
  document.querySelectorAll('.filter-tab').forEach((tabBtn) => {
    const active = tabBtn.dataset.filter === state.filter;
    tabBtn.classList.toggle('active', active);
    tabBtn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  renderSourcesPanel(result.providers || []);

  const displayed = getDisplayedOffers();
  els.mainContent.replaceChildren();

  if (displayed.length === 0) {
    const emptyCard = document.createElement('div');
    emptyCard.className = 'state-card';

    const title = document.createElement('h2');
    title.className = 'state-title';
    title.textContent =
      state.filter === 'saved'
        ? 'No saved offers yet'
        : state.filter === 'code'
          ? `No promo codes found for ${target.domain}`
          : `No active offers found yet for ${target.domain}`;

    const desc = document.createElement('p');
    desc.className = 'state-desc';
    desc.textContent =
      state.filter === 'saved'
        ? 'Click the bookmark icon on any code or deal to keep it in your personal vault.'
        : 'Checked on-page promos, official store pages, and live deal feeds. You can add a code you know or retry the live scan.';

    const actions = document.createElement('div');
    actions.className = 'state-actions';

    if (state.filter !== 'saved') {
      const addBtn = document.createElement('button');
      addBtn.className = 'btn-primary-sm';
      addBtn.type = 'button';
      addBtn.textContent = '+ Add a code';
      addBtn.addEventListener('click', () => toggleAddCodeDrawer(true));

      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn-secondary-sm';
      retryBtn.type = 'button';
      retryBtn.textContent = 'Retry live scan';
      retryBtn.addEventListener('click', () => runForceRefresh());

      actions.appendChild(addBtn);
      actions.appendChild(retryBtn);
    }

    emptyCard.appendChild(title);
    emptyCard.appendChild(desc);
    if (actions.children.length > 0) emptyCard.appendChild(actions);
    els.mainContent.appendChild(emptyCard);
  } else {
    for (const offer of displayed) {
      els.mainContent.appendChild(createTicketCard(offer, showApply));
    }
  }

  if (state.filter !== 'saved') {
    const dealsSection = renderDealLinksSection(result.dealLinks);
    if (dealsSection) {
      els.mainContent.appendChild(dealsSection);
    }
  }
}

async function refreshSavedOffers() {
  const resp = await sendRuntime({ type: 'GET_SAVED_OFFERS' });
  if (resp?.ok) {
    state.savedOffers = resp.savedOffers || [];
  }
}

async function scanCurrentTab(forceRefresh = false) {
  state.loading = true;
  els.refreshScanBtn.classList.add('spinning');
  renderLoadingSkeletons();

  try {
    const resp = await sendRuntime({
      type: 'SCAN_CURRENT_TAB',
      tabId: state.activeTab?.id || null,
      tabUrl: state.activeTab?.url || '',
      forceRefresh
    });
    await refreshSavedOffers();
    if (resp?.ok && resp.result) {
      state.scanResult = resp.result;
      if (!resp.result.target?.valid) {
        renderWelcomeState();
      } else {
        renderFeed();
      }
    } else {
      renderWelcomeState();
    }
  } catch {
    renderWelcomeState('Unable to reach background scanner');
  } finally {
    state.loading = false;
    els.refreshScanBtn.classList.remove('spinning');
  }
}

async function runSiteSearch(rawInput, forceRefresh = false) {
  const query = String(rawInput || '').trim();
  if (!query) return;

  hideAutocomplete();
  state.loading = true;
  els.refreshScanBtn.classList.add('spinning');
  renderLoadingSkeletons();

  try {
    const resp = await sendRuntime({
      type: 'SCAN_SITE',
      rawInput: query,
      forceRefresh
    });
    await refreshSavedOffers();
    if (resp?.ok && resp.result) {
      if (resp.history) state.history = resp.history;
      if (!resp.result.target?.valid) {
        renderWelcomeState('Enter a valid website domain or brand name');
      } else {
        state.scanResult = resp.result;
        if (state.filter === 'saved') state.filter = 'all';
        renderFeed();
      }
    }
  } catch {
    showToast('Scan failed — please try again');
  } finally {
    state.loading = false;
    els.refreshScanBtn.classList.remove('spinning');
  }
}

function runForceRefresh() {
  const currentTarget = state.scanResult?.target;
  if (currentTarget?.valid && !state.scanResult?.isCurrentTabTarget) {
    runSiteSearch(currentTarget.origin || currentTarget.url || currentTarget.domain, true);
  } else {
    scanCurrentTab(true);
  }
}

async function handleToggleSave(offer) {
  const resp = await sendRuntime({ type: 'TOGGLE_SAVE_OFFER', offer });
  if (resp?.ok) {
    state.savedOffers = resp.items || [];
    if (state.scanResult?.offers) {
      state.scanResult.offers = state.scanResult.offers.map((o) =>
        o.id === offer.id ? { ...o, isSaved: resp.saved } : o
      );
    }
    showToast(resp.saved ? 'Saved to your vault' : 'Removed from saved');
    renderFeed();
  }
}

async function handleVote(offerId, voteType) {
  const resp = await sendRuntime({ type: 'RECORD_VOTE', offerId, voteType });
  if (resp?.ok && resp.votes && state.scanResult?.offers) {
    const record = resp.votes[offerId] || { worked: 0, failed: 0, userVote: null };
    state.scanResult.offers = state.scanResult.offers.map((o) =>
      o.id === offerId
        ? {
            ...o,
            workedCount: record.worked || 0,
            failedCount: record.failed || 0,
            userVote: record.userVote || null
          }
        : o
    );
    renderFeed();
  }
}

function toggleAddCodeDrawer(forceState = null) {
  const shouldOpen = forceState === null
    ? els.addCodeDrawer.classList.contains('hidden')
    : Boolean(forceState);

  els.addCodeDrawer.classList.toggle('hidden', !shouldOpen);
  els.toggleAddCodeBtn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (shouldOpen) {
    els.customCodeInput.focus();
  }
}

function updateClearBtn() {
  const hasVal = Boolean(els.siteSearchInput.value.trim());
  els.clearSearchBtn.classList.toggle('hidden', !hasVal);
}

function hideAutocomplete() {
  els.autocompleteList.classList.add('hidden');
  state.autocompleteItems = [];
  state.autocompleteIndex = -1;
}

function renderAutocomplete(query) {
  const q = String(query || '').trim().toLowerCase();
  const matches = searchCatalogStores(q, 6);
  const recentMatches = state.history.filter(
    (h) => !q || h.domain.includes(q) || (h.brandName || '').toLowerCase().includes(q)
  ).slice(0, 3);

  const items = [];
  const seenDomains = new Set();

  for (const h of recentMatches) {
    seenDomains.add(h.domain);
    items.push({ domain: h.domain, name: h.brandName || h.domain, sub: 'Recent' });
  }
  for (const s of matches) {
    if (seenDomains.has(s.domain)) continue;
    seenDomains.add(s.domain);
    items.push({ domain: s.domain, name: s.name, sub: s.category });
  }

  state.autocompleteItems = items;
  state.autocompleteIndex = -1;

  if (items.length === 0) {
    hideAutocomplete();
    return;
  }

  els.autocompleteList.replaceChildren();
  items.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'autocomplete-item';
    btn.setAttribute('role', 'option');
    btn.dataset.index = String(idx);

    const left = document.createElement('span');
    left.textContent = `${item.name} (${item.domain})`;

    const right = document.createElement('span');
    right.className = 'autocomplete-item-sub';
    right.textContent = item.sub;

    btn.appendChild(left);
    btn.appendChild(right);
    btn.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      els.siteSearchInput.value = item.domain;
      updateClearBtn();
      runSiteSearch(item.domain);
    });
    els.autocompleteList.appendChild(btn);
  });

  els.autocompleteList.classList.remove('hidden');
}

function bindEvents() {
  els.openOptionsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  els.refreshScanBtn.addEventListener('click', () => {
    runForceRefresh();
  });

  els.toggleAddCodeBtn.addEventListener('click', () => {
    toggleAddCodeDrawer();
  });

  els.closeAddCodeBtn.addEventListener('click', () => {
    toggleAddCodeDrawer(false);
  });

  els.addCodeForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const domain = state.scanResult?.target?.domain || state.activeTabDomain;
    const code = els.customCodeInput.value.trim().toUpperCase();
    const title = els.customTitleInput.value.trim();
    const description = els.customNotesInput.value.trim();

    if (!domain) {
      showToast('Select or visit a store first');
      return;
    }
    if (!code) return;

    const resp = await sendRuntime({
      type: 'ADD_USER_CODE',
      payload: { domain, code, title, description }
    });
    if (resp?.ok) {
      els.customCodeInput.value = '';
      els.customTitleInput.value = '';
      els.customNotesInput.value = '';
      toggleAddCodeDrawer(false);
      showToast(`Saved ${code} for ${domain}`);
      runForceRefresh();
    } else {
      showToast(resp?.error || 'Could not save code');
    }
  });

  els.siteSearchForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const val = els.siteSearchInput.value.trim();
    if (!val) return;
    runSiteSearch(val);
  });

  els.siteSearchInput.addEventListener('input', () => {
    updateClearBtn();
    renderAutocomplete(els.siteSearchInput.value);
  });

  els.siteSearchInput.addEventListener('focus', () => {
    if (els.siteSearchInput.value.trim() || state.history.length > 0) {
      renderAutocomplete(els.siteSearchInput.value);
    }
  });

  els.siteSearchInput.addEventListener('blur', () => {
    setTimeout(hideAutocomplete, 140);
  });

  els.siteSearchInput.addEventListener('keydown', (ev) => {
    if (els.autocompleteList.classList.contains('hidden')) return;
    const max = state.autocompleteItems.length - 1;
    if (max < 0) return;

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      state.autocompleteIndex = Math.min(max, state.autocompleteIndex + 1);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      state.autocompleteIndex = Math.max(0, state.autocompleteIndex - 1);
    } else if (ev.key === 'Enter' && state.autocompleteIndex >= 0) {
      ev.preventDefault();
      const picked = state.autocompleteItems[state.autocompleteIndex];
      if (picked) {
        els.siteSearchInput.value = picked.domain;
        updateClearBtn();
        runSiteSearch(picked.domain);
      }
      return;
    } else if (ev.key === 'Escape') {
      hideAutocomplete();
      return;
    }

    els.autocompleteList.querySelectorAll('.autocomplete-item').forEach((el, idx) => {
      el.classList.toggle('active', idx === state.autocompleteIndex);
    });
  });

  els.clearSearchBtn.addEventListener('click', () => {
    els.siteSearchInput.value = '';
    updateClearBtn();
    hideAutocomplete();
    els.siteSearchInput.focus();
  });

  els.backToTabBtn.addEventListener('click', () => {
    els.siteSearchInput.value = '';
    updateClearBtn();
    scanCurrentTab(false);
  });

  document.querySelectorAll('.filter-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.filter = tabBtn.dataset.filter || 'all';
      renderFeed();
    });
  });

  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    renderFeed();
  });

  els.sourcesToggleBtn.addEventListener('click', () => {
    const open = els.sourcesPanel.classList.toggle('hidden') === false;
    els.sourcesToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  els.popupAutotestBtn.addEventListener('click', async () => {
    if (!state.activeTab?.id) return;
    const codes = (state.scanResult?.offers || []).filter((o) => o.type === 'code' && o.code);
    if (codes.length === 0) return;

    els.popupAutotestBtn.disabled = true;
    els.popupAutotestBtn.textContent = 'Testing…';
    try {
      const resp = await chrome.tabs.sendMessage(state.activeTab.id, {
        type: 'AUTO_TEST_CODES',
        codes: codes.map((c) => c.code)
      });
      if (resp?.ok && resp.result?.best) {
        const b = resp.result.best;
        showToast(b.savings > 0 ? `Best: ${b.code} saved ${b.currency}${b.savings.toFixed(2)}!` : `Applied ${b.code}!`);
      } else {
        showToast('No tested codes lowered the order total');
      }
    } catch {
      showToast('Could not communicate with checkout page');
    } finally {
      els.popupAutotestBtn.disabled = false;
      renderFeed();
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      hideAutocomplete();
      if (!els.addCodeDrawer.classList.contains('hidden')) {
        toggleAddCodeDrawer(false);
      }
    }
  });
}

async function init() {
  bindEvents();

  const params = new URLSearchParams(window.location.search);
  const querySite = params.get('site') || '';
  const queryTabId = Number.parseInt(params.get('tabId') || '', 10);
  const queryTabUrl = params.get('tabUrl') || '';

  try {
    const initResp = await sendRuntime({ type: 'GET_POPUP_INITIAL_STATE' });
    if (initResp?.ok) {
      state.settings = initResp.settings;
      state.history = initResp.history || [];
      applyTheme(state.settings?.theme || 'system');

      // Use active tab if it's a real http/https web page, or fallback to explicit tabId/tabUrl if passed
      const tab = initResp.activeTab;
      if (tab && isSafeHttpUrl(tab.url)) {
        state.activeTab = tab;
        const parsed = normalizeSiteInput(tab.url);
        state.activeTabDomain = parsed.valid ? parsed.domain : '';
      } else if (Number.isFinite(queryTabId) && isSafeHttpUrl(queryTabUrl)) {
        state.activeTab = { id: queryTabId, url: queryTabUrl, title: '' };
        const parsed = normalizeSiteInput(queryTabUrl);
        state.activeTabDomain = parsed.valid ? parsed.domain : '';
      }

      await refreshSavedOffers();

      const explicitTarget = querySite || initResp.pendingSearchUrl;
      if (explicitTarget) {
        const parsedExplicit = normalizeSiteInput(explicitTarget);
        els.siteSearchInput.value = parsedExplicit.valid ? parsedExplicit.domain : explicitTarget;
        updateClearBtn();
        await runSiteSearch(explicitTarget);
        return;
      }

      if (state.activeTab) {
        await scanCurrentTab(false);
        return;
      }
    }
  } catch {
    // Fall back to welcome state cleanly
  }

  renderWelcomeState();
}

init();

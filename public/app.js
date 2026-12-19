'use strict';

(() => {
  const CHART_COLORS = [
    '#38bdf8', '#6366f1', '#10b981', '#f59e0b',
    '#f43f5e', '#a855f7', '#14b8a6', '#fb7185', '#64748b'
  ];

  const state = {
    catalog: {
      categories: [],
      countries: [],
      stores: [],
      components: [],
      presets: [],
      currencySymbols: {}
    },
    settings: {
      serpApiConfigured: false,
      googleCseConfigured: false,
      activeProvider: null,
      electricityPricePerKwh: 0.17,
      hoursPerDay: 5
    },
    rates: { EUR: 1 },
    ratesMeta: { source: 'fallback', date: '' },
    selectedCountries: ['HR', 'DE', 'AT', 'SI', 'PL', 'CZ', 'US'],
    destinationCountry: 'HR',
    displayCurrency: 'EUR',
    includeVatAdjustment: true,
    consolidateShipping: true,
    useLiveApi: false,
    buildName: 'Moja nova konfiguracija',
    items: [],
    expandedItems: new Set(),
    analysis: null,
    savedBuilds: [],
    history: [],
    customPrices: {}
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg) {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function formatMoney(eurAmount, currency = state.displayCurrency) {
    if (eurAmount === null || eurAmount === undefined || !Number.isFinite(Number(eurAmount))) {
      return '—';
    }
    const curr = currency || 'EUR';
    const rate = state.rates[curr] || 1;
    const val = Number(eurAmount) * rate;
    const sym = state.catalog.currencySymbols[curr] || curr;
    const formatted = new Intl.NumberFormat('hr-HR', {
      minimumFractionDigits: curr === 'HUF' ? 0 : 2,
      maximumFractionDigits: curr === 'HUF' ? 0 : 2
    }).format(val);
    return `${formatted} ${sym}`;
  }

  function formatLocalMoney(amount, currency) {
    if (amount === null || amount === undefined) return '—';
    const sym = state.catalog.currencySymbols[currency] || currency;
    return `${new Intl.NumberFormat('hr-HR', {
      minimumFractionDigits: currency === 'HUF' ? 0 : 2,
      maximumFractionDigits: currency === 'HUF' ? 0 : 2
    }).format(amount)} ${sym}`;
  }

  function catLabel(catId) {
    const found = state.catalog.categories.find((c) => c.id === catId);
    return found ? found.short : catId;
  }

  function uid() {
    return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // Persist active state in localStorage
  function saveLocalDraft() {
    try {
      localStorage.setItem(
        'pc_cjenik_draft_v1',
        JSON.stringify({
          buildName: state.buildName,
          items: state.items,
          selectedCountries: state.selectedCountries,
          destinationCountry: state.destinationCountry,
          displayCurrency: state.displayCurrency,
          includeVatAdjustment: state.includeVatAdjustment,
          consolidateShipping: state.consolidateShipping
        })
      );
    } catch (_) {}
  }

  function loadLocalDraft() {
    // 1) Provjeri URL hash za podijeljenu konfiguraciju
    if (location.hash.startsWith('#build=')) {
      try {
        const b64 = decodeURIComponent(location.hash.slice('#build='.length));
        const parsed = JSON.parse(decodeURIComponent(escape(atob(b64))));
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          state.buildName = parsed.name || 'Podijeljena konfiguracija';
          state.items = parsed.items;
          if (parsed.destinationCountry) state.destinationCountry = parsed.destinationCountry;
          toast('Učitana podijeljena konfiguracija iz linka!');
          return true;
        }
      } catch (_) {}
    }

    // 2) Inace ucitaj zadnji lokalni nacrt
    try {
      const raw = localStorage.getItem('pc_cjenik_draft_v1');
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.items)) {
        state.buildName = d.buildName || state.buildName;
        state.items = d.items;
        if (Array.isArray(d.selectedCountries) && d.selectedCountries.length > 0) {
          state.selectedCountries = d.selectedCountries;
        }
        if (d.destinationCountry) state.destinationCountry = d.destinationCountry;
        if (d.displayCurrency) state.displayCurrency = d.displayCurrency;
        state.includeVatAdjustment = d.includeVatAdjustment !== false;
        state.consolidateShipping = d.consolidateShipping !== false;
        return true;
      }
    } catch (_) {}
    return false;
  }

  // Initialization
  async function init() {
    const savedTheme = localStorage.getItem('pc_cjenik_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    $('themeToggleBtn').textContent = savedTheme === 'dark' ? '☀' : '☾';

    const [catData, ratesData, buildsData, histData, cpData] = await Promise.all([
      api('/api/catalog'),
      api('/api/rates'),
      api('/api/builds'),
      api('/api/history'),
      api('/api/custom-prices')
    ]);

    state.catalog = catData;
    state.settings = catData.settings || state.settings;
    state.rates = ratesData.rates || { EUR: 1 };
    state.ratesMeta = { source: ratesData.source, date: ratesData.date };
    state.savedBuilds = buildsData.builds || [];
    state.history = histData.history || [];
    state.customPrices = cpData.customPrices || {};

    const loaded = loadLocalDraft();
    if (!loaded || state.items.length === 0) {
      // Učitaj popularni 1440p Sweet Spot predložak kao početni primjer
      applyPreset('sweet-spot-1440p', false);
    }

    populateStaticControls();
    updateStatusPills();
    bindEvents();
    await runSearch();
    renderSavedAndHistory();
    renderStoreDirectory();
  }

  function populateStaticControls() {
    // Categories dropdown
    const compCat = $('compCategory');
    compCat.innerHTML = state.catalog.categories
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`)
      .join('');

    // Destination country dropdowns
    const destOpts = state.catalog.countries
      .map((c) => `<option value="${c.code}">${c.flag} ${escapeHtml(c.name)} (PDV ${Math.round(c.vat * 100)}%)</option>`)
      .join('');
    $('destCountrySelect').innerHTML = destOpts;
    $('destCountrySelect').value = state.destinationCountry;
    $('cpCountry').innerHTML = state.catalog.countries
      .map((c) => `<option value="${c.code}">${c.flag} ${escapeHtml(c.name)}</option>`)
      .join('');

    // Directory country filter
    $('directoryCountryFilter').innerHTML =
      `<option value="ALL">Sve države (${state.catalog.countries.length})</option>` +
      state.catalog.countries
        .map((c) => `<option value="${c.code}">${c.flag} ${escapeHtml(c.name)}</option>`)
        .join('');

    // Presets
    $('presetList').innerHTML = state.catalog.presets
      .map(
        (p) => `
      <button class="preset-btn" data-preset="${p.id}">
        <div class="preset-top">
          <span>${escapeHtml(p.name)}</span>
          <span class="badge badge-info">${escapeHtml(p.badge)}</span>
        </div>
        <div class="preset-desc">${escapeHtml(p.description)}</div>
      </button>`
      )
      .join('');

    // Country chips
    renderCountryChips();

    // Sync controls
    $('activeBuildName').value = state.buildName;
    $('displayCurrencySelect').value = state.displayCurrency;
    $('vatToggle').checked = state.includeVatAdjustment;
    $('consolidateToggle').checked = state.consolidateShipping;
    $('elecPriceInput').value = state.settings.electricityPricePerKwh ?? 0.17;
    $('hoursPerDayInput').value = state.settings.hoursPerDay ?? 5;
  }

  function renderCountryChips() {
    const selected = new Set(state.selectedCountries);
    $('countryChips').innerHTML = state.catalog.countries
      .map(
        (c) => `
      <button type="button" class="country-chip ${selected.has(c.code) ? 'active' : ''}" data-country="${c.code}" title="${escapeHtml(c.note)}">
        <span>${c.flag}</span><span>${c.code}</span>
      </button>`
      )
      .join('');
  }

  function updateStatusPills() {
    $('fxStatusLabel').textContent = state.ratesMeta.source?.includes('frankfurter')
      ? `ECB tečajevi (${state.ratesMeta.date})`
      : 'Tečajevi (procjena)';

    const dot = $('apiStatusDot');
    const lbl = $('apiStatusLabel');
    const badge = $('modeBadge');
    if (state.settings.activeProvider) {
      dot.className = 'dot dot-emerald';
      lbl.textContent = `Live API (${state.settings.activeProvider})`;
      badge.className = 'badge badge-success';
      badge.textContent = state.useLiveApi ? 'API uživo aktivan' : 'API dostupan';
    } else {
      dot.className = 'dot dot-amber';
      lbl.textContent = 'Referentni način';
      badge.className = 'badge badge-info';
      badge.textContent = 'Referentne procjene';
    }
  }

  function applyPreset(presetId, notify = true) {
    const preset = state.catalog.presets.find((p) => p.id === presetId);
    if (!preset) return;
    state.buildName = preset.name;
    state.items = preset.items.map((pi) => {
      const comp = state.catalog.components.find((c) => c.id === pi.catalogId);
      return {
        id: uid(),
        catalogId: pi.catalogId,
        name: comp ? comp.name : pi.catalogId,
        category: comp ? comp.category : 'other',
        quantity: pi.quantity || 1,
        included: true,
        targetPriceEur: null
      };
    });
    if ($('activeBuildName')) $('activeBuildName').value = state.buildName;
    if (notify) toast(`Učitan predložak: ${preset.name}`);
  }

  async function runSearch(options = {}) {
    const btn = $('refreshSearchBtn');
    btn.disabled = true;
    btn.textContent = 'Pretražujem...';

    try {
      const res = await api('/api/search', {
        method: 'POST',
        body: JSON.stringify({
          items: state.items,
          countries: state.selectedCountries,
          destinationCountry: state.destinationCountry,
          displayCurrency: state.displayCurrency,
          includeVatAdjustment: state.includeVatAdjustment,
          consolidateShipping: state.consolidateShipping,
          useLiveApi: state.useLiveApi,
          refreshRates: Boolean(options.refreshRates),
          electricityPricePerKwh: Number($('elecPriceInput').value) || state.settings.electricityPricePerKwh,
          hoursPerDay: Number($('hoursPerDayInput').value) || state.settings.hoursPerDay
        })
      });

      state.analysis = res;
      if (res.rates?.rates) {
        state.rates = res.rates.rates;
        state.ratesMeta = { source: res.rates.source, date: res.rates.date };
      }

      if (res.live?.enabled && res.live.errors?.length > 0) {
        toast(`Live API upozorenje: ${res.live.errors[0].message}`);
      }

      $('lastSearchedLabel').textContent = `Ažurirano: ${new Date(res.searchedAt).toLocaleTimeString('hr-HR')}`;
      saveLocalDraft();
      updateStatusPills();
      renderAll();
    } catch (err) {
      toast(`Greška pri pretrazi: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '↻ Pretraži cijene';
    }
  }

  function renderAll() {
    renderKpis();
    renderComponentsTable();
    renderShipments();
    renderCompareTab();
    renderCompatTab();
    renderDirectoryCompSelect();
    $('tabItemCount').textContent = String(state.items.length);
  }

  function renderKpis() {
    const a = state.analysis;
    if (!a || !a.summary) return;
    const s = a.summary;
    const split = s.splitBuy;

    $('kpiSplitTotal').textContent = split.grandTotalEur > 0 ? formatMoney(split.grandTotalEur) : '—';
    $('kpiSplitMeta').textContent =
      split.grandTotalEur > 0
        ? `Dijelovi ${formatMoney(split.partsSubtotalEur)} • Dostava ${formatMoney(split.shippingEur)}${
            split.taxEur + split.dutyEur + split.handlingFeeEur > 0
              ? ` • Porezi ${formatMoney(split.taxEur + split.dutyEur + split.handlingFeeEur)}`
              : ''
          }`
        : 'Dodajte komponente za izračun';

    if (s.bestCountry) {
      $('kpiBestCountry').textContent = `${s.bestCountry.flag} ${formatMoney(s.bestCountry.grandTotalEur)}`;
      $('kpiBestCountryMeta').textContent = `${s.bestCountry.name} • ${s.bestCountry.deliveryDays}`;
    } else {
      $('kpiBestCountry').textContent = '—';
      $('kpiBestCountryMeta').textContent = 'Nema podataka';
    }

    if (s.bestStore) {
      $('kpiBestStore').textContent = formatMoney(s.bestStore.grandTotalEur);
      $('kpiBestStoreMeta').textContent = `${s.bestStore.flag} ${s.bestStore.storeName}`;
    } else {
      $('kpiBestStore').textContent = '—';
      $('kpiBestStoreMeta').textContent = 'Nema 1 trgovine sa svim dijelovima';
    }

    const compat = a.compatibility;
    const savings = s.savingsVsLocalEur;
    if (savings > 0) {
      $('kpiSavings').innerHTML = `<span style="color:var(--success)">-${formatMoney(savings)}</span>`;
      $('kpiCompatMeta').textContent = `Ušteda vs. ${a.destinationCountry.flag} ${a.destinationCountry.code} • PSU ${compat.power.recommendedPsuWatts}W`;
    } else {
      $('kpiSavings').textContent = compat.status === 'ok' ? 'Kompatibilno ✓' : `${compat.errorCount} greš. / ${compat.warningCount} upoz.`;
      $('kpiCompatMeta').textContent = `Potrošnja ~${compat.power.estimatedPeakWatts}W • Preporuka PSU ${compat.power.recommendedPsuWatts}W`;
    }

    const badge = $('tabCompatBadge');
    if (compat.errorCount > 0) {
      badge.textContent = `${compat.errorCount} greš.`;
      badge.className = 'tab-badge error';
    } else if (compat.warningCount > 0) {
      badge.textContent = `${compat.warningCount} upoz.`;
      badge.className = 'tab-badge warning';
    } else {
      badge.textContent = 'OK';
      badge.className = 'tab-badge';
    }
  }

  function renderComponentsTable() {
    const container = $('componentsContainer');
    const a = state.analysis;
    const analyzedItems = a?.items || [];

    // Target price hits alert box
    const hits = analyzedItems.filter((i) => i.targetHit);
    const alertBox = $('targetAlertsBox');
    if (hits.length > 0) {
      alertBox.classList.remove('hidden');
      alertBox.innerHTML = `🎯 <strong>Ciljana cijena dostignuta!</strong> ${hits
        .map((h) => `${escapeHtml(h.name)} (${formatMoney(h.bestOffer.unitPriceEur)} ≤ ${formatMoney(h.targetPriceEur)})`)
        .join(' • ')}`;
    } else {
      alertBox.classList.add('hidden');
    }

    if (analyzedItems.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Konfiguracija je prazna</h3>
          <p>Dodajte komponente s lijeve strane, odaberite brzi predložak ili zalijepite cijelu listu.</p>
        </div>`;
      return;
    }

    container.innerHTML = analyzedItems
      .map((item) => {
        const best = item.bestOffer;
        const expanded = state.expandedItems.has(item.id);
        const sourceBadge =
          best?.source === 'live'
            ? '<span class="badge badge-success">API uživo</span>'
            : best?.source === 'user'
            ? '<span class="badge badge-info">Moj unos</span>'
            : best?.source === 'estimate'
            ? '<span class="badge badge-neutral">Procjena</span>'
            : '<span class="badge badge-warning">Samo linkovi</span>';

        const specParts = [];
        if (item.specs?.socket) specParts.push(item.specs.socket);
        if (item.specs?.ddr) specParts.push(item.specs.ddr);
        if (item.specs?.vramGb) specParts.push(`${item.specs.vramGb}GB VRAM`);
        if (item.specs?.wattage) specParts.push(`${item.specs.wattage}W ${item.specs.efficiency || ''}`);
        if (item.specs?.formFactor) specParts.push(item.specs.formFactor);
        if (item.specs?.tdp) specParts.push(`TDP ${item.specs.tdp}W`);

        const targetBadge = item.targetPriceEur
          ? item.targetHit
            ? `<span class="badge badge-success">🎯 Cilj ${formatMoney(item.targetPriceEur)}</span>`
            : `<span class="badge badge-neutral">Cilj ${formatMoney(item.targetPriceEur)}</span>`
          : '';

        const drawerHtml = expanded
          ? `
          <div class="offers-drawer">
            <div class="offers-toolbar">
              <span class="muted small">Prikazano ${item.offers.length} trgovina u ${state.selectedCountries.length} država (sortirano po ukupnoj cijeni s dostavom i porezima).</span>
              <button class="btn btn-secondary btn-xs" data-override="${escapeHtml(item.id)}">✎ Upiši pronađenu cijenu</button>
            </div>
            <div class="table-scroll">
              <table class="offers-table">
                <thead>
                  <tr>
                    <th>Trgovina</th>
                    <th>Država</th>
                    <th>Izvor</th>
                    <th>Cijena/kom</th>
                    <th>Dostava</th>
                    <th>PDV/Uvoz</th>
                    <th>Ukupno</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${item.offers
                    .slice(0, 24)
                    .map((o, idx) => {
                      const taxesTotal = (o.taxEur || 0) + (o.dutyEur || 0) + (o.handlingFeeEur || 0);
                      const isLocalDifferent = o.currency !== 'EUR' && o.unitPriceLocal !== null;
                      return `
                      <tr class="${idx === 0 && o.landedTotalEur !== null ? 'offer-best' : ''}">
                        <td><strong>${escapeHtml(o.storeName)}</strong></td>
                        <td>${o.flag} ${escapeHtml(o.country)} ${!o.eu ? '<span class="badge badge-warning">izvan EU</span>' : ''}</td>
                        <td><span class="badge ${o.source === 'live' ? 'badge-success' : o.source === 'user' ? 'badge-info' : 'badge-neutral'}">${escapeHtml(o.sourceLabel)}</span></td>
                        <td class="tabular">
                          ${o.unitPriceEur !== null ? formatMoney(o.unitPriceEur) : '—'}
                          ${isLocalDifferent ? `<div class="tiny muted">${formatLocalMoney(o.unitPriceLocal, o.currency)}</div>` : ''}
                        </td>
                        <td class="tabular">${formatMoney(o.shippingEur)}</td>
                        <td class="tabular" title="${escapeHtml(o.taxNote || '')}">${taxesTotal > 0 ? formatMoney(taxesTotal) : '0,00'}</td>
                        <td class="tabular"><strong>${o.landedTotalEur !== null ? formatMoney(o.landedTotalEur) : '—'}</strong></td>
                        <td><a class="btn btn-secondary btn-xs" href="${escapeHtml(o.url)}" target="_blank" rel="noopener noreferrer">Otvori ↗</a></td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>`
          : '';

        return `
        <div class="comp-row ${item.included ? '' : 'excluded'}" data-item-id="${escapeHtml(item.id)}">
          <div class="comp-main">
            <input type="checkbox" ${item.included ? 'checked' : ''} data-toggle-include="${escapeHtml(item.id)}" title="Uključi u ukupnu cijenu" />
            <span class="cat-pill">${escapeHtml(catLabel(item.category))}</span>
            <div>
              <div class="comp-title">
                <span>${escapeHtml(item.name)}</span>
                ${targetBadge}
              </div>
              <div class="comp-sub">
                ${specParts.length ? escapeHtml(specParts.join(' • ')) : 'Prilagođena komponenta — klikni za linkove pretrage'}
              </div>
            </div>
            <div class="qty-control">
              <button type="button" data-qty-delta="-1" data-id="${escapeHtml(item.id)}" aria-label="Smanji">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-qty-delta="1" data-id="${escapeHtml(item.id)}" aria-label="Povećaj">+</button>
            </div>
            <div class="price-cell">
              <div class="price-big">${best && best.subtotalEur !== null ? formatMoney(best.subtotalEur) : 'Provjeri'}</div>
              <div class="price-range">
                ${item.stats ? `${formatMoney(item.stats.minUnitEur)}–${formatMoney(item.stats.maxUnitEur)}` : 'Nema procjene'}
              </div>
            </div>
            <div class="store-cell">
              <div class="store-cell-name">${best ? `${best.flag} ${escapeHtml(best.storeName)}` : '—'}</div>
              <div>${sourceBadge}</div>
            </div>
            <div class="row-actions">
              <button class="btn btn-secondary btn-xs" data-expand="${escapeHtml(item.id)}">
                ${expanded ? 'Sakrij ▲' : `Ponude (${item.offers.length}) ▼`}
              </button>
              <button class="btn-ghost-xs" data-override="${escapeHtml(item.id)}" title="Upiši stvarnu cijenu">✎</button>
              <button class="btn-ghost-xs" data-remove="${escapeHtml(item.id)}" title="Ukloni">🗑</button>
            </div>
          </div>
          ${drawerHtml}
        </div>`;
      })
      .join('');
  }

  function renderShipments() {
    const split = state.analysis?.summary?.splitBuy;
    const card = $('shipmentsCard');
    if (!split || !split.shipments || split.shipments.length === 0) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    $('shipmentsSummaryBadge').textContent = `${split.shipments.length} pošiljki • Ukupno ${formatMoney(split.grandTotalEur)}`;
    $('shipmentsContainer').innerHTML = split.shipments
      .map(
        (sh) => `
      <div class="shipment-card">
        <div class="shipment-top">
          <span>${sh.flag} ${escapeHtml(sh.storeName)}</span>
          <span class="tabular">${formatMoney(sh.totalEur)}</span>
        </div>
        <div class="shipment-meta">
          ${sh.itemsCount} kom • Dijelovi: ${formatMoney(sh.subtotalEur)}<br/>
          Dostava: ${formatMoney(sh.shippingEur)}${sh.taxEur > 0 ? ` • PDV/Uvoz: ${formatMoney(sh.taxEur)}` : ''}
        </div>
      </div>`
      )
      .join('');
  }

  function renderCompareTab() {
    const a = state.analysis;
    if (!a) return;
    const byCountry = a.byCountry || [];
    const byStore = a.byStore || [];
    const catBreak = a.categoryBreakdown || [];

    // Horizontal stacked SVG bar chart for countries
    const chartWrap = $('countryChartContainer');
    if (byCountry.length === 0) {
      chartWrap.innerHTML = '<div class="empty-state">Dodajte komponente za usporedbu po državama.</div>';
    } else {
      const maxVal = Math.max(...byCountry.map((c) => c.grandTotalEur), 1);
      const rowH = 34;
      const svgH = byCountry.length * rowH + 34;
      const barAreaW = 360;
      const leftPad = 128;

      const bars = byCountry
        .map((c, idx) => {
          const y = 10 + idx * rowH;
          const wParts = (c.partsSubtotalEur / maxVal) * barAreaW;
          const wShip = (c.shippingEur / maxVal) * barAreaW;
          const wTax = ((c.taxEur + c.dutyEur + c.handlingFeeEur) / maxVal) * barAreaW;
          return `
            <text x="${leftPad - 8}" y="${y + 16}" text-anchor="end" fill="currentColor" font-size="12" font-weight="600">${c.flag} ${escapeHtml(c.code)} ${escapeHtml(c.name.slice(0, 10))}</text>
            <rect x="${leftPad}" y="${y + 4}" width="${Math.max(1, wParts)}" height="18" rx="4" fill="#38bdf8" />
            <rect x="${leftPad + wParts}" y="${y + 4}" width="${Math.max(0, wShip)}" height="18" fill="#6366f1" />
            <rect x="${leftPad + wParts + wShip}" y="${y + 4}" width="${Math.max(0, wTax)}" height="18" rx="2" fill="#f59e0b" />
            <text x="${leftPad + wParts + wShip + wTax + 8}" y="${y + 17}" fill="currentColor" font-size="12" font-weight="700">${escapeHtml(formatMoney(c.grandTotalEur))}</text>
          `;
        })
        .join('');

      chartWrap.innerHTML = `
        <svg viewBox="0 0 620 ${svgH}" width="100%" style="max-width:100%;height:auto">
          ${bars}
          <g transform="translate(${leftPad}, ${svgH - 14})" font-size="11" fill="var(--text-muted)">
            <rect x="0" y="-9" width="10" height="10" rx="2" fill="#38bdf8"/><text x="15" y="0">Dijelovi</text>
            <rect x="76" y="-9" width="10" height="10" rx="2" fill="#6366f1"/><text x="91" y="0">Dostava</text>
            <rect x="154" y="-9" width="10" height="10" rx="2" fill="#f59e0b"/><text x="169" y="0">PDV / uvoz</text>
          </g>
        </svg>`;
    }

    // Donut SVG for categories
    const donutWrap = $('categoryChartContainer');
    const totalParts = a.summary.splitBuy.partsSubtotalEur;
    $('donutTotalLabel').textContent = `Dijelovi: ${formatMoney(totalParts)}`;
    if (catBreak.length === 0 || totalParts <= 0) {
      donutWrap.innerHTML = '<div class="empty-state">Nema podataka za grafikon.</div>';
    } else {
      const r = 68;
      const circ = 2 * Math.PI * r;
      let offset = 0;
      const arcs = catBreak
        .map((c, idx) => {
          const frac = c.eur / totalParts;
          const len = frac * circ;
          const color = CHART_COLORS[idx % CHART_COLORS.length];
          const svgArc = `<circle r="${r}" cx="95" cy="95" fill="none" stroke="${color}" stroke-width="26" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 95 95)" />`;
          offset += len;
          return svgArc;
        })
        .join('');

      const legend = catBreak
        .map(
          (c, idx) => `
        <div class="legend-row">
          <div class="legend-label">
            <span class="legend-swatch" style="background:${CHART_COLORS[idx % CHART_COLORS.length]}"></span>
            <span>${escapeHtml(catLabel(c.category))}</span>
          </div>
          <span class="tabular"><strong>${c.percent}%</strong> <span class="muted small">(${formatMoney(c.eur)})</span></span>
        </div>`
        )
        .join('');

      donutWrap.innerHTML = `
        <svg viewBox="0 0 190 190" width="190" height="190">
          ${arcs}
          <text x="95" y="92" text-anchor="middle" fill="var(--text-muted)" font-size="11">Ukupno dijelovi</text>
          <text x="95" y="110" text-anchor="middle" fill="currentColor" font-size="13.5" font-weight="800">${escapeHtml(formatMoney(totalParts))}</text>
        </svg>
        <div class="donut-legend">${legend}</div>`;
    }

    // Country comparison table
    const minTotal = byCountry[0]?.grandTotalEur || 0;
    $('countryCompareBody').innerHTML = byCountry
      .map((c) => {
        const diff = c.grandTotalEur - minTotal;
        const taxSum = c.taxEur + c.dutyEur + c.handlingFeeEur;
        return `
        <tr>
          <td><strong>${c.flag} ${escapeHtml(c.name)}</strong></td>
          <td>${c.eu ? '<span class="badge badge-success">EU (bez carine)</span>' : '<span class="badge badge-warning">Izvan EU</span>'}</td>
          <td>${formatMoney(c.partsSubtotalEur)}</td>
          <td>${formatMoney(c.shippingEur)}</td>
          <td>${taxSum > 0 ? formatMoney(taxSum) : '0,00'}</td>
          <td><strong>${formatMoney(c.grandTotalEur)}</strong></td>
          <td>${diff <= 0.01 ? '<span class="badge badge-success">Najjeftinije</span>' : `+${formatMoney(diff)}`}</td>
          <td class="muted small">${escapeHtml(c.deliveryDays)}</td>
        </tr>`;
      })
      .join('');

    // Single store ranking table
    $('storeCompareBody').innerHTML =
      byStore.length === 0
        ? '<tr><td colspan="7" class="muted">Nema pojedinačne trgovine koja pokriva sve komponente.</td></tr>'
        : byStore
            .map((s) => {
              const taxSum = s.taxEur + s.dutyEur + s.handlingFeeEur;
              return `
              <tr>
                <td><strong>${escapeHtml(s.storeName)}</strong></td>
                <td>${s.flag} ${escapeHtml(s.countryName)}</td>
                <td>${'★'.repeat(s.reliability)}${'☆'.repeat(5 - s.reliability)}</td>
                <td>${formatMoney(s.partsSubtotalEur)}</td>
                <td>${formatMoney(s.shippingEur)}</td>
                <td>${taxSum > 0 ? formatMoney(taxSum) : '0,00'}</td>
                <td><strong>${formatMoney(s.grandTotalEur)}</strong></td>
              </tr>`;
            })
            .join('');
  }

  function renderCompatTab() {
    const compat = state.analysis?.compatibility;
    if (!compat) return;

    const badge = $('compatOverallBadge');
    if (compat.status === 'error') {
      badge.className = 'badge badge-danger';
      badge.textContent = `${compat.errorCount} problem(a)`;
    } else if (compat.status === 'warning') {
      badge.className = 'badge badge-warning';
      badge.textContent = `${compat.warningCount} upozorenje`;
    } else {
      badge.className = 'badge badge-success';
      badge.textContent = 'Sve kompatibilno ✓';
    }

    $('compatIssuesList').innerHTML =
      compat.issues.length === 0
        ? '<div class="muted">Dodajte komponente iz kataloga za automatsku provjeru kompatibilnosti.</div>'
        : compat.issues
            .map(
              (i) => `
          <div class="issue-item issue-${i.level}">
            <div class="issue-title">${escapeHtml(i.title)}</div>
            <div class="issue-detail">${escapeHtml(i.detail)}</div>
          </div>`
            )
            .join('');

    const p = compat.power;
    const total = Math.max(p.estimatedPeakWatts, 1);
    const cpuPct = (p.cpuTdp / total) * 100;
    const gpuPct = (p.gpuTdp / total) * 100;
    const otherPct = (p.otherTdp / total) * 100;

    $('powerSummary').innerHTML = `
      <div class="power-stats-grid">
        <div class="mini-stat">
          <div class="mini-stat-label">Procijenjeni vrh potrošnje</div>
          <div class="mini-stat-val">${p.estimatedPeakWatts} W</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Preporučeno napajanje</div>
          <div class="mini-stat-val" style="color:var(--accent)">${p.recommendedPsuWatts} W</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Godišnja potrošnja (~${p.avgLoadWatts}W prosj.)</div>
          <div class="mini-stat-val">${p.kwhPerYear} kWh</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Procjena računa za struju</div>
          <div class="mini-stat-val" style="color:var(--success)">${formatMoney(p.costPerYearEur, 'EUR')} / god</div>
        </div>
      </div>
      <div class="power-bar" title="Raspodjela TDP potrošnje">
        <div style="width:${cpuPct}%;background:#38bdf8"></div>
        <div style="width:${gpuPct}%;background:#6366f1"></div>
        <div style="width:${otherPct}%;background:#10b981"></div>
      </div>
      <div class="muted small">
        CPU: ${p.cpuTdp}W • GPU: ${p.gpuTdp}W • Ostalo (MBO/RAM/SSD/vent.): ${p.otherTdp}W
        ${p.installedPsuWatts ? `• Odabrano napajanje: <strong>${p.installedPsuWatts}W</strong>` : ''}
      </div>
    `;
  }

  function renderSavedAndHistory() {
    $('tabSavedCount').textContent = String(state.savedBuilds.length);

    // Saved builds list
    const list = $('savedBuildsList');
    if (state.savedBuilds.length === 0) {
      list.innerHTML = '<div class="muted">Još nemate spremljenih konfiguracija. Kliknite "Spremi" za pohranu.</div>';
    } else {
      list.innerHTML = state.savedBuilds
        .map(
          (b) => `
        <div class="saved-item">
          <div>
            <strong>${escapeHtml(b.name)}</strong>
            <div class="muted small">${b.items?.length || 0} dijelova • ${formatMoney(b.totalEur)} • PSU ~${b.powerWatts || '?'}W</div>
            <div class="tiny muted">${new Date(b.updatedAt).toLocaleString('hr-HR')}</div>
          </div>
          <div class="row-actions">
            <button class="btn btn-secondary btn-xs" data-load-build="${escapeHtml(b.id)}">Učitaj</button>
            <button class="btn-ghost-xs" data-del-build="${escapeHtml(b.id)}" title="Obriši">🗑</button>
          </div>
        </div>`
        )
        .join('');
    }

    // Compare dropdowns
    const opts =
      '<option value="">— Odaberite konfiguraciju —</option>' +
      state.savedBuilds.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)} (${formatMoney(b.totalEur)})</option>`).join('');
    const prevA = $('compareBuildA').value;
    const prevB = $('compareBuildB').value;
    $('compareBuildA').innerHTML = opts;
    $('compareBuildB').innerHTML = opts;
    if (prevA) $('compareBuildA').value = prevA;
    if (prevB) $('compareBuildB').value = prevB;
    renderBuildDiff();

    // History chart + list
    const histChart = $('historyChartContainer');
    const histList = $('historyList');
    if (state.history.length === 0) {
      histChart.innerHTML = '';
      histList.innerHTML = '<div class="muted">Kliknite "Prati cijenu" da zabilježite kretanje cijene kroz vrijeme.</div>';
    } else {
      const chronological = [...state.history].slice(0, 20).reverse();
      if (chronological.length >= 2) {
        const min = Math.min(...chronological.map((h) => h.totalEur));
        const max = Math.max(...chronological.map((h) => h.totalEur));
        const span = Math.max(max - min, 1);
        const w = 460;
        const h = 110;
        const pad = 20;
        const pts = chronological
          .map((e, i) => {
            const x = pad + (i / (chronological.length - 1)) * (w - pad * 2);
            const y = h - pad - ((e.totalEur - min) / span) * (h - pad * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
        histChart.innerHTML = `
          <svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:100%">
            <polyline fill="none" stroke="#38bdf8" stroke-width="2.5" points="${pts}" />
            <text x="${pad}" y="14" font-size="11" fill="var(--text-muted)">Raspon: ${formatMoney(min)} – ${formatMoney(max)}</text>
          </svg>`;
      } else {
        histChart.innerHTML = '';
      }

      histList.innerHTML = state.history
        .slice(0, 15)
        .map(
          (h) => `
        <div class="saved-item">
          <div>
            <strong>${escapeHtml(h.buildName)}</strong> — <span class="tabular">${formatMoney(h.totalEur)}</span>
            <div class="tiny muted">${new Date(h.recordedAt).toLocaleString('hr-HR')} • ${h.itemsCount} stavki • Najpovoljnija država: ${escapeHtml(h.bestCountry)}</div>
          </div>
          <button class="btn-ghost-xs" data-del-hist="${escapeHtml(h.id)}">✕</button>
        </div>`
        )
        .join('');
    }
  }

  function renderBuildDiff() {
    const idA = $('compareBuildA').value;
    const idB = $('compareBuildB').value;
    const container = $('buildDiffContainer');
    const a = state.savedBuilds.find((b) => b.id === idA);
    const b = state.savedBuilds.find((x) => x.id === idB);
    if (!a || !b) {
      container.innerHTML = '<div class="muted small">Odaberite dvije spremljene konfiguracije za usporedbu cijene, potrošnje i dijelova.</div>';
      return;
    }

    const priceDiff = b.totalEur - a.totalEur;
    const powerDiff = (b.powerWatts || 0) - (a.powerWatts || 0);
    const cats = state.catalog.categories;
    const rows = cats
      .map((cat) => {
        const listA = (a.items || []).filter((i) => i.category === cat.id).map((i) => `${i.quantity > 1 ? i.quantity + 'x ' : ''}${i.name}`).join(', ') || '—';
        const listB = (b.items || []).filter((i) => i.category === cat.id).map((i) => `${i.quantity > 1 ? i.quantity + 'x ' : ''}${i.name}`).join(', ') || '—';
        if (listA === '—' && listB === '—') return '';
        const diff = listA !== listB;
        return `<tr style="${diff ? 'background:var(--accent-soft)' : ''}">
          <td><strong>${escapeHtml(cat.short)}</strong></td>
          <td>${escapeHtml(listA)}</td>
          <td>${escapeHtml(listB)}</td>
        </tr>`;
      })
      .join('');

    container.innerHTML = `
      <div class="power-stats-grid mb-sm">
        <div class="mini-stat">
          <div class="mini-stat-label">Razlika cijene (B − A)</div>
          <div class="mini-stat-val" style="color:${priceDiff <= 0 ? 'var(--success)' : 'var(--warning)'}">${priceDiff > 0 ? '+' : ''}${formatMoney(priceDiff)}</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-label">Razlika napajanja (B − A)</div>
          <div class="mini-stat-val">${powerDiff > 0 ? '+' : ''}${powerDiff} W</div>
        </div>
      </div>
      <div class="table-scroll mt-sm">
        <table class="data-table">
          <thead><tr><th>Kategorija</th><th>A: ${escapeHtml(a.name)}</th><th>B: ${escapeHtml(b.name)}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function renderDirectoryCompSelect() {
    const sel = $('directoryCompSelect');
    const prev = sel.value;
    const opts =
      state.items.map((i) => `<option value="${escapeHtml(i.name)}">${escapeHtml(i.name)}</option>`).join('') ||
      '<option value="Ryzen 7 7800X3D">Ryzen 7 7800X3D</option>';
    sel.innerHTML = opts;
    if (prev && [...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function renderStoreDirectory() {
    const filter = $('directoryCountryFilter').value || 'ALL';
    const q = $('directoryCompSelect').value || state.items[0]?.name || 'Ryzen 7 7800X3D';
    const stores =
      filter === 'ALL'
        ? state.catalog.stores
        : state.catalog.stores.filter((s) => s.country === filter);

    $('storeDirectoryGrid').innerHTML = stores
      .map((s) => {
        const c = state.catalog.countries.find((x) => x.code === s.country);
        const url = s.searchUrl.replace('{q}', encodeURIComponent(q));
        return `
        <div class="store-card">
          <div class="store-card-top">
            <span>${escapeHtml(s.name)}</span>
            <span>${c ? c.flag : ''} ${s.country}</span>
          </div>
          <div class="muted small">
            ${escapeHtml(s.type === 'aggregator' ? 'Usporedilica cijena' : s.type === 'marketplace' ? 'Marketplace' : 'Maloprodaja')}
            • ${c?.eu ? 'EU' : 'Izvan EU'} • ${'★'.repeat(s.reliability)}
          </div>
          <div class="tiny muted">${escapeHtml(s.domain)}</div>
          <a class="btn btn-secondary btn-xs mt-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Traži "${escapeHtml(q.slice(0, 22))}" ↗</a>
        </div>`;
      })
      .join('');
  }

  // Modal helpers
  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function openPriceModal(itemId) {
    const item = state.analysis?.items.find((i) => i.id === itemId);
    if (!item) return;
    const key = item.name.toLowerCase();
    const existing = state.customPrices[item.id] || state.customPrices[key];

    $('cpKey').value = key;
    $('cpItemName').textContent = item.name;
    $('cpPrice').value = existing?.price || item.bestOffer?.unitPriceLocal || '';
    $('cpCurrency').value = existing?.currency || item.bestOffer?.currency || 'EUR';
    $('cpCountry').value = existing?.country || item.bestOffer?.country || state.destinationCountry;
    $('cpShipping').value = existing?.shipping !== undefined && existing?.shipping !== '' ? existing.shipping : '';
    $('cpStore').value = existing?.storeName || '';
    $('cpUrl').value = existing?.url || '';
    $('cpDeleteBtn').classList.toggle('hidden', !existing);
    openModal('priceModal');
  }

  // Export functions
  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    if (!state.analysis) return;
    const headers = ['Kategorija', 'Komponenta', 'Količina', 'Najbolja cijena/kom (EUR)', 'Ukupno (EUR)', 'Država', 'Trgovina', 'Izvor', 'Link'];
    const rows = state.analysis.items.map((i) => [
      catLabel(i.category),
      i.name,
      i.quantity,
      i.bestOffer?.unitPriceEur ?? '',
      i.bestOffer?.subtotalEur ?? '',
      i.bestOffer?.country ?? '',
      i.bestOffer?.storeName ?? '',
      i.bestOffer?.sourceLabel ?? '',
      i.bestOffer?.url ?? ''
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
        .join('\r\n');
    downloadFile(csv, `${state.buildName.replace(/[^a-z0-9]/gi, '_')}.csv`, 'text/csv;charset=utf-8;');
    toast('CSV datoteka preuzeta!');
  }

  function exportJson() {
    const payload = {
      name: state.buildName,
      destinationCountry: state.destinationCountry,
      exportedAt: new Date().toISOString(),
      items: state.items
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `${state.buildName.replace(/[^a-z0-9]/gi, '_')}.json`,
      'application/json'
    );
    toast('JSON datoteka preuzeta!');
  }

  function exportMarkdown() {
    if (!state.analysis) return;
    const s = state.analysis.summary.splitBuy;
    const lines = [
      `## ${state.buildName}`,
      '',
      '| Kategorija | Komponenta | Kol. | Trgovina | Cijena |',
      '| --- | --- | :---: | --- | ---: |',
      ...state.analysis.items
        .filter((i) => i.included)
        .map(
          (i) =>
            `| ${catLabel(i.category)} | ${i.name} | ${i.quantity} | ${i.bestOffer ? `${i.bestOffer.flag} ${i.bestOffer.storeName}` : '—'} | ${i.bestOffer?.subtotalEur != null ? formatMoney(i.bestOffer.subtotalEur) : '—'} |`
        ),
      '',
      `**Ukupno (dijelovi):** ${formatMoney(s.partsSubtotalEur)}`,
      `**Dostava:** ${formatMoney(s.shippingEur)}`,
      `**Sveukupno (Split Buy):** ${formatMoney(s.grandTotalEur)}`,
      `**Preporučeno napajanje:** ${state.analysis.compatibility.power.recommendedPsuWatts} W`
    ];
    const md = lines.join('\n');
    $('exportPreviewWrap').classList.remove('hidden');
    $('exportPreviewText').value = md;
    navigator.clipboard?.writeText(md).then(
      () => toast('Markdown kopiran u međuspremnik!'),
      () => toast('Tekst je spreman za kopiranje ispod.')
    );
  }

  function copyShareLink() {
    const payload = {
      name: state.buildName,
      destinationCountry: state.destinationCountry,
      items: state.items.map(({ id, catalogId, name, category, quantity, included, targetPriceEur }) => ({
        id,
        catalogId,
        name,
        category,
        quantity,
        included,
        targetPriceEur
      }))
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const url = `${location.origin}${location.pathname}#build=${encodeURIComponent(b64)}`;
    $('exportPreviewWrap').classList.remove('hidden');
    $('exportPreviewText').value = url;
    navigator.clipboard?.writeText(url).then(
      () => toast('Link za dijeljenje kopiran!'),
      () => toast('Link prikazan ispod za ručno kopiranje.')
    );
  }

  // Event bindings
  function bindEvents() {
    // Theme toggle
    $('themeToggleBtn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('pc_cjenik_theme', next);
      $('themeToggleBtn').textContent = next === 'dark' ? '☀' : '☾';
    });

    $('dismissBannerBtn').addEventListener('click', () => {
      $('transparencyBanner').classList.add('hidden');
    });

    // FX refresh
    $('fxStatusBtn').addEventListener('click', async () => {
      toast('Osvježavam tečajeve valuta...');
      await runSearch({ refreshRates: true });
      toast(`Tečajevi ažurirani (${state.ratesMeta.source}).`);
    });

    // API status -> open settings
    $('apiStatusBtn').addEventListener('click', () => openSettingsModal());
    $('settingsBtn').addEventListener('click', () => openSettingsModal());
    $('exportBtn').addEventListener('click', () => {
      $('exportPreviewWrap').classList.add('hidden');
      openModal('exportModal');
    });

    // Tabs
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.tab').forEach((t) => {
          t.classList.toggle('active', t === btn);
          t.setAttribute('aria-selected', String(t === btn));
        });
        document.querySelectorAll('.tab-panel').forEach((p) => {
          p.classList.toggle('active', p.id === `tab-${target}`);
        });
        if (target === 'stores') renderStoreDirectory();
      });
    });

    // Display currency
    $('displayCurrencySelect').addEventListener('change', (e) => {
      state.displayCurrency = e.target.value;
      saveLocalDraft();
      renderAll();
    });

    // Build title
    $('activeBuildName').addEventListener('input', (e) => {
      state.buildName = e.target.value;
      saveLocalDraft();
    });

    // Autocomplete
    const compNameInput = $('compName');
    const acList = $('autocompleteList');
    let selectedCatalogId = null;

    compNameInput.addEventListener('input', () => {
      selectedCatalogId = null;
      const q = compNameInput.value.trim().toLowerCase();
      const catFilter = $('compCategory').value;
      if (q.length < 1) {
        acList.classList.add('hidden');
        return;
      }
      const matches = state.catalog.components
        .filter((c) => {
          const hay = `${c.name} ${c.brand} ${c.category}`.toLowerCase();
          return hay.includes(q);
        })
        .sort((a, b) => (a.category === catFilter ? -1 : 1) - (b.category === catFilter ? -1 : 1))
        .slice(0, 8);

      if (matches.length === 0) {
        acList.classList.add('hidden');
        return;
      }

      acList.innerHTML = matches
        .map(
          (m) => `
        <div class="ac-item" data-ac-id="${m.id}">
          <div>
            <div class="ac-name">${escapeHtml(m.name)}</div>
            <div class="ac-meta">${escapeHtml(catLabel(m.category))} • ≈ ${formatMoney(m.baseEur)}</div>
          </div>
        </div>`
        )
        .join('');
      acList.classList.remove('hidden');
    });

    acList.addEventListener('click', (e) => {
      const row = e.target.closest('.ac-item');
      if (!row) return;
      const comp = state.catalog.components.find((c) => c.id === row.dataset.acId);
      if (!comp) return;
      selectedCatalogId = comp.id;
      compNameInput.value = comp.name;
      $('compCategory').value = comp.category;
      acList.classList.add('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) acList.classList.add('hidden');
    });

    // Add component form
    $('addComponentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = compNameInput.value.trim();
      if (!name) return toast('Upišite naziv komponente.');
      const cat = $('compCategory').value;
      const qty = Math.max(1, parseInt($('compQty').value, 10) || 1);
      const target = $('compTarget').value ? Number($('compTarget').value) : null;

      state.items.push({
        id: uid(),
        catalogId: selectedCatalogId,
        name,
        category: cat,
        quantity: qty,
        included: true,
        targetPriceEur: target
      });
      selectedCatalogId = null;
      compNameInput.value = '';
      $('compQty').value = '1';
      $('compTarget').value = '';
      await runSearch();
      toast(`Dodano: ${name}`);
    });

    // Presets
    $('presetList').addEventListener('click', async (e) => {
      const btn = e.target.closest('.preset-btn');
      if (!btn) return;
      applyPreset(btn.dataset.preset, true);
      await runSearch();
    });

    // Country chips
    $('countryChips').addEventListener('click', async (e) => {
      const chip = e.target.closest('.country-chip');
      if (!chip) return;
      const code = chip.dataset.country;
      if (state.selectedCountries.includes(code)) {
        if (state.selectedCountries.length === 1) return toast('Barem jedna država mora biti odabrana.');
        state.selectedCountries = state.selectedCountries.filter((c) => c !== code);
      } else {
        state.selectedCountries.push(code);
      }
      renderCountryChips();
      await runSearch();
    });

    $('selectEuBtn').addEventListener('click', async () => {
      state.selectedCountries = state.catalog.countries.filter((c) => c.eu).map((c) => c.code);
      renderCountryChips();
      await runSearch();
    });

    $('selectAllCountriesBtn').addEventListener('click', async () => {
      state.selectedCountries = state.catalog.countries.map((c) => c.code);
      renderCountryChips();
      await runSearch();
    });

    $('destCountrySelect').addEventListener('change', async (e) => {
      state.destinationCountry = e.target.value;
      if (!state.selectedCountries.includes(state.destinationCountry)) {
        state.selectedCountries.push(state.destinationCountry);
        renderCountryChips();
      }
      await runSearch();
    });

    $('vatToggle').addEventListener('change', async (e) => {
      state.includeVatAdjustment = e.target.checked;
      await runSearch();
    });

    $('consolidateToggle').addEventListener('change', async (e) => {
      state.consolidateShipping = e.target.checked;
      await runSearch();
    });

    $('liveApiToggle').addEventListener('change', async (e) => {
      state.useLiveApi = e.target.checked;
      if (state.useLiveApi && !state.settings.activeProvider) {
        toast('Za live pretragu prvo unesite SerpAPI ili Google CSE ključ u Postavkama.');
        openSettingsModal();
        e.target.checked = false;
        state.useLiveApi = false;
        return;
      }
      updateStatusPills();
      await runSearch();
    });

    // Toolbar actions
    $('refreshSearchBtn').addEventListener('click', () => runSearch());
    $('clearBuildBtn').addEventListener('click', async () => {
      if (state.items.length === 0) return;
      state.items = [];
      state.expandedItems.clear();
      await runSearch();
      toast('Lista komponenti očišćena.');
    });

    const doSaveBuild = async () => {
      if (state.items.length === 0) return toast('Konfiguracija je prazna.');
      const res = await api('/api/builds', {
        method: 'POST',
        body: JSON.stringify({
          name: state.buildName || 'Moja konfiguracija',
          items: state.items,
          totalEur: state.analysis?.summary?.splitBuy?.grandTotalEur || 0,
          powerWatts: state.analysis?.compatibility?.power?.recommendedPsuWatts || 0,
          destinationCountry: state.destinationCountry
        })
      });
      state.savedBuilds = res.builds;
      renderSavedAndHistory();
      toast(`Konfiguracija "${state.buildName}" spremljena!`);
    };
    $('saveBuildBtn').addEventListener('click', doSaveBuild);
    $('saveBuildBtn2').addEventListener('click', doSaveBuild);

    const doSaveSnapshot = async () => {
      if (!state.analysis || state.analysis.summary.splitBuy.grandTotalEur <= 0) {
        return toast('Nema izračunatih cijena za praćenje.');
      }
      const res = await api('/api/history', {
        method: 'POST',
        body: JSON.stringify({
          buildName: state.buildName,
          totalEur: state.analysis.summary.splitBuy.grandTotalEur,
          localTotalEur: state.analysis.summary.localSummary?.grandTotalEur || 0,
          bestCountry: state.analysis.summary.bestCountry?.code || state.destinationCountry,
          itemsCount: state.analysis.summary.totalItems,
          itemPrices: state.analysis.items.map((i) => ({
            name: i.name,
            unitEur: i.bestOffer?.unitPriceEur ?? null
          }))
        })
      });
      state.history = res.history;
      renderSavedAndHistory();
      toast('Cijena zabilježena u povijest praćenja!');
    };
    $('saveSnapshotBtn').addEventListener('click', doSaveSnapshot);
    $('saveSnapshotBtn2').addEventListener('click', doSaveSnapshot);

    // Component table delegation
    $('componentsContainer').addEventListener('click', async (e) => {
      const expandBtn = e.target.closest('[data-expand]');
      if (expandBtn) {
        const id = expandBtn.dataset.expand;
        if (state.expandedItems.has(id)) state.expandedItems.delete(id);
        else state.expandedItems.add(id);
        renderComponentsTable();
        return;
      }

      const overrideBtn = e.target.closest('[data-override]');
      if (overrideBtn) {
        openPriceModal(overrideBtn.dataset.override);
        return;
      }

      const removeBtn = e.target.closest('[data-remove]');
      if (removeBtn) {
        const id = removeBtn.dataset.remove;
        state.items = state.items.filter((i) => i.id !== id);
        state.expandedItems.delete(id);
        await runSearch();
        return;
      }

      const qtyBtn = e.target.closest('[data-qty-delta]');
      if (qtyBtn) {
        const delta = parseInt(qtyBtn.dataset.qtyDelta, 10);
        const item = state.items.find((i) => i.id === qtyBtn.dataset.id);
        if (!item) return;
        item.quantity = Math.max(1, Math.min(20, (item.quantity || 1) + delta));
        await runSearch();
      }
    });

    $('componentsContainer').addEventListener('change', async (e) => {
      const inc = e.target.closest('[data-toggle-include]');
      if (!inc) return;
      const item = state.items.find((i) => i.id === inc.dataset.toggleInclude);
      if (!item) return;
      item.included = inc.checked;
      await runSearch();
    });

    // Power recalc
    $('recalcPowerBtn').addEventListener('click', () => runSearch());

    // Saved builds & history delegation
    $('savedBuildsList').addEventListener('click', async (e) => {
      const loadBtn = e.target.closest('[data-load-build]');
      if (loadBtn) {
        const b = state.savedBuilds.find((x) => x.id === loadBtn.dataset.loadBuild);
        if (!b) return;
        state.buildName = b.name;
        state.items = JSON.parse(JSON.stringify(b.items || []));
        state.destinationCountry = b.destinationCountry || state.destinationCountry;
        $('activeBuildName').value = state.buildName;
        $('destCountrySelect').value = state.destinationCountry;
        await runSearch();
        document.querySelector('.tab[data-tab="builder"]').click();
        toast(`Učitana konfiguracija: ${b.name}`);
        return;
      }
      const delBtn = e.target.closest('[data-del-build]');
      if (delBtn) {
        const res = await api(`/api/builds/${encodeURIComponent(delBtn.dataset.delBuild)}`, { method: 'DELETE' });
        state.savedBuilds = res.builds;
        renderSavedAndHistory();
        toast('Konfiguracija obrisana.');
      }
    });

    $('historyList').addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-hist]');
      if (!delBtn) return;
      const res = await api(`/api/history/${encodeURIComponent(delBtn.dataset.delHist)}`, { method: 'DELETE' });
      state.history = res.history;
      renderSavedAndHistory();
    });

    $('compareBuildA').addEventListener('change', renderBuildDiff);
    $('compareBuildB').addEventListener('change', renderBuildDiff);

    // Store directory filters
    $('directoryCountryFilter').addEventListener('change', renderStoreDirectory);
    $('directoryCompSelect').addEventListener('change', renderStoreDirectory);

    // Modal close handlers
    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.dataset.close));
    });

    // Bulk paste modal
    $('openBulkModalBtn').addEventListener('click', () => {
      $('bulkPreview').classList.add('hidden');
      openModal('bulkModal');
    });

    $('bulkPreviewBtn').addEventListener('click', async () => {
      const text = $('bulkTextarea').value;
      const res = await api('/api/parse', { method: 'POST', body: JSON.stringify({ text }) });
      const prev = $('bulkPreview');
      prev.classList.remove('hidden');
      prev.innerHTML = res.items.length
        ? res.items
            .map(
              (i) => `<div>• <strong>${i.quantity}x ${escapeHtml(i.name)}</strong> <span class="muted">(${catLabel(i.category)}${i.catalogId ? ', prepoznato ✓' : ', ručni unos'})</span></div>`
            )
            .join('')
        : '<div class="muted">Nema prepoznatih stavki.</div>';
    });

    const commitBulk = async (replace) => {
      const text = $('bulkTextarea').value;
      const res = await api('/api/parse', { method: 'POST', body: JSON.stringify({ text }) });
      if (!res.items.length) return toast('Unesite barem jednu komponentu.');
      if (replace) state.items = res.items;
      else state.items.push(...res.items);
      closeModal('bulkModal');
      await runSearch();
      toast(`Dodano ${res.items.length} komponenti iz liste!`);
    };
    $('bulkAppendBtn').addEventListener('click', () => commitBulk(false));
    $('bulkReplaceBtn').addEventListener('click', () => commitBulk(true));

    // Custom price modal
    $('customPriceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = $('cpKey').value;
      const payload = {
        key,
        price: Number($('cpPrice').value),
        currency: $('cpCurrency').value,
        country: $('cpCountry').value,
        storeName: $('cpStore').value.trim() || 'Moj unos',
        url: $('cpUrl').value.trim(),
        shipping: $('cpShipping').value
      };
      const res = await api('/api/custom-prices', { method: 'POST', body: JSON.stringify(payload) });
      state.customPrices = res.customPrices;
      closeModal('priceModal');
      await runSearch();
      toast('Vaša pronađena cijena je spremljena i uračunata!');
    });

    $('cpDeleteBtn').addEventListener('click', async () => {
      const key = $('cpKey').value;
      const res = await api(`/api/custom-prices/${encodeURIComponent(key)}`, { method: 'DELETE' });
      state.customPrices = res.customPrices;
      closeModal('priceModal');
      await runSearch();
      toast('Korisnički unos cijene uklonjen.');
    });

    // Settings modal
    $('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = {
        electricityPricePerKwh: Number($('setElec').value),
        hoursPerDay: Number($('setHours').value)
      };
      if ($('setSerpKey').value.trim()) body.serpApiKey = $('setSerpKey').value.trim();
      if ($('setCseKey').value.trim()) body.googleCseKey = $('setCseKey').value.trim();
      if ($('setCseCx').value.trim()) body.googleCseCx = $('setCseCx').value.trim();

      const res = await api('/api/settings', { method: 'POST', body: JSON.stringify(body) });
      state.settings = res.settings;
      $('elecPriceInput').value = state.settings.electricityPricePerKwh;
      $('hoursPerDayInput').value = state.settings.hoursPerDay;
      $('setSerpKey').value = '';
      $('setCseKey').value = '';
      closeModal('settingsModal');
      updateStatusPills();
      await runSearch();
      toast('Postavke spremljene!');
    });

    // Export modal
    $('expCsvBtn').addEventListener('click', exportCsv);
    $('expJsonBtn').addEventListener('click', exportJson);
    $('expMdBtn').addEventListener('click', exportMarkdown);
    $('expShareBtn').addEventListener('click', copyShareLink);
    $('expPrintBtn').addEventListener('click', () => {
      closeModal('exportModal');
      setTimeout(() => window.print(), 150);
    });
    $('importJsonInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!Array.isArray(data.items)) throw new Error('Nedostaje polje items.');
        state.buildName = data.name || 'Uvezena konfiguracija';
        state.items = data.items;
        if (data.destinationCountry) state.destinationCountry = data.destinationCountry;
        $('activeBuildName').value = state.buildName;
        $('destCountrySelect').value = state.destinationCountry;
        closeModal('exportModal');
        await runSearch();
        toast('Konfiguracija uspješno uvezena!');
      } catch (err) {
        toast(`Greška pri uvozu JSON-a: ${err.message}`);
      } finally {
        e.target.value = '';
      }
    });
  }

  function openSettingsModal() {
    $('setElec').value = state.settings.electricityPricePerKwh ?? 0.17;
    $('setHours').value = state.settings.hoursPerDay ?? 5;
    $('setSerpStatus').textContent = state.settings.serpApiConfigured
      ? '✓ SerpAPI ključ je konfiguriran.'
      : 'Nije konfiguriran (opcionalno).';
    openModal('settingsModal');
  }

  init().catch((err) => {
    console.error(err);
    toast(`Greška pri pokretanju aplikacije: ${err.message}`);
  });
})();

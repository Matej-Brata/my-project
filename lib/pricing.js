'use strict';

const {
  COUNTRIES,
  STORES,
  getCountryByCode,
  getComponentById,
  buildSearchUrl,
  findCatalogMatch
} = require('./catalog');
const { convert, FALLBACK_RATES } = require('./currency');

// Deterministički pseudo-slučajni pomak temeljen na nazivu komponente i trgovine
// kako bi referentne procjene bile stabilne i realistične između osvježavanja.
function stableVariance(seedStr, range = 0.045) {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const norm = ((hash >>> 0) % 10000) / 10000; // 0..1
  return (norm * 2 - 1) * range;
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/**
 * Izračunava dodatni PDV/carinu/špediciju kada se naručuje iz zemlje `fromCountry`
 * u odredišnu zemlju `destCountry`.
 */
function calculateImportTaxes(basePriceEur, fromCountry, destCountry, applyImportTaxes = true) {
  if (!applyImportTaxes || fromCountry.code === destCountry.code) {
    return { vatAdjustmentEur: 0, dutyEur: 0, handlingFeeEur: 0, note: '' };
  }

  // Unutar EU nema carine; kod većih trgovaca (npr. Amazon) može se korigirati razlika PDV-a
  if (fromCountry.eu && destCountry.eu) {
    const vatDiff = destCountry.vat - fromCountry.vat;
    if (vatDiff > 0.005) {
      // Konzervativna napomena/korekcija samo kad je odredište s višim PDV-om
      const vatAdj = round2(basePriceEur * (vatDiff / (1 + fromCountry.vat)));
      return {
        vatAdjustmentEur: vatAdj,
        dutyEur: 0,
        handlingFeeEur: 0,
        note: `EU razlika PDV-a (${Math.round(fromCountry.vat * 100)}% → ${Math.round(destCountry.vat * 100)}%) kod trgovaca iznad EU praga`
      };
    }
    return { vatAdjustmentEur: 0, dutyEur: 0, handlingFeeEur: 0, note: 'EU tržište — bez carine' };
  }

  // Izvan EU → EU (ili obrnuto): izračunaj uvozni PDV na vrijednost + carinu (0% za većinu IT opreme) + naknadu
  const netPriceEur = basePriceEur / (1 + (fromCountry.vat || 0));
  const vatEur = round2(netPriceEur * (destCountry.vat || 0));
  const dutyEur = round2(netPriceEur * (fromCountry.dutyRate || 0));
  const handlingFeeEur = fromCountry.importFeeEur || 15;

  return {
    vatAdjustmentEur: vatEur,
    dutyEur,
    handlingFeeEur,
    note: `Izvan EU: procjena uvoznog PDV-a (${Math.round((destCountry.vat || 0) * 100)}%), carine (${Math.round((fromCountry.dutyRate || 0) * 100)}%) i posredovanja`
  };
}

/**
 * Gradi ponude za jednu komponentu iz odabranih država/trgovina.
 */
function buildOffersForItem(item, options) {
  const {
    countries,
    stores,
    destCountry,
    rates = FALLBACK_RATES,
    includeVatAdjustment = true,
    customPrices = {},
    liveOffers = []
  } = options;

  const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
  const catalogComp = item.catalogId
    ? getComponentById(item.catalogId)
    : findCatalogMatch(item.name);

  const query = item.name || (catalogComp ? catalogComp.name : '');
  const baseEur = catalogComp ? catalogComp.baseEur : null;
  const userOverride = customPrices[item.id] || customPrices[query.toLowerCase()];

  const countryMap = new Map(countries.map((c) => [c.code, c]));
  const offers = [];

  // 1) Stvarne live API ponude (ako je konfiguriran SerpAPI / Google CSE)
  for (const live of liveOffers) {
    const country = countryMap.get(live.country) || getCountryByCode(live.country);
    if (!country) continue;

    const unitBaseEur = convert(live.priceLocal, live.currency || country.currency, 'EUR', rates);
    const taxes = calculateImportTaxes(
      unitBaseEur * qty,
      country,
      destCountry,
      includeVatAdjustment
    );
    // Uvoznu naknadu raspodjeljujemo po stavci samo za prikaz pojedinačne ponude
    const singleShippingEur =
      country.code === destCountry.code &&
      country.shippingFreeThresholdEur &&
      unitBaseEur * qty >= country.shippingFreeThresholdEur
        ? 0
        : country.shippingBaseEur + Math.max(0, qty - 1) * country.shippingPerExtraEur;

    const totalTaxEur = taxes.vatAdjustmentEur + taxes.dutyEur + taxes.handlingFeeEur;

    offers.push({
      id: `live-${live.store || 'web'}-${offers.length}`,
      storeId: live.storeId || `live_${String(live.store || 'web').toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      storeName: live.store || 'Web trgovina',
      storeDomain: live.domain || '',
      storeType: 'live',
      country: country.code,
      countryName: country.name,
      flag: country.flag,
      eu: country.eu,
      reliability: 4,
      currency: live.currency || country.currency,
      unitPriceLocal: round2(live.priceLocal),
      unitPriceEur: round2(unitBaseEur),
      subtotalEur: round2(unitBaseEur * qty),
      shippingEur: round2(singleShippingEur),
      taxEur: round2(taxes.vatAdjustmentEur),
      dutyEur: round2(taxes.dutyEur),
      handlingFeeEur: round2(taxes.handlingFeeEur),
      landedTotalEur: round2(unitBaseEur * qty + singleShippingEur + totalTaxEur),
      taxNote: taxes.note,
      deliveryDays: country.deliveryDays,
      url: live.url || `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      source: 'live',
      sourceLabel: 'API uživo',
      title: live.title || query
    });
  }

  // 2) Korisnički ručni unos cijene (ako postoji)
  if (userOverride && Number(userOverride.price) > 0) {
    const cCode = userOverride.country || destCountry.code;
    const country = getCountryByCode(cCode);
    const curr = userOverride.currency || country.currency || 'EUR';
    const unitBaseEur = convert(Number(userOverride.price), curr, 'EUR', rates);
    const taxes = calculateImportTaxes(
      unitBaseEur * qty,
      country,
      destCountry,
      includeVatAdjustment
    );
    const shippingEur =
      userOverride.shipping !== undefined && userOverride.shipping !== ''
        ? Number(userOverride.shipping)
        : country.code === destCountry.code &&
          country.shippingFreeThresholdEur &&
          unitBaseEur * qty >= country.shippingFreeThresholdEur
        ? 0
        : country.shippingBaseEur + Math.max(0, qty - 1) * country.shippingPerExtraEur;

    offers.push({
      id: `user-${item.id}`,
      storeId: userOverride.storeId || 'user_custom',
      storeName: userOverride.storeName || 'Korisnički unos',
      storeDomain: '',
      storeType: 'user',
      country: country.code,
      countryName: country.name,
      flag: country.flag,
      eu: country.eu,
      reliability: 5,
      currency: curr,
      unitPriceLocal: round2(Number(userOverride.price)),
      unitPriceEur: round2(unitBaseEur),
      subtotalEur: round2(unitBaseEur * qty),
      shippingEur: round2(shippingEur),
      taxEur: round2(taxes.vatAdjustmentEur),
      dutyEur: round2(taxes.dutyEur),
      handlingFeeEur: round2(taxes.handlingFeeEur),
      landedTotalEur: round2(
        unitBaseEur * qty + shippingEur + taxes.vatAdjustmentEur + taxes.dutyEur + taxes.handlingFeeEur
      ),
      taxNote: taxes.note || 'Cijena koju ste ručno unijeli',
      deliveryDays: country.deliveryDays,
      url: userOverride.url || buildSearchUrl(stores[0] || STORES[0], query),
      source: 'user',
      sourceLabel: 'Korisnički unos',
      title: query
    });
  }

  // 3) Referentni katalog + izravni linkovi za sve odabrane trgovine
  for (const store of stores) {
    const country = countryMap.get(store.country);
    if (!country) continue;

    const searchUrl = buildSearchUrl(store, query);
    if (baseEur === null) {
      // Nepoznata komponenta bez API ključa: vrati samo direktan link za pretragu
      offers.push({
        id: `link-${store.id}-${item.id}`,
        storeId: store.id,
        storeName: store.name,
        storeDomain: store.domain,
        storeType: store.type,
        country: country.code,
        countryName: country.name,
        flag: country.flag,
        eu: country.eu,
        reliability: store.reliability,
        currency: country.currency,
        unitPriceLocal: null,
        unitPriceEur: null,
        subtotalEur: null,
        shippingEur: round2(country.shippingBaseEur),
        taxEur: 0,
        dutyEur: 0,
        handlingFeeEur: 0,
        landedTotalEur: null,
        taxNote: country.note,
        deliveryDays: country.deliveryDays,
        url: searchUrl,
        source: 'link_only',
        sourceLabel: 'Izravna pretraga',
        title: query
      });
      continue;
    }

    const variance = stableVariance(`${query.toLowerCase()}::${store.id}`, 0.045);
    const estEur = Math.max(5, baseEur * country.priceFactor * store.priceMod * (1 + variance));
    const unitPriceLocal = convert(estEur, 'EUR', country.currency, rates);
    const subtotalEur = estEur * qty;

    const taxes = calculateImportTaxes(subtotalEur, country, destCountry, includeVatAdjustment);
    const singleShippingEur =
      country.code === destCountry.code &&
      country.shippingFreeThresholdEur &&
      subtotalEur >= country.shippingFreeThresholdEur
        ? 0
        : country.shippingBaseEur + Math.max(0, qty - 1) * country.shippingPerExtraEur;

    const totalTaxEur = taxes.vatAdjustmentEur + taxes.dutyEur + taxes.handlingFeeEur;

    offers.push({
      id: `est-${store.id}-${item.id}`,
      storeId: store.id,
      storeName: store.name,
      storeDomain: store.domain,
      storeType: store.type,
      country: country.code,
      countryName: country.name,
      flag: country.flag,
      eu: country.eu,
      reliability: store.reliability,
      currency: country.currency,
      unitPriceLocal: round2(unitPriceLocal),
      unitPriceEur: round2(estEur),
      subtotalEur: round2(subtotalEur),
      shippingEur: round2(singleShippingEur),
      taxEur: round2(taxes.vatAdjustmentEur),
      dutyEur: round2(taxes.dutyEur),
      handlingFeeEur: round2(taxes.handlingFeeEur),
      landedTotalEur: round2(subtotalEur + singleShippingEur + totalTaxEur),
      taxNote: taxes.note,
      deliveryDays: country.deliveryDays,
      url: searchUrl,
      source: 'estimate',
      sourceLabel: 'Referentna procjena',
      title: catalogComp ? catalogComp.name : query
    });
  }

  // Sortiraj: prvo ponude s cijenom po landedTotalEur, zatim link-only
  offers.sort((a, b) => {
    const aHas = a.landedTotalEur !== null;
    const bHas = b.landedTotalEur !== null;
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    if (!aHas && !bHas) return 0;
    // Prioritiziraj live i korisnički unos samo ako je cijena blizu? Ne, korisnik želi najjeftiniju cijenu jasno vidjeti
    return a.landedTotalEur - b.landedTotalEur;
  });

  // Izračunaj statistike
  const priced = offers.filter((o) => o.unitPriceEur !== null);
  let stats = null;
  if (priced.length > 0) {
    const unitPrices = priced.map((o) => o.unitPriceEur);
    const min = Math.min(...unitPrices);
    const max = Math.max(...unitPrices);
    const avg = unitPrices.reduce((s, v) => s + v, 0) / unitPrices.length;
    stats = {
      minUnitEur: round2(min),
      avgUnitEur: round2(avg),
      maxUnitEur: round2(max),
      offersCount: priced.length
    };
  }

  // Najbolja ponuda: ako postoji korisnički unos, stavi ga kao preferirani izbor ili najjeftiniji
  const userOffer = offers.find((o) => o.source === 'user');
  const bestOffer = userOffer || priced[0] || offers[0] || null;
  const cheapestOffer = priced[0] || null;

  const targetPriceEur = item.targetPriceEur ? Number(item.targetPriceEur) : null;
  const targetHit =
    targetPriceEur && bestOffer && bestOffer.unitPriceEur !== null
      ? bestOffer.unitPriceEur <= targetPriceEur
      : false;

  return {
    id: item.id,
    name: item.name || (catalogComp ? catalogComp.name : 'Nepoznata komponenta'),
    category: item.category || (catalogComp ? catalogComp.category : 'other'),
    catalogId: catalogComp ? catalogComp.id : null,
    specs: catalogComp ? catalogComp.specs : null,
    quantity: qty,
    included: item.included !== false,
    notes: item.notes || '',
    targetPriceEur,
    targetHit,
    hasUserOverride: Boolean(userOffer),
    hasLiveOffers: liveOffers.length > 0,
    matchedCatalog: Boolean(catalogComp),
    bestOffer,
    cheapestOffer,
    stats,
    offers
  };
}

/**
 * Izračunava konsolidiranu dostavu i uvozne naknade grupirane po (drzava, trgovina)
 */
function calculateConsolidatedTotals(selectedEntries, destCountry, includeVatAdjustment = true) {
  const groups = new Map();

  let partsSubtotalEur = 0;
  let unpricedCount = 0;

  for (const entry of selectedEntries) {
    const offer = entry.offer;
    if (!offer || offer.subtotalEur === null) {
      unpricedCount++;
      continue;
    }
    partsSubtotalEur += offer.subtotalEur;

    const groupKey = `${offer.country}::${offer.storeId}`;
    if (!groups.has(groupKey)) {
      const country = getCountryByCode(offer.country);
      groups.set(groupKey, {
        country: country.code,
        countryName: country.name,
        flag: country.flag,
        eu: country.eu,
        storeId: offer.storeId,
        storeName: offer.storeName,
        itemsCount: 0,
        subtotalEur: 0,
        hasExplicitShipping: false,
        explicitShippingEur: 0
      });
    }
    const g = groups.get(groupKey);
    g.itemsCount += entry.quantity;
    g.subtotalEur += offer.subtotalEur;
    if (offer.source === 'user') {
      g.hasExplicitShipping = true;
      g.explicitShippingEur += offer.shippingEur;
    }
  }

  let shippingEur = 0;
  let taxEur = 0;
  let dutyEur = 0;
  let handlingFeeEur = 0;
  const shipments = [];

  for (const g of groups.values()) {
    const country = getCountryByCode(g.country);
    let grpShipping = 0;
    if (g.hasExplicitShipping) {
      grpShipping = g.explicitShippingEur;
    } else if (
      country.code === destCountry.code &&
      country.shippingFreeThresholdEur &&
      g.subtotalEur >= country.shippingFreeThresholdEur
    ) {
      grpShipping = 0;
    } else {
      grpShipping = country.shippingBaseEur + Math.max(0, g.itemsCount - 1) * country.shippingPerExtraEur;
    }

    const taxes = calculateImportTaxes(g.subtotalEur, country, destCountry, includeVatAdjustment);
    shippingEur += grpShipping;
    taxEur += taxes.vatAdjustmentEur;
    dutyEur += taxes.dutyEur;
    handlingFeeEur += taxes.handlingFeeEur;

    shipments.push({
      country: g.country,
      countryName: g.countryName,
      flag: g.flag,
      storeName: g.storeName,
      itemsCount: g.itemsCount,
      subtotalEur: round2(g.subtotalEur),
      shippingEur: round2(grpShipping),
      taxEur: round2(taxes.vatAdjustmentEur + taxes.dutyEur + taxes.handlingFeeEur),
      totalEur: round2(
        g.subtotalEur + grpShipping + taxes.vatAdjustmentEur + taxes.dutyEur + taxes.handlingFeeEur
      )
    });
  }

  return {
    partsSubtotalEur: round2(partsSubtotalEur),
    shippingEur: round2(shippingEur),
    taxEur: round2(taxEur),
    dutyEur: round2(dutyEur),
    handlingFeeEur: round2(handlingFeeEur),
    grandTotalEur: round2(partsSubtotalEur + shippingEur + taxEur + dutyEur + handlingFeeEur),
    shipmentsCount: shipments.length,
    unpricedCount,
    shipments
  };
}

/**
 * Glavna analiza konfiguracije preko svih odabranih država i trgovina.
 */
function analyzeBuild(items, options = {}) {
  const destCountry = getCountryByCode(options.destinationCountry || 'HR');
  const selectedCodes =
    Array.isArray(options.countries) && options.countries.length > 0
      ? options.countries.map((c) => String(c).toUpperCase())
      : COUNTRIES.map((c) => c.code);

  const allowedCountries = COUNTRIES.filter((c) => selectedCodes.includes(c.code));
  const allowedStores = STORES.filter((s) => selectedCodes.includes(s.country));
  const rates = options.rates || FALLBACK_RATES;
  const displayCurrency = String(options.displayCurrency || 'EUR').toUpperCase();
  const includeVatAdjustment = options.includeVatAdjustment !== false;
  const consolidateShipping = options.consolidateShipping !== false;
  const customPrices = options.customPrices || {};
  const liveOffersByItem = options.liveOffersByItem || {};

  const analyzedItems = items.map((item) =>
    buildOffersForItem(item, {
      countries: allowedCountries,
      stores: allowedStores,
      destCountry,
      rates,
      includeVatAdjustment,
      customPrices,
      liveOffers: liveOffersByItem[item.id] || []
    })
  );

  const activeItems = analyzedItems.filter((i) => i.included);

  // Strategija 1: Split buy (najbolja ponuda za svaku komponentu posebno)
  const splitEntries = activeItems.map((i) => ({
    quantity: i.quantity,
    offer: i.bestOffer && i.bestOffer.subtotalEur !== null ? i.bestOffer : null
  }));
  const splitBuy = consolidateShipping
    ? calculateConsolidatedTotals(splitEntries, destCountry, includeVatAdjustment)
    : (() => {
        let parts = 0;
        let ship = 0;
        let tax = 0;
        let duty = 0;
        let handling = 0;
        let unpriced = 0;
        for (const e of splitEntries) {
          if (!e.offer) {
            unpriced++;
            continue;
          }
          parts += e.offer.subtotalEur;
          ship += e.offer.shippingEur;
          tax += e.offer.taxEur;
          duty += e.offer.dutyEur;
          handling += e.offer.handlingFeeEur;
        }
        return {
          partsSubtotalEur: round2(parts),
          shippingEur: round2(ship),
          taxEur: round2(tax),
          dutyEur: round2(duty),
          handlingFeeEur: round2(handling),
          grandTotalEur: round2(parts + ship + tax + duty + handling),
          shipmentsCount: splitEntries.filter((e) => e.offer).length,
          unpricedCount: unpriced,
          shipments: []
        };
      })();

  // Strategija 2: Usporedba po pojedinačnoj državi
  const byCountry = [];
  for (const country of allowedCountries) {
    const entries = activeItems.map((item) => {
      const offersInCountry = item.offers.filter(
        (o) => o.country === country.code && o.subtotalEur !== null
      );
      // Ako u državi postoji korisnički unos, daj mu prednost
      const userOffer = offersInCountry.find((o) => o.source === 'user');
      return {
        quantity: item.quantity,
        offer: userOffer || offersInCountry[0] || null
      };
    });

    const totals = calculateConsolidatedTotals(entries, destCountry, includeVatAdjustment);
    if (totals.partsSubtotalEur > 0) {
      byCountry.push({
        code: country.code,
        name: country.name,
        flag: country.flag,
        eu: country.eu,
        currency: country.currency,
        deliveryDays: country.deliveryDays,
        note: country.note,
        ...totals
      });
    }
  }
  byCountry.sort((a, b) => a.grandTotalEur - b.grandTotalEur);

  // Strategija 3: Usporedba po pojedinačnoj trgovini (samo one koje pokrivaju sve cijenjene komponente)
  const pricedActiveCount = activeItems.filter((i) => i.bestOffer && i.bestOffer.subtotalEur !== null).length;
  const byStore = [];
  for (const store of allowedStores) {
    const entries = activeItems.map((item) => {
      const offer = item.offers.find((o) => o.storeId === store.id && o.subtotalEur !== null);
      return { quantity: item.quantity, offer: offer || null };
    });
    const covered = entries.filter((e) => e.offer).length;
    if (covered === 0 || covered < pricedActiveCount) continue;
    const country = getCountryByCode(store.country);
    const totals = calculateConsolidatedTotals(entries, destCountry, includeVatAdjustment);
    byStore.push({
      storeId: store.id,
      storeName: store.name,
      country: country.code,
      countryName: country.name,
      flag: country.flag,
      eu: country.eu,
      reliability: store.reliability,
      ...totals
    });
  }
  byStore.sort((a, b) => a.grandTotalEur - b.grandTotalEur);

  // Raspodjela po kategorijama
  const categoryBreakdownMap = new Map();
  for (const item of activeItems) {
    const subtotal = item.bestOffer && item.bestOffer.subtotalEur !== null ? item.bestOffer.subtotalEur : 0;
    if (subtotal <= 0) continue;
    categoryBreakdownMap.set(item.category, (categoryBreakdownMap.get(item.category) || 0) + subtotal);
  }
  const categoryBreakdown = Array.from(categoryBreakdownMap.entries())
    .map(([category, eur]) => ({
      category,
      eur: round2(eur),
      percent: splitBuy.partsSubtotalEur > 0 ? round2((eur / splitBuy.partsSubtotalEur) * 100) : 0
    }))
    .sort((a, b) => b.eur - a.eur);

  // Lokalna usporedba (savings vs HR ili odredišna država)
  const localSummary = byCountry.find((c) => c.code === destCountry.code) || null;
  const savingsVsLocalEur =
    localSummary && splitBuy.grandTotalEur > 0
      ? round2(localSummary.grandTotalEur - splitBuy.grandTotalEur)
      : 0;

  return {
    destinationCountry: {
      code: destCountry.code,
      name: destCountry.name,
      flag: destCountry.flag,
      vat: destCountry.vat,
      eu: destCountry.eu
    },
    displayCurrency,
    includeVatAdjustment,
    consolidateShipping,
    items: analyzedItems,
    summary: {
      totalItems: activeItems.length,
      totalQuantity: activeItems.reduce((s, i) => s + i.quantity, 0),
      splitBuy,
      bestCountry: byCountry[0] || null,
      bestStore: byStore[0] || null,
      localSummary,
      savingsVsLocalEur,
      targetHits: analyzedItems.filter((i) => i.targetHit).length
    },
    byCountry,
    byStore: byStore.slice(0, 12),
    categoryBreakdown
  };
}

module.exports = {
  stableVariance,
  round2,
  calculateImportTaxes,
  buildOffersForItem,
  calculateConsolidatedTotals,
  analyzeBuild
};

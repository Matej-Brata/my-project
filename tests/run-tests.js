'use strict';

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { COUNTRIES, STORES, COMPONENTS, PRESETS, findCatalogMatch, buildSearchUrl } = require('../lib/catalog');
const { convert, FALLBACK_RATES } = require('../lib/currency');
const { calculateImportTaxes, analyzeBuild } = require('../lib/pricing');
const { checkCompatibility } = require('../lib/compatibility');
const { parseBulkList, guessCategory } = require('../lib/parser');
const { extractPriceFromSnippet } = require('../lib/liveSearch');
const { createServer } = require('../server');

describe('Katalog i pretraživanje', () => {
  it('sadrži države, trgovine, komponente i predloške', () => {
    assert.ok(COUNTRIES.length >= 10);
    assert.ok(STORES.length >= 30);
    assert.ok(COMPONENTS.length >= 60);
    assert.ok(PRESETS.length >= 4);
  });

  it('svaka trgovina pripada postojećoj državi i ima ispravan URL predložak', () => {
    const codes = new Set(COUNTRIES.map((c) => c.code));
    for (const store of STORES) {
      assert.ok(codes.has(store.country), `Nepoznata država ${store.country} za ${store.name}`);
      assert.ok(store.searchUrl.includes('{q}'), `Nedostaje {q} u URL-u za ${store.name}`);
      const url = buildSearchUrl(store, 'Ryzen 7 7800X3D');
      assert.ok(url.startsWith('https://'));
      assert.ok(url.includes('7800X3D'));
    }
  });

  it('prepoznaje komponente neovisno o velikim/malim slovima', () => {
    const m = findCatalogMatch('ryzen 7 7800x3d');
    assert.ok(m);
    assert.equal(m.id, 'cpu-r7-7800x3d');

    const m2 = findCatalogMatch('RTX 4070 Super');
    assert.ok(m2);
    assert.equal(m2.category, 'gpu');
  });
});

describe('Konverzija valuta i porezi/carina', () => {
  it('ispravno pretvara valute preko EUR', () => {
    const usd = convert(100, 'EUR', 'USD', FALLBACK_RATES);
    assert.equal(Math.round(usd), Math.round(100 * FALLBACK_RATES.USD));
    const back = convert(usd, 'USD', 'EUR', FALLBACK_RATES);
    assert.ok(Math.abs(back - 100) < 0.01);
  });

  it('ne dodaje carinu unutar EU, ali dodaje uvozni PDV/naknadu izvan EU', () => {
    const hr = COUNTRIES.find((c) => c.code === 'HR');
    const si = COUNTRIES.find((c) => c.code === 'SI');
    const us = COUNTRIES.find((c) => c.code === 'US');

    const euTax = calculateImportTaxes(500, si, hr, true);
    assert.equal(euTax.dutyEur, 0);
    assert.equal(euTax.handlingFeeEur, 0);

    const usTax = calculateImportTaxes(500, us, hr, true);
    assert.ok(usTax.vatAdjustmentEur > 100);
    assert.ok(usTax.handlingFeeEur > 0);
  });
});

describe('Izračun ukupne cijene i optimizacija', () => {
  it('izračunava split-buy, usporedbu po državama i po trgovinama', () => {
    const items = [
      { id: '1', catalogId: 'cpu-r5-7600', name: 'AMD Ryzen 5 7600', category: 'cpu', quantity: 1, included: true },
      { id: '2', catalogId: 'gpu-rtx4070s', name: 'NVIDIA GeForce RTX 4070 Super 12GB', category: 'gpu', quantity: 1, included: true },
      { id: '3', catalogId: 'ssd-lexar-nm790-2tb', name: 'Lexar NM790 2TB NVMe PCIe 4.0', category: 'storage', quantity: 2, included: true }
    ];

    const res = analyzeBuild(items, {
      destinationCountry: 'HR',
      countries: ['HR', 'DE', 'AT', 'US'],
      rates: FALLBACK_RATES,
      includeVatAdjustment: true,
      consolidateShipping: true
    });

    assert.equal(res.summary.totalItems, 3);
    assert.equal(res.summary.totalQuantity, 4);
    assert.ok(res.summary.splitBuy.grandTotalEur > 900);
    assert.ok(res.byCountry.length === 4);
    assert.ok(res.byStore.length > 0);
    assert.ok(res.categoryBreakdown.length === 3);
    assert.ok(res.summary.splitBuy.grandTotalEur <= res.byStore[0].grandTotalEur + 0.01);
  });

  it('podržava korisnički unos cijene i ciljanu cijenu (target alert)', () => {
    const items = [
      { id: 'a', catalogId: 'cpu-r5-7600', name: 'AMD Ryzen 5 7600', category: 'cpu', quantity: 1, included: true, targetPriceEur: 170 }
    ];
    const res = analyzeBuild(items, {
      destinationCountry: 'HR',
      countries: ['HR', 'DE'],
      customPrices: {
        'amd ryzen 5 7600': { price: 155, currency: 'EUR', country: 'HR', storeName: 'Akcija HR', shipping: 0 }
      }
    });
    assert.equal(res.items[0].bestOffer.source, 'user');
    assert.equal(res.items[0].bestOffer.unitPriceEur, 155);
    assert.equal(res.items[0].targetHit, true);
  });

  it('vraća izravne linkove za nepoznatu prilagođenu komponentu', () => {
    const items = [{ id: 'custom-1', name: 'Super Tajna Custom Kartica XYZ', category: 'gpu', quantity: 1, included: true }];
    const res = analyzeBuild(items, { countries: ['HR', 'DE'] });
    assert.equal(res.items[0].matchedCatalog, false);
    assert.ok(res.items[0].offers.length >= 10);
    assert.equal(res.items[0].offers[0].source, 'link_only');
    assert.ok(res.items[0].offers[0].url.includes('Super%20Tajna'));
  });
});

describe('Provjera kompatibilnosti i potrošnje', () => {
  it('otkriva nekompatibilan socket i DDR tip', () => {
    const bad = checkCompatibility([
      { catalogId: 'cpu-r7-7800x3d', name: 'Ryzen 7 7800X3D', included: true },
      { catalogId: 'mbo-b550m-pro4', name: 'ASRock B550M Pro4', included: true },
      { catalogId: 'ram-32-ddr5-6000-gskill', name: 'DDR5 32GB', included: true }
    ]);
    assert.equal(bad.status, 'error');
    assert.ok(bad.errorCount >= 2);
  });

  it('potvrđuje kompatibilnost za Sweet Spot predložak', () => {
    const preset = PRESETS.find((p) => p.id === 'sweet-spot-1440p');
    const items = preset.items.map((pi) => ({ ...pi, included: true }));
    const res = checkCompatibility(items, 0.18, 6);
    assert.equal(res.status, 'ok');
    assert.equal(res.errorCount, 0);
    assert.ok(res.power.recommendedPsuWatts >= 600);
    assert.ok(res.power.costPerYearEur > 0);
  });
});

describe('Parser teksta i cijena', () => {
  it('parsira višerednu konfiguraciju s količinama i oznakama', () => {
    const items = parseBulkList('CPU: Ryzen 7 7800X3D\n2x Lexar NM790 2TB\n- RTX 4070 Super - 619€\nNeka custom stvar (3 kom)');
    assert.equal(items.length, 4);
    assert.equal(items[0].catalogId, 'cpu-r7-7800x3d');
    assert.equal(items[1].quantity, 2);
    assert.equal(items[2].category, 'gpu');
    assert.equal(items[3].quantity, 3);
    assert.equal(guessCategory('Corsair RM850x 850W'), 'psu');
  });

  it('izvlači cijenu i valutu iz teksta', () => {
    assert.deepEqual(extractPriceFromSnippet('Cijena: 439,99 € u trgovini'), { price: 439.99, currency: 'EUR' });
    assert.deepEqual(extractPriceFromSnippet('Only $599.00 on sale'), { price: 599, currency: 'USD' });
  });
});

describe('HTTP REST API', () => {
  const server = createServer();
  let baseUrl = '';
  const dataStorePath = path.join(__dirname, '..', 'data', 'store.json');
  const hadStore = fs.existsSync(dataStorePath);
  const originalStore = hadStore ? fs.readFileSync(dataStorePath, 'utf8') : null;

  after(() => {
    server.close();
    if (hadStore) fs.writeFileSync(dataStorePath, originalStore, 'utf8');
    else if (fs.existsSync(dataStorePath)) fs.unlinkSync(dataStorePath);
  });

  it('pokreće server i odgovara na ključne rute', async () => {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.ok, true);

    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('PC Cjenik'));

    const searchRes = await fetch(`${baseUrl}/api/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: 't1', catalogId: 'cpu-r5-7600', name: 'AMD Ryzen 5 7600', category: 'cpu', quantity: 1, included: true }],
        countries: ['HR', 'DE', 'US'],
        destinationCountry: 'HR'
      })
    });
    const searchData = await searchRes.json();
    assert.equal(searchRes.status, 200);
    assert.ok(searchData.summary.splitBuy.grandTotalEur > 100);
    assert.ok(searchData.compatibility);

    const saveRes = await fetch(`${baseUrl}/api/builds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test PC', items: [], totalEur: 1234 })
    });
    const saveData = await saveRes.json();
    assert.equal(saveData.build.name, 'Test PC');

    const delRes = await fetch(`${baseUrl}/api/builds/${saveData.build.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    // Path traversal zaštita
    const travRes = await fetch(`${baseUrl}/../server.js`);
    assert.ok([200, 403, 404].includes(travRes.status));
    const travBody = await travRes.text();
    assert.ok(!travBody.includes('loadDotEnv'));
  });
});

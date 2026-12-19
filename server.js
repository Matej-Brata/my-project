'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { CATEGORIES, COUNTRIES, STORES, COMPONENTS, PRESETS } = require('./lib/catalog');
const { getRates, CURRENCY_SYMBOLS } = require('./lib/currency');
const { analyzeBuild } = require('./lib/pricing');
const { checkCompatibility } = require('./lib/compatibility');
const { runLiveSearchForItems } = require('./lib/liveSearch');
const { parseBulkList } = require('./lib/parser');
const { getStore, saveStore, getSettings, saveSettings, getPublicSettings } = require('./lib/storage');

// Minimalni ugrađeni .env učitavač (bez vanjskih paketa)
function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}
loadDotEnv();

const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('Zahtjev je prevelik.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error('Neispravan JSON format.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try {
    rel = decodeURIComponent(rel);
  } catch (_) {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!safePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    const fallback = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(fallback)) {
      const html = fs.readFileSync(fallback);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    res.writeHead(404);
    return res.end('Not Found');
  }
  const ext = path.extname(safePath).toLowerCase();
  const data = fs.readFileSync(safePath);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
  });
  res.end(data);
}

async function handleApi(req, res, urlObj) {
  const { pathname, searchParams } = urlObj;
  const method = req.method;

  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      timestamp: new Date().toISOString(),
      settings: getPublicSettings()
    });
  }

  if (pathname === '/api/catalog' && method === 'GET') {
    return sendJson(res, 200, {
      categories: CATEGORIES,
      countries: COUNTRIES,
      stores: STORES,
      components: COMPONENTS,
      presets: PRESETS,
      currencySymbols: CURRENCY_SYMBOLS,
      settings: getPublicSettings()
    });
  }

  if (pathname === '/api/rates' && method === 'GET') {
    const refresh = searchParams.get('refresh') === '1';
    const ratesInfo = await getRates(refresh);
    return sendJson(res, 200, {
      ...ratesInfo,
      symbols: CURRENCY_SYMBOLS
    });
  }

  if (pathname === '/api/parse' && method === 'POST') {
    const body = await readBody(req);
    const items = parseBulkList(body.text || '');
    return sendJson(res, 200, { items });
  }

  if (pathname === '/api/search' && method === 'POST') {
    const body = await readBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    const countries = Array.isArray(body.countries) ? body.countries : COUNTRIES.map((c) => c.code);
    const destinationCountry = body.destinationCountry || 'HR';
    const displayCurrency = body.displayCurrency || 'EUR';
    const includeVatAdjustment = body.includeVatAdjustment !== false;
    const consolidateShipping = body.consolidateShipping !== false;
    const useLiveApi = Boolean(body.useLiveApi);

    const ratesInfo = await getRates(Boolean(body.refreshRates));
    const store = getStore();
    const settings = getSettings();

    let liveMeta = { provider: null, enabled: false, errors: [] };
    let liveOffersByItem = {};

    if (useLiveApi && items.length > 0) {
      const liveRes = await runLiveSearchForItems(
        items.filter((i) => i.included !== false),
        countries,
        settings
      );
      liveOffersByItem = liveRes.offersByItem;
      liveMeta = {
        provider: liveRes.provider,
        enabled: liveRes.enabled,
        errors: liveRes.errors
      };
    }

    const analysis = analyzeBuild(items, {
      countries,
      destinationCountry,
      displayCurrency,
      rates: ratesInfo.rates,
      includeVatAdjustment,
      consolidateShipping,
      customPrices: store.customPrices,
      liveOffersByItem
    });

    const elecPrice =
      body.electricityPricePerKwh !== undefined
        ? Number(body.electricityPricePerKwh)
        : settings.electricityPricePerKwh;
    const hoursPerDay =
      body.hoursPerDay !== undefined ? Number(body.hoursPerDay) : settings.hoursPerDay;
    const compatibility = checkCompatibility(items, elecPrice, hoursPerDay);

    return sendJson(res, 200, {
      ...analysis,
      compatibility,
      rates: ratesInfo,
      live: liveMeta,
      searchedAt: new Date().toISOString()
    });
  }

  // Spremljene konfiguracije (Builds)
  if (pathname === '/api/builds' && method === 'GET') {
    const store = getStore();
    return sendJson(res, 200, { builds: store.builds });
  }

  if (pathname === '/api/builds' && method === 'POST') {
    const body = await readBody(req);
    const name = String(body.name || 'Moja konfiguracija').trim().slice(0, 80);
    const items = Array.isArray(body.items) ? body.items : [];
    const totalEur = Number(body.totalEur) || 0;
    const powerWatts = Number(body.powerWatts) || 0;
    const store = getStore();

    const build = {
      id: body.id || `bld-${crypto.randomUUID().slice(0, 8)}`,
      name,
      notes: String(body.notes || '').slice(0, 400),
      items,
      totalEur,
      powerWatts,
      destinationCountry: body.destinationCountry || 'HR',
      updatedAt: new Date().toISOString()
    };

    const existingIdx = store.builds.findIndex((b) => b.id === build.id);
    if (existingIdx >= 0) {
      store.builds[existingIdx] = build;
    } else {
      store.builds.unshift(build);
    }
    saveStore(store);
    return sendJson(res, 200, { build, builds: store.builds });
  }

  if (pathname.startsWith('/api/builds/') && method === 'DELETE') {
    const id = pathname.slice('/api/builds/'.length);
    const store = getStore();
    store.builds = store.builds.filter((b) => b.id !== id);
    saveStore(store);
    return sendJson(res, 200, { ok: true, builds: store.builds });
  }

  // Povijest cijena (History snapshots)
  if (pathname === '/api/history' && method === 'GET') {
    const store = getStore();
    return sendJson(res, 200, { history: store.history });
  }

  if (pathname === '/api/history' && method === 'POST') {
    const body = await readBody(req);
    const store = getStore();
    const entry = {
      id: `hst-${crypto.randomUUID().slice(0, 8)}`,
      buildName: String(body.buildName || 'Aktivna konfiguracija').slice(0, 80),
      totalEur: Number(body.totalEur) || 0,
      localTotalEur: Number(body.localTotalEur) || 0,
      bestCountry: body.bestCountry || 'HR',
      itemsCount: Number(body.itemsCount) || 0,
      itemPrices: Array.isArray(body.itemPrices) ? body.itemPrices : [],
      recordedAt: new Date().toISOString()
    };
    store.history.unshift(entry);
    store.history = store.history.slice(0, 100);
    saveStore(store);
    return sendJson(res, 200, { entry, history: store.history });
  }

  if (pathname.startsWith('/api/history/') && method === 'DELETE') {
    const id = pathname.slice('/api/history/'.length);
    const store = getStore();
    store.history = store.history.filter((h) => h.id !== id);
    saveStore(store);
    return sendJson(res, 200, { ok: true, history: store.history });
  }

  // Korisnički ručni unosi cijena
  if (pathname === '/api/custom-prices' && method === 'GET') {
    const store = getStore();
    return sendJson(res, 200, { customPrices: store.customPrices });
  }

  if (pathname === '/api/custom-prices' && method === 'POST') {
    const body = await readBody(req);
    const key = String(body.key || '').trim().toLowerCase();
    const price = Number(body.price);
    if (!key || !Number.isFinite(price) || price <= 0) {
      return sendJson(res, 400, { error: 'Unesite ispravan naziv i cijenu veću od 0.' });
    }
    const store = getStore();
    store.customPrices[key] = {
      price,
      currency: String(body.currency || 'EUR').toUpperCase(),
      country: String(body.country || 'HR').toUpperCase(),
      storeName: String(body.storeName || 'Korisnički unos').trim().slice(0, 60),
      url: String(body.url || '').trim().slice(0, 500),
      shipping: body.shipping !== undefined && body.shipping !== '' ? Number(body.shipping) : '',
      updatedAt: new Date().toISOString()
    };
    saveStore(store);
    return sendJson(res, 200, { ok: true, customPrices: store.customPrices });
  }

  if (pathname.startsWith('/api/custom-prices/') && method === 'DELETE') {
    const key = decodeURIComponent(pathname.slice('/api/custom-prices/'.length)).toLowerCase();
    const store = getStore();
    delete store.customPrices[key];
    saveStore(store);
    return sendJson(res, 200, { ok: true, customPrices: store.customPrices });
  }

  // Postavke (API ključevi i cijena struje)
  if (pathname === '/api/settings' && method === 'GET') {
    return sendJson(res, 200, { settings: getPublicSettings() });
  }

  if (pathname === '/api/settings' && method === 'POST') {
    const body = await readBody(req);
    saveSettings(body);
    return sendJson(res, 200, { settings: getPublicSettings() });
  }

  return sendJson(res, 404, { error: 'API ruta nije pronađena.' });
}

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (urlObj.pathname.startsWith('/api/')) {
        return await handleApi(req, res, urlObj);
      }
      serveStatic(req, res, urlObj.pathname);
    } catch (err) {
      console.error('Server error:', err);
      sendJson(res, 500, { error: err.message || 'Unutarnja pogreška poslužitelja.' });
    }
  });
}

if (require.main === module) {
  const PORT = parseInt(process.env.PORT, 10) || 3000;
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`\n🚀 PC Komponente Pretraživač je pokrenut!`);
    console.log(`   Otvorite: http://localhost:${PORT}`);
    const s = getPublicSettings();
    if (s.activeProvider) {
      console.log(`   Live pretraga: AKTIVNA (${s.activeProvider})`);
    } else {
      console.log(`   Live pretraga: Referentni katalog + izravni linkovi (API ključ opcionalan)`);
    }
    console.log('');
  });
}

module.exports = { createServer };

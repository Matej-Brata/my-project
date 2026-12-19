'use strict';

// Fallback tečajevi (1 EUR = X valuta) ako vanjski API nije dostupan
const FALLBACK_RATES = {
  EUR: 1,
  USD: 1.09,
  GBP: 0.85,
  CHF: 0.94,
  PLN: 4.28,
  CZK: 25.15,
  HUF: 405.5,
  SEK: 11.4,
  BAM: 1.95583, // fiksni tečaj (Currency Board)
  RSD: 117.1
};

const CURRENCY_SYMBOLS = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CHF: 'CHF',
  PLN: 'zł',
  CZK: 'Kč',
  HUF: 'Ft',
  SEK: 'kr',
  BAM: 'KM',
  RSD: 'RSD'
};

let cache = {
  rates: { ...FALLBACK_RATES },
  source: 'fallback',
  date: null,
  fetchedAt: 0
};

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 sat

async function getRates(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cache.fetchedAt > 0 && now - cache.fetchedAt < CACHE_TTL_MS) {
    return { ...cache, cached: true };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      'https://api.frankfurter.app/latest?from=EUR&to=USD,GBP,CHF,PLN,CZK,HUF,SEK',
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const merged = {
      ...FALLBACK_RATES,
      ...(data.rates || {}),
      EUR: 1,
      BAM: 1.95583 // fiksno vezan za EUR
    };

    cache = {
      rates: merged,
      source: 'frankfurter.app (ECB)',
      date: data.date || new Date().toISOString().slice(0, 10),
      fetchedAt: now
    };
    return { ...cache, cached: false };
  } catch (err) {
    // Ako API nije dostupan, zadrži zadnji poznati ili fallback
    if (cache.fetchedAt === 0) {
      cache = {
        rates: { ...FALLBACK_RATES },
        source: 'fallback (offline procjena)',
        date: new Date().toISOString().slice(0, 10),
        fetchedAt: now - CACHE_TTL_MS + 5 * 60 * 1000 // probaj ponovno za 5 min
      };
    }
    return { ...cache, cached: true, error: err.message };
  }
}

function convert(amount, fromCurrency, toCurrency, rates = FALLBACK_RATES) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  const from = String(fromCurrency || 'EUR').toUpperCase();
  const to = String(toCurrency || 'EUR').toUpperCase();
  if (from === to) return num;

  const fromRate = rates[from] || FALLBACK_RATES[from] || 1;
  const toRate = rates[to] || FALLBACK_RATES[to] || 1;
  const inEur = num / fromRate;
  return inEur * toRate;
}

function getSymbol(code) {
  return CURRENCY_SYMBOLS[String(code || 'EUR').toUpperCase()] || code;
}

module.exports = {
  FALLBACK_RATES,
  CURRENCY_SYMBOLS,
  getRates,
  convert,
  getSymbol
};

'use strict';

const { getCountryByCode } = require('./catalog');

/**
 * Ekstraktira brojčanu cijenu i valutu iz teksta (npr. "439,99 €", "$599.00", "2 199 zł")
 */
function extractPriceFromSnippet(text, fallbackCurrency = 'EUR') {
  if (!text) return null;
  const patterns = [
    { regex: /(\d[\d\s.,]{1,10})\s*(€|EUR)/i, currency: 'EUR' },
    { regex: /(€|EUR)\s*(\d[\d\s.,]{1,10})/i, currency: 'EUR', group: 2 },
    { regex: /(\$|USD)\s*(\d[\d\s.,]{1,10})/i, currency: 'USD', group: 2 },
    { regex: /(\d[\d\s.,]{1,10})\s*(USD|\$)/i, currency: 'USD' },
    { regex: /(£|GBP)\s*(\d[\d\s.,]{1,10})/i, currency: 'GBP', group: 2 },
    { regex: /(\d[\d\s.,]{1,10})\s*(zł|PLN)/i, currency: 'PLN' },
    { regex: /(\d[\d\s.,]{1,10})\s*(Kč|CZK)/i, currency: 'CZK' },
    { regex: /(\d[\d\s.,]{1,10})\s*(Ft|HUF)/i, currency: 'HUF' },
    { regex: /(\d[\d\s.,]{1,10})\s*(KM|BAM)/i, currency: 'BAM' },
    { regex: /(\d[\d\s.,]{1,10})\s*(RSD|din)/i, currency: 'RSD' }
  ];

  for (const p of patterns) {
    const m = String(text).match(p.regex);
    if (m) {
      const raw = (m[p.group || 1] || '').replace(/\s+/g, '');
      const normalized = parseLocalizedNumber(raw);
      if (normalized && normalized >= 10 && normalized <= 25000) {
        return { price: normalized, currency: p.currency };
      }
    }
  }
  return null;
}

function parseLocalizedNumber(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = s.split(',');
    if (parts[parts.length - 1].length === 2) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = s.split('.');
    if (parts[parts.length - 1].length === 3 && parts.length > 1) {
      s = s.replace(/\./g, '');
    }
  }

  const val = parseFloat(s);
  return Number.isFinite(val) ? val : null;
}

/**
 * Stvarna live pretraga putem SerpAPI Google Shopping API-ja (zahtijeva SERPAPI_KEY).
 * Nikad ne zaobilazi CAPTCHA ni anti-bot zaštitu.
 */
async function searchWithSerpApi(query, countryCode, apiKey) {
  const country = getCountryByCode(countryCode);
  const url = new URL('https://serpapi.com/search.json');
  url.searchParams.set('engine', 'google_shopping');
  url.searchParams.set('q', query);
  url.searchParams.set('gl', country.serpGl || country.code.toLowerCase());
  url.searchParams.set('hl', country.serpHl || 'en');
  url.searchParams.set('num', '6');
  url.searchParams.set('api_key', apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) throw new Error(`SerpAPI HTTP ${res.status}`);
    const data = await res.json();
    const results = Array.isArray(data.shopping_results) ? data.shopping_results : [];

    return results
      .map((r) => {
        const extractedPrice =
          typeof r.extracted_price === 'number'
            ? r.extracted_price
            : extractPriceFromSnippet(r.price, country.currency)?.price || null;
        if (!extractedPrice) return null;

        let domain = '';
        try {
          domain = new URL(r.link || r.product_link).hostname.replace(/^www\./, '');
        } catch (_) {
          domain = '';
        }

        return {
          title: r.title || query,
          store: r.source || domain || 'Web trgovina',
          domain,
          country: country.code,
          priceLocal: extractedPrice,
          currency: extractPriceFromSnippet(r.price, country.currency)?.currency || country.currency,
          url: r.link || r.product_link || ''
        };
      })
      .filter(Boolean);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stvarna web pretraga putem Google Programmable Search JSON API-ja
 * (zahtijeva GOOGLE_CSE_KEY i GOOGLE_CSE_CX).
 */
async function searchWithGoogleCse(query, countryCode, apiKey, cx) {
  const country = getCountryByCode(countryCode);
  const url = new URL('https://www.googleapis.com/customsearch/v1');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('cx', cx);
  url.searchParams.set('q', `${query} cijena price`);
  url.searchParams.set('gl', country.serpGl || country.code.toLowerCase());
  url.searchParams.set('num', '6');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) throw new Error(`Google CSE HTTP ${res.status}`);
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];

    return items
      .map((item) => {
        const snippetText = `${item.title || ''} ${item.snippet || ''}`;
        const parsed = extractPriceFromSnippet(snippetText, country.currency);
        if (!parsed) return null;
        let domain = '';
        try {
          domain = new URL(item.link).hostname.replace(/^www\./, '');
        } catch (_) {
          domain = '';
        }
        return {
          title: item.title || query,
          store: domain || 'Web trgovina',
          domain,
          country: country.code,
          priceLocal: parsed.price,
          currency: parsed.currency,
          url: item.link
        };
      })
      .filter(Boolean);
  } finally {
    clearTimeout(timer);
  }
}

async function runLiveSearchForItems(items, countryCodes, settings = {}) {
  const serpKey = settings.serpApiKey || process.env.SERPAPI_KEY || '';
  const cseKey = settings.googleCseKey || process.env.GOOGLE_CSE_KEY || '';
  const cseCx = settings.googleCseCx || process.env.GOOGLE_CSE_CX || '';

  const provider = serpKey ? 'serpapi' : cseKey && cseCx ? 'google_cse' : null;
  if (!provider) {
    return { provider: null, enabled: false, offersByItem: {}, errors: [] };
  }

  // Ograniči na prve 3 države kako bismo štedjeli API kvote korisnika
  const targetCountries = countryCodes.slice(0, 3);
  const offersByItem = {};
  const errors = [];

  for (const item of items.slice(0, 12)) {
    const itemOffers = [];
    await Promise.all(
      targetCountries.map(async (code) => {
        try {
          const list =
            provider === 'serpapi'
              ? await searchWithSerpApi(item.name, code, serpKey)
              : await searchWithGoogleCse(item.name, code, cseKey, cseCx);
          itemOffers.push(...list);
        } catch (err) {
          errors.push({ item: item.name, country: code, message: err.message });
        }
      })
    );
    if (itemOffers.length > 0) {
      offersByItem[item.id] = itemOffers;
    }
  }

  return {
    provider,
    enabled: true,
    offersByItem,
    errors
  };
}

module.exports = {
  extractPriceFromSnippet,
  parseLocalizedNumber,
  runLiveSearchForItems
};

'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

const DEFAULT_STORE = {
  builds: [],
  history: [],
  customPrices: {}
};

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return structuredClone(fallback);
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return structuredClone(fallback);
  }
}

function writeJson(filePath, data) {
  ensureDir();
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function getStore() {
  const data = readJson(STORE_FILE, DEFAULT_STORE);
  return {
    builds: Array.isArray(data.builds) ? data.builds : [],
    history: Array.isArray(data.history) ? data.history : [],
    customPrices: data.customPrices && typeof data.customPrices === 'object' ? data.customPrices : {}
  };
}

function saveStore(data) {
  writeJson(STORE_FILE, data);
}

function getSettings() {
  return readJson(SETTINGS_FILE, {
    serpApiKey: '',
    googleCseKey: '',
    googleCseCx: '',
    electricityPricePerKwh: 0.17,
    hoursPerDay: 5
  });
}

function saveSettings(updates) {
  const current = getSettings();
  const next = { ...current };

  if (typeof updates.serpApiKey === 'string') next.serpApiKey = updates.serpApiKey.trim();
  if (typeof updates.googleCseKey === 'string') next.googleCseKey = updates.googleCseKey.trim();
  if (typeof updates.googleCseCx === 'string') next.googleCseCx = updates.googleCseCx.trim();
  if (updates.electricityPricePerKwh !== undefined) {
    const val = Number(updates.electricityPricePerKwh);
    if (Number.isFinite(val) && val >= 0 && val <= 5) next.electricityPricePerKwh = val;
  }
  if (updates.hoursPerDay !== undefined) {
    const val = Number(updates.hoursPerDay);
    if (Number.isFinite(val) && val >= 0.5 && val <= 24) next.hoursPerDay = val;
  }

  writeJson(SETTINGS_FILE, next);
  return next;
}

function getPublicSettings() {
  const s = getSettings();
  const envSerp = Boolean(process.env.SERPAPI_KEY);
  const envCse = Boolean(process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_CX);
  return {
    serpApiConfigured: Boolean(s.serpApiKey || envSerp),
    googleCseConfigured: Boolean((s.googleCseKey && s.googleCseCx) || envCse),
    activeProvider: s.serpApiKey || envSerp ? 'serpapi' : (s.googleCseKey && s.googleCseCx) || envCse ? 'google_cse' : null,
    electricityPricePerKwh: s.electricityPricePerKwh,
    hoursPerDay: s.hoursPerDay
  };
}

module.exports = {
  getStore,
  saveStore,
  getSettings,
  saveSettings,
  getPublicSettings
};

'use strict';

const { findCatalogMatch } = require('./catalog');

/**
 * Pogodi kategoriju komponente iz slobodnog teksta.
 */
function guessCategory(text) {
  const s = String(text || '').toLowerCase();
  if (/(ryzen|core i[3579]|core ultra|xeon|athlon|pentium|\bcpu\b|\bprocesor\b)/.test(s)) return 'cpu';
  if (/(rtx|gtx|radeon|\brx\s?\d|intel arc|\bgpu\b|grafička|geforce)/.test(s)) return 'gpu';
  if (/(b550|b650|b760|b850|x670|x870|z690|z790|z890|a620|h610|matična|motherboard|\bmbo\b)/.test(s)) return 'motherboard';
  if (/(ddr4|ddr5|\bram\b|vengeance|trident|flare x5|fury beast|memorija|\b\d+gb\b.*(3200|3600|5600|6000|6400))/.test(s)) return 'ram';
  if (/(nvme|ssd|hdd|barracuda|990 pro|sn850|sn770|nm790|p3 plus|t705|sata|\b\d+tb\b)/.test(s)) return 'storage';
  if (/(\bpsu\b|napajanje|rm\d+x|rm\d+e|focus gx|pure power|a\d+bn|hx\d+|\b[4-9]\d{2}w\b|1\d{3}w|80\+)/.test(s)) return 'psu';
  if (/(kućište|case|airflow|lancool|pop air|north|h6 flow|ap201|nr200|air 903)/.test(s)) return 'case';
  if (/(cooler|hladnjak|liquid freezer|kraken|nh-d15|peerless assassin|phantom spirit|ak400|pure rock|aio|240mm|360mm)/.test(s)) return 'cooler';
  if (/(monitor|oled|ips|144hz|165hz|180hz|240hz|tipkovnica|miš|mouse|keyboard|slušalice)/.test(s)) return 'other';
  return 'other';
}

/**
 * Parsira višeredni tekst konfiguracije (npr. s foruma ili bilješki).
 * Primjeri:
 *   "Ryzen 7 7800X3D"
 *   "2x Lexar NM790 2TB"
 *   "- RTX 4070 Super (1 kom)"
 */
function parseBulkList(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const results = [];

  for (const rawLine of lines) {
    // Ukloni bullet znakove i redne brojeve (ali ne diraj "2x ...")
    let line = rawLine.replace(/^(?:[-*•]+|\d+[.)\]]+)\s*/, '').trim();
    if (!line) continue;

    // Ukloni oznaku kategorije ispred dvotočke, npr. "CPU: Ryzen 5 7600"
    let explicitCategory = null;
    const prefixMatch = line.match(/^(cpu|gpu|ram|ssd|hdd|mbo|psu|case|cooler|matična|grafička|napajanje|kućište|hlađenje|procesor)\s*:\s*(.+)$/i);
    if (prefixMatch) {
      explicitCategory = guessCategory(prefixMatch[1]);
      line = prefixMatch[2].trim();
    }

    // Detektiraj količinu (npr. "2x ..." ili "... x2" ili "... (2 kom)")
    let quantity = 1;
    const qtyStart = line.match(/^(\d{1,2})\s*[x×]\s+(.+)$/i);
    if (qtyStart) {
      quantity = Math.max(1, parseInt(qtyStart[1], 10));
      line = qtyStart[2].trim();
    } else {
      const qtyEnd = line.match(/^(.+?)\s*(?:\((\d{1,2})\s*(?:kom|pcs|x)?\)|[x×]\s*(\d{1,2}))$/i);
      if (qtyEnd) {
        quantity = Math.max(1, parseInt(qtyEnd[2] || qtyEnd[3], 10));
        line = qtyEnd[1].trim();
      }
    }

    // Ignoriraj cijenu ako ju je korisnik zalijepio na kraj (npr. "Ryzen 5 7600 - 189€")
    line = line.replace(/\s*[-–—|]\s*[\d.,]+\s*(€|eur|\$|usd|kn|km|rsd|zł|kč)\s*$/i, '').trim();
    if (!line) continue;

    const match = findCatalogMatch(line);
    results.push({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: match ? match.name : line,
      originalText: rawLine,
      catalogId: match ? match.id : null,
      category: match ? match.category : explicitCategory || guessCategory(line),
      quantity,
      included: true
    });
  }

  return results;
}

module.exports = {
  guessCategory,
  parseBulkList
};

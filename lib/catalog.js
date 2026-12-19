'use strict';

const CATEGORIES = [
  { id: 'cpu', label: 'Procesor (CPU)', short: 'CPU', icon: 'cpu', order: 1 },
  { id: 'cooler', label: 'Hlađenje (Cooler)', short: 'Hlađenje', icon: 'fan', order: 2 },
  { id: 'motherboard', label: 'Matična ploča', short: 'MBO', icon: 'circuit', order: 3 },
  { id: 'ram', label: 'Radna memorija (RAM)', short: 'RAM', icon: 'memory', order: 4 },
  { id: 'gpu', label: 'Grafička kartica (GPU)', short: 'GPU', icon: 'gpu', order: 5 },
  { id: 'storage', label: 'Pohrana (SSD / HDD)', short: 'SSD/HDD', icon: 'drive', order: 6 },
  { id: 'psu', label: 'Napajanje (PSU)', short: 'PSU', icon: 'bolt', order: 7 },
  { id: 'case', label: 'Kućište (Case)', short: 'Kućište', icon: 'box', order: 8 },
  { id: 'other', label: 'Ostalo (Monitor / Periferija)', short: 'Ostalo', icon: 'monitor', order: 9 }
];

const COUNTRIES = [
  {
    code: 'HR',
    name: 'Hrvatska',
    flag: '🇭🇷',
    currency: 'EUR',
    vat: 0.25,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.07,
    shippingBaseEur: 6,
    shippingPerExtraEur: 1.5,
    shippingFreeThresholdEur: 150,
    deliveryDays: '1–3 radna dana',
    serpGl: 'hr',
    serpHl: 'hr',
    note: 'Lokalno jamstvo i najbrža dostava (PDV 25%).'
  },
  {
    code: 'DE',
    name: 'Njemačka',
    flag: '🇩🇪',
    currency: 'EUR',
    vat: 0.19,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.0,
    shippingBaseEur: 16,
    shippingPerExtraEur: 3,
    shippingFreeThresholdEur: null,
    deliveryDays: '4–8 radnih dana',
    serpGl: 'de',
    serpHl: 'de',
    note: 'Najveći izbor u EU. Neki dućani traže mailboxde.com za dostavu u HR. Razlika PDV-a (19% → 25%) može se primijeniti na Amazonu.'
  },
  {
    code: 'AT',
    name: 'Austrija',
    flag: '🇦🇹',
    currency: 'EUR',
    vat: 0.20,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.02,
    shippingBaseEur: 14,
    shippingPerExtraEur: 2.5,
    shippingFreeThresholdEur: null,
    deliveryDays: '3–6 radnih dana',
    serpGl: 'at',
    serpHl: 'de',
    note: 'Blizu HR, često niže cijene nego lokalno. PDV 20% (EU, bez carine).'
  },
  {
    code: 'SI',
    name: 'Slovenija',
    flag: '🇸🇮',
    currency: 'EUR',
    vat: 0.22,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.05,
    shippingBaseEur: 9,
    shippingPerExtraEur: 2,
    shippingFreeThresholdEur: 250,
    deliveryDays: '2–4 radna dana',
    serpGl: 'si',
    serpHl: 'sl',
    note: 'Brza dostava i lako osobno preuzimanje. PDV 22% (EU, bez carine).'
  },
  {
    code: 'PL',
    name: 'Poljska',
    flag: '🇵🇱',
    currency: 'PLN',
    vat: 0.23,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.01,
    shippingBaseEur: 18,
    shippingPerExtraEur: 3.5,
    shippingFreeThresholdEur: null,
    deliveryDays: '5–9 radnih dana',
    serpGl: 'pl',
    serpHl: 'pl',
    note: 'Često odlične akcije na GPU i CPU. EU tržište (bez carine).'
  },
  {
    code: 'CZ',
    name: 'Češka',
    flag: '🇨🇿',
    currency: 'CZK',
    vat: 0.21,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.03,
    shippingBaseEur: 15,
    shippingPerExtraEur: 3,
    shippingFreeThresholdEur: null,
    deliveryDays: '4–8 radnih dana',
    serpGl: 'cz',
    serpHl: 'cs',
    note: 'Alza.cz često ima dobre popuste i brzu logistiku (EU, bez carine).'
  },
  {
    code: 'HU',
    name: 'Mađarska',
    flag: '🇭🇺',
    currency: 'HUF',
    vat: 0.27,
    eu: true,
    dutyRate: 0,
    priceFactor: 1.06,
    shippingBaseEur: 12,
    shippingPerExtraEur: 2.5,
    shippingFreeThresholdEur: null,
    deliveryDays: '3–6 radnih dana',
    serpGl: 'hu',
    serpHl: 'hu',
    note: 'Visok lokalni PDV (27%), ali povremene jake akcije na Alza.hu.'
  },
  {
    code: 'BA',
    name: 'BiH',
    flag: '🇧🇦',
    currency: 'BAM',
    vat: 0.17,
    eu: false,
    dutyRate: 0.0,
    importFeeEur: 10,
    priceFactor: 1.04,
    shippingBaseEur: 15,
    shippingPerExtraEur: 3,
    shippingFreeThresholdEur: null,
    deliveryDays: '3–7 radnih dana',
    serpGl: 'ba',
    serpHl: 'bs',
    note: 'Izvan EU: pri uvozu u EU/HR moguće obračunavanje PDV-a i carinskog postupka (provjeriti oslobođenja).'
  },
  {
    code: 'RS',
    name: 'Srbija',
    flag: '🇷🇸',
    currency: 'RSD',
    vat: 0.20,
    eu: false,
    dutyRate: 0.0,
    importFeeEur: 12,
    priceFactor: 1.08,
    shippingBaseEur: 18,
    shippingPerExtraEur: 3,
    shippingFreeThresholdEur: null,
    deliveryDays: '4–8 radnih dana',
    serpGl: 'rs',
    serpHl: 'sr',
    note: 'Izvan EU: uključena procjena PDV-a/uvoznih troškova ako se šalje u EU.'
  },
  {
    code: 'GB',
    name: 'Ujedinjeno Kraljevstvo',
    flag: '🇬🇧',
    currency: 'GBP',
    vat: 0.20,
    eu: false,
    dutyRate: 0.0,
    importFeeEur: 15,
    priceFactor: 1.03,
    shippingBaseEur: 24,
    shippingPerExtraEur: 5,
    shippingFreeThresholdEur: null,
    deliveryDays: '6–12 radnih dana',
    serpGl: 'uk',
    serpHl: 'en',
    note: 'Izvan EU (Brexit): za većinu PC dijelova carina je 0%, ali se plaća uvozni PDV i špedicija/naknada pošte.'
  },
  {
    code: 'US',
    name: 'SAD',
    flag: '🇺🇸',
    currency: 'USD',
    vat: 0.0,
    eu: false,
    dutyRate: 0.0,
    importFeeEur: 18,
    priceFactor: 0.94,
    shippingBaseEur: 38,
    shippingPerExtraEur: 8,
    shippingFreeThresholdEur: null,
    deliveryDays: '7–16 radnih dana',
    serpGl: 'us',
    serpHl: 'en',
    note: 'Cijene u SAD-u su bez poreza (sales tax). Za EU se obračunava PDV odredišne zemlje + dostava + carinsko posredovanje (0% carina na većinu IT opreme).'
  }
];

const STORES = [
  // HR
  { id: 'nabava', name: 'Nabava.net', country: 'HR', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://www.nabava.net/search.php?q={q}', domain: 'nabava.net' },
  { id: 'jeftinije', name: 'Jeftinije.hr', country: 'HR', type: 'aggregator', reliability: 5, priceMod: 1.00, searchUrl: 'https://www.jeftinije.hr/Trazenje/Proizvodi?q={q}', domain: 'jeftinije.hr' },
  { id: 'futura', name: 'Futura IT', country: 'HR', type: 'retail', reliability: 5, priceMod: 1.01, searchUrl: 'https://www.futura-it.hr/search.asp?upit={q}', domain: 'futura-it.hr' },
  { id: 'links', name: 'Links', country: 'HR', type: 'retail', reliability: 5, priceMod: 1.04, searchUrl: 'https://www.links.hr/hr/search?q={q}', domain: 'links.hr' },
  { id: 'instar', name: 'Instar Informatika', country: 'HR', type: 'retail', reliability: 5, priceMod: 1.03, searchUrl: 'https://www.instar-informatika.hr/trazilica?q={q}', domain: 'instar-informatika.hr' },
  { id: 'protis', name: 'Protis', country: 'HR', type: 'retail', reliability: 4, priceMod: 1.00, searchUrl: 'https://www.protis.hr/products/search?searchTerm={q}', domain: 'protis.hr' },
  { id: 'mikronis', name: 'Mikronis', country: 'HR', type: 'retail', reliability: 4, priceMod: 1.05, searchUrl: 'https://www.mikronis.hr/Proizvodi.aspx?q={q}', domain: 'mikronis.hr' },
  { id: 'hgspot', name: 'HGSPOT', country: 'HR', type: 'retail', reliability: 4, priceMod: 1.04, searchUrl: 'https://www.hgspot.hr/trazi?q={q}', domain: 'hgspot.hr' },

  // DE
  { id: 'geizhals_de', name: 'Geizhals.de', country: 'DE', type: 'aggregator', reliability: 5, priceMod: 0.98, searchUrl: 'https://geizhals.de/?fs={q}', domain: 'geizhals.de' },
  { id: 'idealo_de', name: 'Idealo.de', country: 'DE', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q={q}', domain: 'idealo.de' },
  { id: 'mindfactory', name: 'Mindfactory', country: 'DE', type: 'retail', reliability: 5, priceMod: 0.985, searchUrl: 'https://www.mindfactory.de/search_result.php?search_query={q}', domain: 'mindfactory.de' },
  { id: 'alternate_de', name: 'Alternate.de', country: 'DE', type: 'retail', reliability: 5, priceMod: 1.01, searchUrl: 'https://www.alternate.de/listing.xhtml?q={q}', domain: 'alternate.de' },
  { id: 'caseking', name: 'Caseking', country: 'DE', type: 'retail', reliability: 5, priceMod: 1.02, searchUrl: 'https://www.caseking.de/search?q={q}', domain: 'caseking.de' },
  { id: 'nbb', name: 'Notebooksbilliger', country: 'DE', type: 'retail', reliability: 4, priceMod: 1.00, searchUrl: 'https://www.notebooksbilliger.de/produkte/{q}', domain: 'notebooksbilliger.de' },
  { id: 'amazon_de', name: 'Amazon.de', country: 'DE', type: 'marketplace', reliability: 5, priceMod: 1.015, searchUrl: 'https://www.amazon.de/s?k={q}', domain: 'amazon.de' },

  // AT
  { id: 'geizhals_at', name: 'Geizhals.at', country: 'AT', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://geizhals.at/?fs={q}', domain: 'geizhals.at' },
  { id: 'alternate_at', name: 'Alternate.at', country: 'AT', type: 'retail', reliability: 5, priceMod: 1.015, searchUrl: 'https://www.alternate.at/listing.xhtml?q={q}', domain: 'alternate.at' },
  { id: 'mediamarkt_at', name: 'MediaMarkt.at', country: 'AT', type: 'retail', reliability: 5, priceMod: 1.04, searchUrl: 'https://www.mediamarkt.at/de/search.html?query={q}', domain: 'mediamarkt.at' },

  // SI
  { id: 'ceneje_si', name: 'Ceneje.si', country: 'SI', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://www.ceneje.si/Iskanje/Izdelki?q={q}', domain: 'ceneje.si' },
  { id: 'mimovrste', name: 'Mimovrste', country: 'SI', type: 'retail', reliability: 4, priceMod: 1.02, searchUrl: 'https://www.mimovrste.com/iskanje?s={q}', domain: 'mimovrste.com' },
  { id: 'bigbang_si', name: 'BigBang.si', country: 'SI', type: 'retail', reliability: 4, priceMod: 1.05, searchUrl: 'https://www.bigbang.si/iskanje?q={q}', domain: 'bigbang.si' },

  // PL
  { id: 'ceneo_pl', name: 'Ceneo.pl', country: 'PL', type: 'aggregator', reliability: 5, priceMod: 0.985, searchUrl: 'https://www.ceneo.pl/;szukaj-{q}', domain: 'ceneo.pl' },
  { id: 'xkom', name: 'x-kom.pl', country: 'PL', type: 'retail', reliability: 5, priceMod: 1.00, searchUrl: 'https://www.x-kom.pl/szukaj?q={q}', domain: 'x-kom.pl' },
  { id: 'morele', name: 'Morele.net', country: 'PL', type: 'retail', reliability: 4, priceMod: 1.01, searchUrl: 'https://www.morele.net/wyszukiwarka/?q={q}', domain: 'morele.net' },

  // CZ
  { id: 'heureka_cz', name: 'Heureka.cz', country: 'CZ', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://www.heureka.cz/?h%5Bfraze%5D={q}', domain: 'heureka.cz' },
  { id: 'alza_cz', name: 'Alza.cz', country: 'CZ', type: 'retail', reliability: 5, priceMod: 1.01, searchUrl: 'https://www.alza.cz/search.htm?exps={q}', domain: 'alza.cz' },

  // HU
  { id: 'arukereso_hu', name: 'Árukereső.hu', country: 'HU', type: 'aggregator', reliability: 5, priceMod: 0.99, searchUrl: 'https://www.arukereso.hu/CategorySearch.php?st={q}', domain: 'arukereso.hu' },
  { id: 'alza_hu', name: 'Alza.hu', country: 'HU', type: 'retail', reliability: 5, priceMod: 1.01, searchUrl: 'https://www.alza.hu/search.htm?exps={q}', domain: 'alza.hu' },

  // BA & RS
  { id: 'olx_ba', name: 'OLX.ba', country: 'BA', type: 'marketplace', reliability: 3, priceMod: 0.96, searchUrl: 'https://olx.ba/pretraga?q={q}', domain: 'olx.ba' },
  { id: 'kp_rs', name: 'KupujemProdajem', country: 'RS', type: 'marketplace', reliability: 3, priceMod: 0.95, searchUrl: 'https://www.kupujemprodajem.com/pretraga?keywords={q}', domain: 'kupujemprodajem.com' },
  { id: 'eponuda_rs', name: 'Eponuda.com', country: 'RS', type: 'aggregator', reliability: 4, priceMod: 1.02, searchUrl: 'https://www.eponuda.com/uporedicene?ep={q}', domain: 'eponuda.com' },

  // GB
  { id: 'amazon_uk', name: 'Amazon.co.uk', country: 'GB', type: 'marketplace', reliability: 5, priceMod: 1.00, searchUrl: 'https://www.amazon.co.uk/s?k={q}', domain: 'amazon.co.uk' },
  { id: 'scan_uk', name: 'Scan.co.uk', country: 'GB', type: 'retail', reliability: 5, priceMod: 1.02, searchUrl: 'https://www.scan.co.uk/search?q={q}', domain: 'scan.co.uk' },

  // US
  { id: 'pcpartpicker', name: 'PCPartPicker', country: 'US', type: 'aggregator', reliability: 5, priceMod: 0.98, searchUrl: 'https://pcpartpicker.com/search/?q={q}', domain: 'pcpartpicker.com' },
  { id: 'amazon_us', name: 'Amazon.com', country: 'US', type: 'marketplace', reliability: 5, priceMod: 1.00, searchUrl: 'https://www.amazon.com/s?k={q}', domain: 'amazon.com' },
  { id: 'newegg', name: 'Newegg', country: 'US', type: 'retail', reliability: 4, priceMod: 0.99, searchUrl: 'https://www.newegg.com/p/pl?d={q}', domain: 'newegg.com' },
  { id: 'bhphoto', name: 'B&H Photo', country: 'US', type: 'retail', reliability: 5, priceMod: 1.01, searchUrl: 'https://www.bhphotovideo.com/c/search?q={q}', domain: 'bhphotovideo.com' }
];

// Referentne cijene u EUR (DE ulični prosjek bez dostave) za procjenu i brzi unos
const COMPONENTS = [
  // CPUs
  { id: 'cpu-r5-5600', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 5 5600', baseEur: 112, specs: { socket: 'AM4', ddr: 'DDR4', tdp: 65, cores: 6, threads: 12, integratedGpu: false } },
  { id: 'cpu-r7-5700x3d', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 7 5700X3D', baseEur: 205, specs: { socket: 'AM4', ddr: 'DDR4', tdp: 105, cores: 8, threads: 16, integratedGpu: false } },
  { id: 'cpu-r5-7500f', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 5 7500F', baseEur: 159, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 65, cores: 6, threads: 12, integratedGpu: false } },
  { id: 'cpu-r5-7600', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 5 7600', baseEur: 185, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 65, cores: 6, threads: 12, integratedGpu: true } },
  { id: 'cpu-r5-7600x', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 5 7600X', baseEur: 199, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 105, cores: 6, threads: 12, integratedGpu: true } },
  { id: 'cpu-r5-9600x', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 5 9600X', baseEur: 249, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 65, cores: 6, threads: 12, integratedGpu: true } },
  { id: 'cpu-r7-7700', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 7 7700', baseEur: 269, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 65, cores: 8, threads: 16, integratedGpu: true } },
  { id: 'cpu-r7-7800x3d', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 7 7800X3D', baseEur: 439, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 120, cores: 8, threads: 16, integratedGpu: true } },
  { id: 'cpu-r7-9800x3d', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 7 9800X3D', baseEur: 529, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 120, cores: 8, threads: 16, integratedGpu: true } },
  { id: 'cpu-r9-7900x', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 9 7900X', baseEur: 349, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 170, cores: 12, threads: 24, integratedGpu: true } },
  { id: 'cpu-r9-9950x', category: 'cpu', brand: 'AMD', name: 'AMD Ryzen 9 9950X', baseEur: 629, specs: { socket: 'AM5', ddr: 'DDR5', tdp: 170, cores: 16, threads: 32, integratedGpu: true } },
  { id: 'cpu-i5-12400f', category: 'cpu', brand: 'Intel', name: 'Intel Core i5-12400F', baseEur: 115, specs: { socket: 'LGA1700', ddr: 'DDR4/DDR5', tdp: 65, cores: 6, threads: 12, integratedGpu: false } },
  { id: 'cpu-i5-13400f', category: 'cpu', brand: 'Intel', name: 'Intel Core i5-13400F', baseEur: 165, specs: { socket: 'LGA1700', ddr: 'DDR4/DDR5', tdp: 65, cores: 10, threads: 16, integratedGpu: false } },
  { id: 'cpu-i5-14600kf', category: 'cpu', brand: 'Intel', name: 'Intel Core i5-14600KF', baseEur: 239, specs: { socket: 'LGA1700', ddr: 'DDR4/DDR5', tdp: 125, cores: 14, threads: 20, integratedGpu: false } },
  { id: 'cpu-i7-14700k', category: 'cpu', brand: 'Intel', name: 'Intel Core i7-14700K', baseEur: 369, specs: { socket: 'LGA1700', ddr: 'DDR4/DDR5', tdp: 125, cores: 20, threads: 28, integratedGpu: true } },
  { id: 'cpu-u5-245k', category: 'cpu', brand: 'Intel', name: 'Intel Core Ultra 5 245K', baseEur: 289, specs: { socket: 'LGA1851', ddr: 'DDR5', tdp: 125, cores: 14, threads: 14, integratedGpu: true } },
  { id: 'cpu-u7-265k', category: 'cpu', brand: 'Intel', name: 'Intel Core Ultra 7 265K', baseEur: 399, specs: { socket: 'LGA1851', ddr: 'DDR5', tdp: 125, cores: 20, threads: 20, integratedGpu: true } },

  // Coolers
  { id: 'clr-pa120', category: 'cooler', brand: 'Thermalright', name: 'Thermalright Peerless Assassin 120 SE', baseEur: 36, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], heightMm: 155, type: 'Air', tdpRating: 245 } },
  { id: 'clr-ps120', category: 'cooler', brand: 'Thermalright', name: 'Thermalright Phantom Spirit 120 SE', baseEur: 39, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], heightMm: 154, type: 'Air', tdpRating: 260 } },
  { id: 'clr-ak400', category: 'cooler', brand: 'DeepCool', name: 'DeepCool AK400', baseEur: 32, specs: { sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 155, type: 'Air', tdpRating: 220 } },
  { id: 'clr-nhd15', category: 'cooler', brand: 'Noctua', name: 'Noctua NH-D15 chromax.black', baseEur: 112, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], heightMm: 165, type: 'Air', tdpRating: 250 } },
  { id: 'clr-lf3-240', category: 'cooler', brand: 'ARCTIC', name: 'ARCTIC Liquid Freezer III 240', baseEur: 62, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], radMm: 240, heightMm: 69, type: 'AIO', tdpRating: 300 } },
  { id: 'clr-lf3-360', category: 'cooler', brand: 'ARCTIC', name: 'ARCTIC Liquid Freezer III 360', baseEur: 79, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], radMm: 360, heightMm: 69, type: 'AIO', tdpRating: 350 } },
  { id: 'clr-kraken-360', category: 'cooler', brand: 'NZXT', name: 'NZXT Kraken 360 RGB', baseEur: 195, specs: { sockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'], radMm: 360, heightMm: 56, type: 'AIO', tdpRating: 350 } },
  { id: 'clr-bequiet-pr2', category: 'cooler', brand: 'be quiet!', name: 'be quiet! Pure Rock 2', baseEur: 38, specs: { sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 155, type: 'Air', tdpRating: 150 } },

  // Motherboards
  { id: 'mbo-b550m-pro4', category: 'motherboard', brand: 'ASRock', name: 'ASRock B550M Pro4', baseEur: 95, specs: { socket: 'AM4', ddr: 'DDR4', formFactor: 'mATX', maxRamGb: 128, m2Slots: 2 } },
  { id: 'mbo-b550-tomahawk', category: 'motherboard', brand: 'MSI', name: 'MSI MAG B550 Tomahawk', baseEur: 139, specs: { socket: 'AM4', ddr: 'DDR4', formFactor: 'ATX', maxRamGb: 128, m2Slots: 2 } },
  { id: 'mbo-b650m-hdv', category: 'motherboard', brand: 'ASRock', name: 'ASRock B650M-HDV/M.2', baseEur: 115, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'mATX', maxRamGb: 128, m2Slots: 2 } },
  { id: 'mbo-b650-eagle', category: 'motherboard', brand: 'Gigabyte', name: 'Gigabyte B650 Eagle AX', baseEur: 149, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 192, m2Slots: 3 } },
  { id: 'mbo-b650-tomahawk', category: 'motherboard', brand: 'MSI', name: 'MSI MAG B650 Tomahawk WiFi', baseEur: 189, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 192, m2Slots: 3 } },
  { id: 'mbo-b650i-aorus', category: 'motherboard', brand: 'Gigabyte', name: 'Gigabyte B650I Aorus Ultra', baseEur: 249, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'ITX', maxRamGb: 128, m2Slots: 3 } },
  { id: 'mbo-x870-tomahawk', category: 'motherboard', brand: 'MSI', name: 'MSI MAG X870 Tomahawk WiFi', baseEur: 299, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 256, m2Slots: 4 } },
  { id: 'mbo-x870e-hero', category: 'motherboard', brand: 'ASUS', name: 'ASUS ROG Crosshair X870E Hero', baseEur: 649, specs: { socket: 'AM5', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 192, m2Slots: 5 } },
  { id: 'mbo-b760m-pro-rs', category: 'motherboard', brand: 'ASRock', name: 'ASRock B760M Pro RS/D4', baseEur: 109, specs: { socket: 'LGA1700', ddr: 'DDR4', formFactor: 'mATX', maxRamGb: 128, m2Slots: 2 } },
  { id: 'mbo-b760-gaming-plus', category: 'motherboard', brand: 'MSI', name: 'MSI B760 Gaming Plus WiFi', baseEur: 155, specs: { socket: 'LGA1700', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 256, m2Slots: 2 } },
  { id: 'mbo-z790-tomahawk', category: 'motherboard', brand: 'MSI', name: 'MSI MAG Z790 Tomahawk WiFi', baseEur: 249, specs: { socket: 'LGA1700', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 256, m2Slots: 4 } },
  { id: 'mbo-z890-aorus', category: 'motherboard', brand: 'Gigabyte', name: 'Gigabyte Z890 Aorus Elite WiFi7', baseEur: 279, specs: { socket: 'LGA1851', ddr: 'DDR5', formFactor: 'ATX', maxRamGb: 256, m2Slots: 4 } },

  // RAM
  { id: 'ram-16-ddr4-3200', category: 'ram', brand: 'Corsair', name: 'Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200', baseEur: 38, specs: { ddr: 'DDR4', capacityGb: 16, sticks: 2, speed: 3200, cl: 16 } },
  { id: 'ram-32-ddr4-3600', category: 'ram', brand: 'Kingston', name: 'Kingston Fury Beast 32GB (2x16GB) DDR4-3600', baseEur: 69, specs: { ddr: 'DDR4', capacityGb: 32, sticks: 2, speed: 3600, cl: 18 } },
  { id: 'ram-32-ddr5-6000-gskill', category: 'ram', brand: 'G.Skill', name: 'G.Skill Flare X5 32GB (2x16GB) DDR5-6000 CL30', baseEur: 109, specs: { ddr: 'DDR5', capacityGb: 32, sticks: 2, speed: 6000, cl: 30 } },
  { id: 'ram-32-ddr5-6000-corsair', category: 'ram', brand: 'Corsair', name: 'Corsair Vengeance 32GB (2x16GB) DDR5-6000 CL30', baseEur: 118, specs: { ddr: 'DDR5', capacityGb: 32, sticks: 2, speed: 6000, cl: 30 } },
  { id: 'ram-32-ddr5-6000-team', category: 'ram', brand: 'TeamGroup', name: 'TeamGroup T-Create Expert 32GB (2x16GB) DDR5-6000 CL30', baseEur: 104, specs: { ddr: 'DDR5', capacityGb: 32, sticks: 2, speed: 6000, cl: 30 } },
  { id: 'ram-64-ddr5-6000', category: 'ram', brand: 'G.Skill', name: 'G.Skill Trident Z5 Neo 64GB (2x32GB) DDR5-6000 CL30', baseEur: 224, specs: { ddr: 'DDR5', capacityGb: 64, sticks: 2, speed: 6000, cl: 30 } },
  { id: 'ram-96-ddr5-6000', category: 'ram', brand: 'Corsair', name: 'Corsair Vengeance 96GB (2x48GB) DDR5-6000 CL30', baseEur: 339, specs: { ddr: 'DDR5', capacityGb: 96, sticks: 2, speed: 6000, cl: 30 } },

  // GPUs
  { id: 'gpu-rx6600', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 6600 8GB', baseEur: 205, specs: { tdp: 132, vramGb: 8, lengthMm: 240, recPsuW: 450 } },
  { id: 'gpu-rx7600', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 7600 8GB', baseEur: 265, specs: { tdp: 165, vramGb: 8, lengthMm: 240, recPsuW: 550 } },
  { id: 'gpu-rx7700xt', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 7700 XT 12GB', baseEur: 419, specs: { tdp: 245, vramGb: 12, lengthMm: 302, recPsuW: 650 } },
  { id: 'gpu-rx7800xt', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 7800 XT 16GB', baseEur: 489, specs: { tdp: 263, vramGb: 16, lengthMm: 302, recPsuW: 700 } },
  { id: 'gpu-rx7900gre', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 7900 GRE 16GB', baseEur: 569, specs: { tdp: 260, vramGb: 16, lengthMm: 320, recPsuW: 700 } },
  { id: 'gpu-rx7900xtx', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 7900 XTX 24GB', baseEur: 929, specs: { tdp: 355, vramGb: 24, lengthMm: 335, recPsuW: 850 } },
  { id: 'gpu-rx9070xt', category: 'gpu', brand: 'AMD', name: 'AMD Radeon RX 9070 XT 16GB', baseEur: 689, specs: { tdp: 304, vramGb: 16, lengthMm: 320, recPsuW: 750 } },
  { id: 'gpu-b580', category: 'gpu', brand: 'Intel', name: 'Intel Arc B580 12GB', baseEur: 279, specs: { tdp: 190, vramGb: 12, lengthMm: 272, recPsuW: 600 } },
  { id: 'gpu-rtx4060', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 4060 8GB', baseEur: 299, specs: { tdp: 115, vramGb: 8, lengthMm: 242, recPsuW: 500 } },
  { id: 'gpu-rtx4060ti', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 4060 Ti 16GB', baseEur: 439, specs: { tdp: 165, vramGb: 16, lengthMm: 267, recPsuW: 550 } },
  { id: 'gpu-rtx4070s', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 4070 Super 12GB', baseEur: 619, specs: { tdp: 220, vramGb: 12, lengthMm: 280, recPsuW: 650 } },
  { id: 'gpu-rtx4070tis', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 4070 Ti Super 16GB', baseEur: 829, specs: { tdp: 285, vramGb: 16, lengthMm: 315, recPsuW: 750 } },
  { id: 'gpu-rtx4080s', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 4080 Super 16GB', baseEur: 1049, specs: { tdp: 320, vramGb: 16, lengthMm: 336, recPsuW: 850 } },
  { id: 'gpu-rtx5070ti', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 5070 Ti 16GB', baseEur: 899, specs: { tdp: 300, vramGb: 16, lengthMm: 320, recPsuW: 750 } },
  { id: 'gpu-rtx5080', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 5080 16GB', baseEur: 1199, specs: { tdp: 360, vramGb: 16, lengthMm: 340, recPsuW: 850 } },
  { id: 'gpu-rtx5090', category: 'gpu', brand: 'NVIDIA', name: 'NVIDIA GeForce RTX 5090 32GB', baseEur: 2349, specs: { tdp: 575, vramGb: 32, lengthMm: 358, recPsuW: 1000 } },

  // Storage
  { id: 'ssd-lexar-nm790-1tb', category: 'storage', brand: 'Lexar', name: 'Lexar NM790 1TB NVMe PCIe 4.0', baseEur: 69, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 1000, tdp: 5 } },
  { id: 'ssd-lexar-nm790-2tb', category: 'storage', brand: 'Lexar', name: 'Lexar NM790 2TB NVMe PCIe 4.0', baseEur: 124, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 2000, tdp: 6 } },
  { id: 'ssd-wd-sn770-1tb', category: 'storage', brand: 'WD', name: 'WD Black SN770 1TB NVMe PCIe 4.0', baseEur: 74, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 1000, tdp: 5 } },
  { id: 'ssd-wd-sn850x-2tb', category: 'storage', brand: 'WD', name: 'WD Black SN850X 2TB NVMe PCIe 4.0', baseEur: 149, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 2000, tdp: 7 } },
  { id: 'ssd-990pro-2tb', category: 'storage', brand: 'Samsung', name: 'Samsung 990 Pro 2TB NVMe PCIe 4.0', baseEur: 159, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 2000, tdp: 7 } },
  { id: 'ssd-990pro-4tb', category: 'storage', brand: 'Samsung', name: 'Samsung 990 Pro 4TB NVMe PCIe 4.0', baseEur: 299, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 4000, tdp: 8 } },
  { id: 'ssd-crucial-p3p-1tb', category: 'storage', brand: 'Crucial', name: 'Crucial P3 Plus 1TB NVMe PCIe 4.0', baseEur: 59, specs: { type: 'NVMe', pcie: '4.0', capacityGb: 1000, tdp: 5 } },
  { id: 'ssd-crucial-t705-2tb', category: 'storage', brand: 'Crucial', name: 'Crucial T705 2TB NVMe PCIe 5.0', baseEur: 289, specs: { type: 'NVMe', pcie: '5.0', capacityGb: 2000, tdp: 10 } },
  { id: 'hdd-seagate-4tb', category: 'storage', brand: 'Seagate', name: 'Seagate BarraCuda 4TB HDD 3.5"', baseEur: 89, specs: { type: 'HDD', capacityGb: 4000, tdp: 6 } },

  // PSUs
  { id: 'psu-msi-a650bn', category: 'psu', brand: 'MSI', name: 'MSI MAG A650BN 650W 80+ Bronze', baseEur: 58, specs: { wattage: 650, efficiency: '80+ Bronze', modular: 'Non', atx3: false } },
  { id: 'psu-corsair-rm750e', category: 'psu', brand: 'Corsair', name: 'Corsair RM750e (ATX 3.0) 750W 80+ Gold', baseEur: 109, specs: { wattage: 750, efficiency: '80+ Gold', modular: 'Full', atx3: true } },
  { id: 'psu-seasonic-gx750', category: 'psu', brand: 'Seasonic', name: 'Seasonic Focus GX-750 750W 80+ Gold', baseEur: 118, specs: { wattage: 750, efficiency: '80+ Gold', modular: 'Full', atx3: true } },
  { id: 'psu-corsair-rm850x', category: 'psu', brand: 'Corsair', name: 'Corsair RM850x 850W 80+ Gold', baseEur: 139, specs: { wattage: 850, efficiency: '80+ Gold', modular: 'Full', atx3: true } },
  { id: 'psu-bequiet-pp12-850', category: 'psu', brand: 'be quiet!', name: 'be quiet! Pure Power 12 M 850W 80+ Gold', baseEur: 129, specs: { wattage: 850, efficiency: '80+ Gold', modular: 'Full', atx3: true } },
  { id: 'psu-seasonic-gx1000', category: 'psu', brand: 'Seasonic', name: 'Seasonic Focus GX-1000 1000W 80+ Gold', baseEur: 169, specs: { wattage: 1000, efficiency: '80+ Gold', modular: 'Full', atx3: true } },
  { id: 'psu-corsair-hx1200i', category: 'psu', brand: 'Corsair', name: 'Corsair HX1200i 1200W 80+ Platinum', baseEur: 269, specs: { wattage: 1200, efficiency: '80+ Platinum', modular: 'Full', atx3: true } },

  // Cases
  { id: 'case-montech-903', category: 'case', brand: 'Montech', name: 'Montech AIR 903 MAX', baseEur: 69, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 400, maxCoolerMm: 180, maxRadMm: 360 } },
  { id: 'case-fractal-pop', category: 'case', brand: 'Fractal Design', name: 'Fractal Design Pop Air', baseEur: 85, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 405, maxCoolerMm: 170, maxRadMm: 280 } },
  { id: 'case-corsair-4000d', category: 'case', brand: 'Corsair', name: 'Corsair 4000D Airflow', baseEur: 92, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 360, maxCoolerMm: 170, maxRadMm: 360 } },
  { id: 'case-lianli-216', category: 'case', brand: 'Lian Li', name: 'Lian Li Lancool 216', baseEur: 105, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 392, maxCoolerMm: 180, maxRadMm: 360 } },
  { id: 'case-nzxt-h6', category: 'case', brand: 'NZXT', name: 'NZXT H6 Flow', baseEur: 109, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 365, maxCoolerMm: 163, maxRadMm: 360 } },
  { id: 'case-fractal-north', category: 'case', brand: 'Fractal Design', name: 'Fractal Design North', baseEur: 139, specs: { formFactors: ['ATX', 'mATX', 'ITX'], maxGpuMm: 355, maxCoolerMm: 170, maxRadMm: 360 } },
  { id: 'case-ap201', category: 'case', brand: 'ASUS', name: 'ASUS Prime AP201 (mATX)', baseEur: 79, specs: { formFactors: ['mATX', 'ITX'], maxGpuMm: 338, maxCoolerMm: 170, maxRadMm: 360 } },
  { id: 'case-nr200p', category: 'case', brand: 'Cooler Master', name: 'Cooler Master NR200P (ITX)', baseEur: 89, specs: { formFactors: ['ITX'], maxGpuMm: 330, maxCoolerMm: 155, maxRadMm: 280 } },

  // Other (Monitors & Peripherals)
  { id: 'mon-aoc-24g4', category: 'other', brand: 'AOC', name: 'AOC 24G4X 24" 1080p 180Hz IPS', baseEur: 139, specs: { type: 'Monitor' } },
  { id: 'mon-dell-g2724d', category: 'other', brand: 'Dell', name: 'Dell G2724D 27" 1440p 165Hz IPS', baseEur: 249, specs: { type: 'Monitor' } },
  { id: 'mon-lg-27gr83q', category: 'other', brand: 'LG', name: 'LG UltraGear 27GR83Q 27" 1440p 240Hz IPS', baseEur: 349, specs: { type: 'Monitor' } },
  { id: 'mon-msi-321urx', category: 'other', brand: 'MSI', name: 'MSI MAG 321UPX 32" 4K 240Hz QD-OLED', baseEur: 949, specs: { type: 'Monitor' } }
];

const PRESETS = [
  {
    id: 'budget-1080p',
    name: 'Budget 1080p Gaming',
    badge: '≈ 850 €',
    description: 'Odličan omjer cijene i performansi za 1080p gaming i svakodnevni rad.',
    items: [
      { catalogId: 'cpu-r5-5600', quantity: 1 },
      { catalogId: 'clr-ak400', quantity: 1 },
      { catalogId: 'mbo-b550m-pro4', quantity: 1 },
      { catalogId: 'ram-16-ddr4-3200', quantity: 1 },
      { catalogId: 'gpu-rx7600', quantity: 1 },
      { catalogId: 'ssd-crucial-p3p-1tb', quantity: 1 },
      { catalogId: 'psu-msi-a650bn', quantity: 1 },
      { catalogId: 'case-montech-903', quantity: 1 }
    ]
  },
  {
    id: 'sweet-spot-1440p',
    name: '1440p Sweet Spot (AM5)',
    badge: '≈ 1.550 €',
    description: 'Moderna AM5 platforma s velikim potencijalom za buduću nadogradnju.',
    items: [
      { catalogId: 'cpu-r5-7600', quantity: 1 },
      { catalogId: 'clr-ps120', quantity: 1 },
      { catalogId: 'mbo-b650-eagle', quantity: 1 },
      { catalogId: 'ram-32-ddr5-6000-gskill', quantity: 1 },
      { catalogId: 'gpu-rtx4070s', quantity: 1 },
      { catalogId: 'ssd-lexar-nm790-2tb', quantity: 1 },
      { catalogId: 'psu-corsair-rm750e', quantity: 1 },
      { catalogId: 'case-corsair-4000d', quantity: 1 }
    ]
  },
  {
    id: 'high-end-4k',
    name: '4K High-End Gaming',
    badge: '≈ 2.750 €',
    description: 'X3D procesor i vrhunska kartica za 4K gaming bez kompromisa.',
    items: [
      { catalogId: 'cpu-r7-9800x3d', quantity: 1 },
      { catalogId: 'clr-lf3-360', quantity: 1 },
      { catalogId: 'mbo-x870-tomahawk', quantity: 1 },
      { catalogId: 'ram-64-ddr5-6000', quantity: 1 },
      { catalogId: 'gpu-rtx5080', quantity: 1 },
      { catalogId: 'ssd-990pro-2tb', quantity: 1 },
      { catalogId: 'psu-seasonic-gx1000', quantity: 1 },
      { catalogId: 'case-lianli-216', quantity: 1 }
    ]
  },
  {
    id: 'workstation',
    name: 'Workstation / Render / AI',
    badge: '≈ 2.400 €',
    description: '16 jezgri, 64GB RAM-a i brzi NVMe SSD za video montažu, 3D i lokalne modele.',
    items: [
      { catalogId: 'cpu-r9-9950x', quantity: 1 },
      { catalogId: 'clr-lf3-360', quantity: 1 },
      { catalogId: 'mbo-x870-tomahawk', quantity: 1 },
      { catalogId: 'ram-64-ddr5-6000', quantity: 1 },
      { catalogId: 'gpu-rtx4070tis', quantity: 1 },
      { catalogId: 'ssd-990pro-4tb', quantity: 1 },
      { catalogId: 'psu-corsair-rm850x', quantity: 1 },
      { catalogId: 'case-fractal-north', quantity: 1 }
    ]
  },
  {
    id: 'office-dev',
    name: 'Tihi Ured / Dev PC',
    badge: '≈ 700 €',
    description: 'Brz, tih i štedljiv PC s integriranom grafikom za programiranje i uredski rad.',
    items: [
      { catalogId: 'cpu-r5-7600', quantity: 1 },
      { catalogId: 'clr-bequiet-pr2', quantity: 1 },
      { catalogId: 'mbo-b650m-hdv', quantity: 1 },
      { catalogId: 'ram-32-ddr5-6000-team', quantity: 1 },
      { catalogId: 'ssd-wd-sn770-1tb', quantity: 1 },
      { catalogId: 'psu-msi-a650bn', quantity: 1 },
      { catalogId: 'case-ap201', quantity: 1 }
    ]
  }
];

function getCountryByCode(code) {
  return COUNTRIES.find((c) => c.code === code) || COUNTRIES[0];
}

function getStoresByCountries(countryCodes) {
  if (!Array.isArray(countryCodes) || countryCodes.length === 0) return STORES;
  const set = new Set(countryCodes.map((c) => String(c).toUpperCase()));
  return STORES.filter((s) => set.has(s.country));
}

function getComponentById(id) {
  return COMPONENTS.find((c) => c.id === id) || null;
}

function buildSearchUrl(store, query) {
  const encoded = encodeURIComponent(String(query || '').trim());
  return store.searchUrl.replace('{q}', encoded);
}

function findCatalogMatch(name) {
  if (!name) return null;
  const q = String(name).toLowerCase().trim();
  if (!q) return null;

  // Exact match
  const exact = COMPONENTS.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;

  // Token overlap scoring
  const tokens = q.split(/[\s\-_/(),+]+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return null;

  let best = null;
  let bestScore = 0;

  for (const comp of COMPONENTS) {
    const hay = `${comp.name} ${comp.brand} ${comp.category}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) {
        score += tok.length >= 4 ? 3 : 2;
      }
    }
    // Bonus for substring containment
    if (hay.includes(q)) score += 6;
    if (q.includes(comp.name.toLowerCase())) score += 6;

    // Require meaningful match
    const normalized = score / (tokens.length * 2.5);
    if (normalized >= 0.65 && score > bestScore) {
      bestScore = score;
      best = comp;
    }
  }

  return best;
}

module.exports = {
  CATEGORIES,
  COUNTRIES,
  STORES,
  COMPONENTS,
  PRESETS,
  getCountryByCode,
  getStoresByCountries,
  getComponentById,
  buildSearchUrl,
  findCatalogMatch
};

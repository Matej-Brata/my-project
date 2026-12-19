# PC Cjenik+ — Pretraživač cijena PC komponenti u više država

Web aplikacija za sastavljanje PC konfiguracije, pretraživanje i usporedbu cijena po **komponenti, državi i trgovini**, s izračunom **sveukupne cijene** (uključujući dostavu, razliku PDV-a i procjenu uvoza izvan EU), provjerom kompatibilnosti, živim tečajevima valuta i brojnim dodatnim alatima.

## Glavne funkcije

- **Unos konfiguracije na više načina:**
  - Brzo dodavanje po kategoriji (CPU, Hlađenje, MBO, RAM, GPU, SSD/HDD, PSU, Kućište, Ostalo) uz **autocomplete** katalog od 80+ popularnih komponenti ili slobodan unos bilo kojeg naziva.
  - **Zalijepi cijelu listu** (*Bulk Paste*) — prepoznaje količine (`2x`), oznake (`CPU:`), nazive s foruma i katalog.
  - **5 gotovih predložaka** (*Budget 1080p*, *1440p Sweet Spot*, *4K High-End*, *Workstation/AI*, *Tihi Ured/Dev PC*).
- **Pretraga i usporedba u 11 država i 35+ trgovina:**
  - 🇭🇷 **Hrvatska** (Nabava.net, Jeftinije.hr, Futura IT, Links, Instar, Protis, Mikronis, HGSPOT)
  - 🇩🇪 **Njemačka** (Geizhals.de, Idealo.de, Mindfactory, Alternate.de, Caseking, Notebooksbilliger, Amazon.de)
  - 🇦🇹 **Austrija** (Geizhals.at, Alternate.at, MediaMarkt.at)
  - 🇸🇮 **Slovenija** (Ceneje.si, Mimovrste, BigBang.si)
  - 🇵🇱 **Poljska** (Ceneo.pl, x-kom.pl, Morele.net)
  - 🇨🇿 **Češka** (Heureka.cz, Alza.cz)
  - 🇭🇺 **Mađarska** (Árukereső.hu, Alza.hu)
  - 🇧🇦 **BiH** & 🇷🇸 **Srbija** (OLX.ba, KupujemProdajem, Eponuda.com)
  - 🇬🇧 **UK** & 🇺🇸 **SAD** (PCPartPicker, Amazon.co.uk, Scan.co.uk, Amazon.com, Newegg, B&H Photo)
- **Tri strategije ukupne cijene:**
  - **Najjeftinije po komponenti (Split Buy)** s konsolidacijom dostave po trgovini/državi
  - **Najbolja jedna država** (usporedba ukupne cijene sa svim troškovima i rokom dostave)
  - **Najbolja jedna trgovina** (za jednu pošiljku i jednostavnije jamstvo)
- **Živi tečajevi valuta:** Automatsko dohvaćanje tečajeva (EUR, USD, GBP, CHF, PLN, CZK, HUF, BAM, RSD) putem javnog **Frankfurter API (ECB)** s offline fallbackom.
- **PDV i uvoz izvan EU:** Procjena razlike PDV-a unutar EU te uvoznog PDV-a/posredovanja pri narudžbi izvan EU (npr. SAD, UK, BiH, Srbija).
- **Korisnički unos stvarne cijene & ciljani alarmi:** Klikom na `✎` možete upisati stvarno pronađenu cijenu, trgovinu i link; aplikacija je trajno sprema i uračunava u sve usporedbe te vas obavještava ako je dostignuta ciljana cijena.
- **Provjera kompatibilnosti i potrošnje struje:** Socket (AM4/AM5/LGA1700/LGA1851), DDR4/DDR5, duljina GPU-a, visina hladnjaka / AIO radijator, format matične, preporučeno napajanje i godišnji trošak struje (`kWh/god` i `€/god`).
- **Grafikoni:** Stacked bar chart usporedbe država, donut chart raspodjele budžeta po kategorijama i grafikon kretanja cijena kroz vrijeme.
- **Spremljene konfiguracije i usporedba A vs B:** Spremajte više konfiguracija, pratite povijest cijena i usporedite dvije konfiguracije jednu uz drugu.
- **Izvoz i dijeljenje:** CSV (Excel s UTF-8 BOM), JSON izvoz/uvoz, Markdown tablica (Discord/Reddit/Bug.hr), ispis/PDF i **link za dijeljenje** ugrađen u URL.
- **Tamna i svijetla tema.**

## Pokretanje

Ne zahtijeva nikakve vanjske `npm` pakete — potreban je samo **Node.js 18+**.

```bash
npm start
```

Zatim otvorite u pregledniku: [http://localhost:3000](http://localhost:3000)

Za pokretanje automatskih testova:

```bash
npm test
```

## Opcionalna Live API pretraga (stvarne cijene s interneta)

Zbog anti-bot/CAPTCHA zaštite većine trgovina, aplikacija **ne koristi agresivni scraping niti zaobilazi zaštite**. Umjesto toga:
- **Bez API ključa:** koristi referentne tržišne procjene iz ugrađenog kataloga, stvarne ECB tečajeve valuta, izravne linkove za pretragu u 35+ trgovina i vaše ručno unesene cijene (sve jasno označeno).
- **S API ključem:** u **Postavkama** aplikacije (ili u `.env` datoteci prema `.env.example`) možete unijeti vlastiti **SerpAPI** ključ (Google Shopping po državama) ili **Google Custom Search JSON API** ključ (`GOOGLE_CSE_KEY` + `GOOGLE_CSE_CX`) za stvarnu automatsku pretragu ponuda uživo.

## Struktura projekta

```text
server.js              # Node.js HTTP poslužitelj i REST API
lib/
  catalog.js           # Države, 35+ trgovina, 80+ komponenti, predlošci
  currency.js          # Frankfurter API (ECB) tečajevi + fallback
  pricing.js           # Izračun cijena, dostave, PDV/carine i optimizacija
  compatibility.js     # Provjera kompatibilnosti i potrošnja energije
  liveSearch.js        # Opcionalna SerpAPI / Google CSE integracija
  parser.js            # Pametni parser višeredne liste komponenti
  storage.js           # Lokalna JSON pohrana (data/store.json, settings.json)
public/
  index.html           # Hrvatsko sučelje s modalima i karticama
  styles.css           # Responzivna tamna/svijetla tema + print stilovi
  app.js               # Frontend logika, SVG grafikoni, izvoz/dijeljenje
tests/
  run-tests.js         # Automatizirani unit i REST API testovi
```

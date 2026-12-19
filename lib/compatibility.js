'use strict';

const { getComponentById, findCatalogMatch } = require('./catalog');

/**
 * Provjera kompatibilnosti PC konfiguracije i procjena potrošnje struje.
 */
function checkCompatibility(items, electricityPricePerKwh = 0.17, hoursPerDay = 5) {
  const resolved = items
    .filter((i) => i.included !== false)
    .map((item) => {
      const comp = item.catalogId ? getComponentById(item.catalogId) : findCatalogMatch(item.name);
      return {
        ...item,
        category: item.category || (comp ? comp.category : 'other'),
        specs: item.specs || (comp ? comp.specs : null),
        matchedName: comp ? comp.name : item.name
      };
    });

  const findByCat = (cat) => resolved.filter((r) => r.category === cat);
  const cpu = findByCat('cpu')[0];
  const cooler = findByCat('cooler')[0];
  const mbo = findByCat('motherboard')[0];
  const rams = findByCat('ram');
  const gpu = findByCat('gpu')[0];
  const storages = findByCat('storage');
  const psu = findByCat('psu')[0];
  const pcCase = findByCat('case')[0];

  const issues = []; // { level: 'error' | 'warning' | 'ok' | 'info', title, detail }

  // 1) CPU <-> MBO socket
  if (cpu && cpu.specs?.socket && mbo && mbo.specs?.socket) {
    if (cpu.specs.socket !== mbo.specs.socket) {
      issues.push({
        level: 'error',
        title: 'Nekompatibilan socket (CPU ↔ Matična)',
        detail: `${cpu.matchedName} koristi socket ${cpu.specs.socket}, a ${mbo.matchedName} koristi ${mbo.specs.socket}.`
      });
    } else {
      issues.push({
        level: 'ok',
        title: 'Socket kompatibilan',
        detail: `CPU i matična ploča koriste socket ${cpu.specs.socket}.`
      });
    }
  }

  // 2) RAM <-> MBO / CPU DDR tip
  if (rams.length > 0 && mbo && mbo.specs?.ddr) {
    for (const ram of rams) {
      if (ram.specs?.ddr && ram.specs.ddr !== mbo.specs.ddr) {
        issues.push({
          level: 'error',
          title: 'Nekompatibilan tip RAM-a',
          detail: `${ram.matchedName} je ${ram.specs.ddr}, dok matična ${mbo.matchedName} podržava ${mbo.specs.ddr}.`
        });
      } else if (ram.specs?.ddr) {
        issues.push({
          level: 'ok',
          title: 'RAM generacija odgovara',
          detail: `${ram.matchedName} (${ram.specs.ddr}) je kompatibilan s matičnom pločom.`
        });
      }
    }
  }

  // 3) GPU <-> CPU integrirana grafika check
  if (!gpu && cpu && cpu.specs && cpu.specs.integratedGpu === false) {
    issues.push({
      level: 'error',
      title: 'Nedostaje grafička kartica (nema iGPU)',
      detail: `${cpu.matchedName} nema integriranu grafiku. Potrebna je zasebna grafička kartica za sliku na monitoru.`
    });
  } else if (!gpu && cpu && cpu.specs?.integratedGpu) {
    issues.push({
      level: 'info',
      title: 'Koristi integriranu grafiku',
      detail: `${cpu.matchedName} ima integriranu grafiku — pogodno za uredski rad, ne za zahtjevni gaming.`
    });
  }

  // 4) Case <-> MBO form factor
  if (pcCase && pcCase.specs?.formFactors && mbo && mbo.specs?.formFactor) {
    if (!pcCase.specs.formFactors.includes(mbo.specs.formFactor)) {
      issues.push({
        level: 'error',
        title: 'Matična ploča ne stane u kućište',
        detail: `${mbo.matchedName} je formata ${mbo.specs.formFactor}, a kućište podržava samo: ${pcCase.specs.formFactors.join(', ')}.`
      });
    } else {
      issues.push({
        level: 'ok',
        title: 'Format matične odgovara kućištu',
        detail: `${mbo.specs.formFactor} ploča stane u ${pcCase.matchedName}.`
      });
    }
  }

  // 5) GPU length <-> Case clearance
  if (gpu && gpu.specs?.lengthMm && pcCase && pcCase.specs?.maxGpuMm) {
    if (gpu.specs.lengthMm > pcCase.specs.maxGpuMm) {
      issues.push({
        level: 'error',
        title: 'Grafička kartica je preduga za kućište',
        detail: `${gpu.matchedName} je duga ${gpu.specs.lengthMm} mm, a kućište podržava do ${pcCase.specs.maxGpuMm} mm.`
      });
    } else if (pcCase.specs.maxGpuMm - gpu.specs.lengthMm < 15) {
      issues.push({
        level: 'warning',
        title: 'Vrlo mali prostor za GPU',
        detail: `Preostaje samo ${pcCase.specs.maxGpuMm - gpu.specs.lengthMm} mm razmaka u kućištu. Provjerite prednje ventilatore/radijator.`
      });
    } else {
      issues.push({
        level: 'ok',
        title: 'GPU duljina odgovara',
        detail: `${gpu.specs.lengthMm} mm / maks. ${pcCase.specs.maxGpuMm} mm.`
      });
    }
  }

  // 6) Cooler <-> Case height / radiator & CPU socket
  if (cooler && cooler.specs) {
    if (cpu && cpu.specs?.socket && Array.isArray(cooler.specs.sockets)) {
      if (!cooler.specs.sockets.includes(cpu.specs.socket)) {
        issues.push({
          level: 'error',
          title: 'Hladnjak ne podržava CPU socket',
          detail: `${cooler.matchedName} ne navodi podršku za ${cpu.specs.socket}.`
        });
      }
    }
    if (cooler.specs.type === 'Air' && pcCase && pcCase.specs?.maxCoolerMm && cooler.specs.heightMm) {
      if (cooler.specs.heightMm > pcCase.specs.maxCoolerMm) {
        issues.push({
          level: 'error',
          title: 'Zračni hladnjak je previsok za kućište',
          detail: `Visina hladnjaka je ${cooler.specs.heightMm} mm, a kućište prima do ${pcCase.specs.maxCoolerMm} mm.`
        });
      } else {
        issues.push({
          level: 'ok',
          title: 'Visina hladnjaka odgovara',
          detail: `${cooler.specs.heightMm} mm / maks. ${pcCase.specs.maxCoolerMm} mm.`
        });
      }
    }
    if (cooler.specs.type === 'AIO' && pcCase && pcCase.specs?.maxRadMm && cooler.specs.radMm) {
      if (cooler.specs.radMm > pcCase.specs.maxRadMm) {
        issues.push({
          level: 'error',
          title: 'AIO radijator ne stane u kućište',
          detail: `${cooler.matchedName} koristi ${cooler.specs.radMm} mm radijator, a kućište podržava do ${pcCase.specs.maxRadMm} mm.`
        });
      } else {
        issues.push({
          level: 'ok',
          title: 'AIO radijator odgovara',
          detail: `${cooler.specs.radMm} mm / maks. ${pcCase.specs.maxRadMm} mm.`
        });
      }
    }
  }

  // 7) Procjena potrošnje energije (TDP) i napajanja
  const cpuTdp = cpu?.specs?.tdp || 65;
  const gpuTdp = gpu?.specs?.tdp || 0;
  const storageTdp = storages.reduce((s, d) => s + (d.specs?.tdp || 5) * (d.quantity || 1), 0);
  const baseOverhead = 55; // matična + RAM + ventilatori + USB
  const estimatedPeakWatts = Math.round(cpuTdp + gpuTdp + storageTdp + baseOverhead);
  // Preporuka s 35% rezerve (zaobliti na 50W)
  const calcRecPsu = Math.ceil((estimatedPeakWatts * 1.35) / 50) * 50;
  const recommendedPsuWatts = Math.max(450, gpu?.specs?.recPsuW || 0, calcRecPsu);

  if (psu && psu.specs?.wattage) {
    if (psu.specs.wattage < estimatedPeakWatts * 1.1) {
      issues.push({
        level: 'error',
        title: 'Napajanje (PSU) je preslabo',
        detail: `${psu.matchedName} daje ${psu.specs.wattage}W, a procijenjeni vrh potrošnje je ${estimatedPeakWatts}W (preporuka: min. ${recommendedPsuWatts}W).`
      });
    } else if (psu.specs.wattage < recommendedPsuWatts) {
      issues.push({
        level: 'warning',
        title: 'Napajanje ima malu rezervu',
        detail: `${psu.specs.wattage}W će raditi, ali preporuka za tiši rad i skokove potrošnje je ${recommendedPsuWatts}W.`
      });
    } else {
      issues.push({
        level: 'ok',
        title: 'Napajanje ima dovoljnu snagu',
        detail: `${psu.specs.wattage}W (procjena vrha: ${estimatedPeakWatts}W, preporuka: ${recommendedPsuWatts}W).`
      });
    }
  }

  // Provjera nedostajućih ključnih dijelova
  const missingCore = [];
  if (!cpu) missingCore.push('CPU');
  if (!mbo) missingCore.push('Matična ploča');
  if (rams.length === 0) missingCore.push('RAM');
  if (storages.length === 0) missingCore.push('SSD/HDD');
  if (!psu) missingCore.push('Napajanje');
  if (!pcCase) missingCore.push('Kućište');
  if (missingCore.length > 0 && resolved.length > 0) {
    issues.push({
      level: 'info',
      title: 'Konfiguracija nije potpuna',
      detail: `Nedostaju osnovni dijelovi: ${missingCore.join(', ')}.`
    });
  }

  // Godišnji trošak struje (prosječno 45% opterećenja kroz zadani broj sati dnevno + idle)
  const avgLoadWatts = Math.round(estimatedPeakWatts * 0.45);
  const kwhPerYear = Math.round(((avgLoadWatts * hoursPerDay * 365) / 1000) * 10) / 10;
  const costPerYearEur = Math.round(kwhPerYear * electricityPricePerKwh * 100) / 100;

  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warningCount = issues.filter((i) => i.level === 'warning').length;

  return {
    status: errorCount > 0 ? 'error' : warningCount > 0 ? 'warning' : 'ok',
    errorCount,
    warningCount,
    issues,
    power: {
      cpuTdp,
      gpuTdp,
      otherTdp: storageTdp + baseOverhead,
      estimatedPeakWatts,
      recommendedPsuWatts,
      installedPsuWatts: psu?.specs?.wattage || null,
      avgLoadWatts,
      hoursPerDay,
      electricityPricePerKwh,
      kwhPerYear,
      costPerYearEur
    }
  };
}

module.exports = {
  checkCompatibility
};

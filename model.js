// Fusion grid calculator. An illustration, not a forecast.
// Units: generation in TWh (billion kWh), CO2 in million metric tons (Mt).
// 2025 base: EIA, electric power sector. See sources.md.
const BASE = { year: 2025, end: 2060, total: 4260, coal: 731, gas: 1700, coalCO2: 750, gasCO2: 712, otherCO2: 23 };
const PLANT = { gw: 1, cf: 0.9, ramp: 15 };          // plant size, share of hours running, years to reach full build rate
const PLANT_TWH = PLANT.gw * 8.76 * PLANT.cf;        // 7.884 TWh a year
const CAR = 4.29;                                    // EPA: metric tons CO2e per car per year

function runModel({ start, rate, demand, clean, first }) {
  const fossil0 = BASE.coal + BASE.gas, clean0 = BASE.total - fossil0;
  const kc = BASE.coalCO2 / BASE.coal, kg = BASE.gasCO2 / BASE.gas;
  let plants = 0, avoided = 0; const rows = [];
  for (let y = BASE.year; y <= BASE.end; y++) {
    const n = y - BASE.year;
    const need = BASE.total * Math.pow(1 + demand / 100, n);
    const other = Math.min(need, clean0 + clean * n);
    const fossil = need - other;
    // Without fusion: extra fossil demand is met by gas; falling demand shrinks coal and gas together.
    let coal = fossil >= fossil0 ? BASE.coal : BASE.coal * fossil / fossil0, gas = fossil - coal;
    const co2No = coal * kc + gas * kg + BASE.otherCO2;
    if (rate > 0 && y >= start) {
      const built = plants + Math.max(1, Math.round(rate * Math.min(1, (y - start) / PLANT.ramp)));
      plants = Math.max(plants, Math.min(built, Math.ceil(fossil / PLANT_TWH))); // stop building once fossil power is gone
    }
    const fusion = Math.min(plants * PLANT_TWH, fossil);
    let left = fusion;
    if (first === 'coal') { const c = Math.min(coal, left); coal -= c; left -= c; gas -= left; }
    else { const g = Math.min(gas, left); gas -= g; left -= g; coal -= left; }
    coal = Math.max(0, coal); gas = Math.max(0, gas);
    const co2 = coal * kc + gas * kg + BASE.otherCO2;
    avoided += co2No - co2;
    rows.push({ y, need, other, coal, gas, fusion, plants, co2, co2No, avoided });
  }
  return rows;
}
if (typeof module !== 'undefined') module.exports = { runModel, BASE, PLANT, PLANT_TWH, CAR };

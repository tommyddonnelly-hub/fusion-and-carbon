// Fusion grid calculator. An illustration, not a forecast.
// Units: generation in TWh (billion kWh), CO2 in million metric tons (Mt).
// 2025 base. United States: EIA, electric power sector. Europe and Asia: Ember, with CO2 put on EIA's
// smokestack-only basis. Europe includes Russia and Turkiye; Asia excludes the Middle East. See sources.md.
const BASE = { year: 2025, end: 2100 };
const REGIONS = {
  us:   { name: 'the United States', button: 'United States', total: 4260,    coal: 731,    gas: 1700,   coalCO2: 750,  gasCO2: 712, otherCO2: 23,  grew: 119, wind_solar: 87 },
  eu:   { name: 'Europe',            button: 'Europe',        total: 5111.5,  coal: 654.2,  gas: 1223.4, coalCO2: 690,  gasCO2: 495, otherCO2: 80,  grew: 18,  wind_solar: 71 },
  asia: { name: 'Asia',              button: 'Asia',          total: 16834.6, coal: 8757.3, gas: 1696.9, coalCO2: 8470, gasCO2: 800, otherCO2: 131, grew: 600, wind_solar: 596 },
};
const PLANT = { gw: 1, cf: 0.9, ramp: 15 };          // plant size, share of hours running, years to reach full build rate
const PLANT_TWH = PLANT.gw * 8.76 * PLANT.cf;        // 7.884 TWh a year
const CAR = 4.29;                                    // EPA: metric tons CO2e per car per year

// The plant and clean power sliders are set for a grid the size of the U.S. one. Each region scales them
// by its own electricity use, is worked out separately, and is then added to the total.
const scale = id => REGIONS[id].total / REGIONS.us.total;
function runModel({ regions = ['us'], rate, clean, ...rest }) {
  const runs = regions.map(id => runRegion(REGIONS[id], { ...rest, rate: rate * scale(id), clean: clean * scale(id) }));
  return runs[0].map((row, i) => {
    const sum = { y: row.y };
    for (const k in row) if (k !== 'y') sum[k] = runs.reduce((t, run) => t + run[i][k], 0);
    return sum;
  });
}

function runRegion(R, { start, rate, demand, clean, first }) {
  const fossil0 = R.coal + R.gas, clean0 = R.total - fossil0;
  const kc = R.coalCO2 / R.coal, kg = R.gasCO2 / R.gas;
  let plants = 0, avoided = 0; const rows = [];
  for (let y = BASE.year; y <= BASE.end; y++) {
    const n = y - BASE.year;
    const need = R.total * Math.pow(1 + demand / 100, n);
    const other = Math.min(need, clean0 + clean * n);
    const fossil = need - other;
    // Without fusion: extra fossil demand is met by gas; falling demand shrinks coal and gas together.
    let coal = fossil >= fossil0 ? R.coal : R.coal * fossil / fossil0, gas = fossil - coal;
    const co2No = coal * kc + gas * kg + R.otherCO2;
    if (rate > 0 && y >= start) {
      const built = plants + Math.max(1, Math.round(rate * Math.min(1, (y - start) / PLANT.ramp)));
      plants = Math.max(plants, Math.min(built, Math.ceil(fossil / PLANT_TWH))); // stop building once fossil power is gone
    }
    const fusion = Math.min(plants * PLANT_TWH, fossil);
    let left = fusion;
    if (first === 'coal') { const c = Math.min(coal, left); coal -= c; left -= c; gas -= left; }
    else { const g = Math.min(gas, left); gas -= g; left -= g; coal -= left; }
    coal = Math.max(0, coal); gas = Math.max(0, gas);
    const co2 = coal * kc + gas * kg + R.otherCO2;
    avoided += co2No - co2;
    rows.push({ y, need, other, coal, gas, fusion, plants, co2, co2No, avoided });
  }
  return rows;
}
if (typeof module !== 'undefined') module.exports = { runModel, REGIONS, scale, BASE, PLANT, PLANT_TWH, CAR };

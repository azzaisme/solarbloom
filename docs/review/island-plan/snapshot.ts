// Read-only input for the north-up review plates. Run from the repository root.
import { REGIONS, LANDING, OLD_CITY } from '../../../src/data/oldcity';
import { MAINLAND } from '../../../src/data/mainland';
import { seaCell, moveLandAt, regionWater, regionPond } from '../../../src/core/OldCityLayout';
import { levelAt, heightAt } from '../../../src/core/Height';

const rows = [];
for (let z = -96; z < 112; z++) {
  const row = [];
  for (let x = -96; x < 112; x++) {
    row.push([+seaCell(x, z), +(regionWater(x,z) || regionPond(x,z)), levelAt(x,z), moveLandAt(x,z)?.id ?? '', heightAt(x + 0.5, z + 0.5)]);
  }
  rows.push(row);
}
const regions = REGIONS.map(({name, landmark, gate, patch, chunks}) =>
  ({name, landmark, gate: gate.cells, patch, chunks}));
console.log(JSON.stringify({regions, rows, jetty: LANDING.jetty, spawn: LANDING.spawn,
  causeway: MAINLAND.causeway, sea: OLD_CITY.seaLevel}));

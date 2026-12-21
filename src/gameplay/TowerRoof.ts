import { ROOF_TOWER, TOWER_ROOF_ID, towerRoofLayer } from '../data/spireTowers';
import type { Sim } from './Sim';

/**
 * #981 (script 51, "Ride one up if you like"; the Card: "Every lift runs again. Step into one to ride to the top"):
 * once the Solar Spire wakes (its reward, `lifts`), the Glass Tower's roof is a rooftop of its own, reached by riding
 * its lift: Bloombot faces the tower and rides up (Game.liftAhead), and rides down again from the roof's edge. On the
 * map's overview the roof is a travel stop as the woken landmarks are (Game.botClick).
 *
 * Added to the save once (its layer is saved with the others); an older save that woke the Spire before this came
 * gets it on its next load. None in a save that left the tower out (something the player made stood there,
 * Sim.skipOccupiedTowers). Returns whether the roof is there now.
 */
export function openTowerRoof(sim: Sim): boolean {
  const st = sim.state;
  if (st.layers.some((l) => l.id === TOWER_ROOF_ID)) return true;
  if (!st.salvage?.rewards?.includes('lifts')) return false;
  const ground = st.layers.find((l) => l.kind === 'ground');
  if (ground?.towerSkip?.includes(ROOF_TOWER.id)) return false;
  const l = towerRoofLayer();
  st.layers.push(l);
  sim.grid.addLayer(l);
  sim.bus.emit('layer.added', { layerId: l.id });
  return true;
}

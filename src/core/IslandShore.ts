import { onIsland } from '../data/islandCoast';
import { isSeaChunk, moveLandAt, onJetty } from './OldCityLayout';

// The bay islands are scenery. Leave the authored movement challenge its own water.
export function skerry(x: number, z: number) {
  return (
    isSeaChunk(Math.floor(x / 16), Math.floor(z / 16)) &&
    onIsland(x, z) &&
    !moveLandAt(x, z) &&
    !onJetty(x, z) &&
    !(x >= 4 && x <= 12 && z >= 52)
  );
}

export function underArch(x: number, z: number) {
  return ((x >= 3 && x <= 6) || (x >= 10 && x <= 13)) && z >= 38 && z <= 40;
}

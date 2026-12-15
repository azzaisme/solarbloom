import { islandTones as tones } from './Palette';
import { MILL, RIVER, millBed } from '../core/IslandRiver';
import type { TileData } from '../core/types';
import type { MeshBuilder } from './ChunkRenderer';

// A shallow stone race hugs the bank then turns west along the edge of
// the growing beds. Keep the path clear and the crossing flush with the tile.
export function millGarden(b: MeshBuilder, t: TileData, h: number, repaired: boolean, flow: number, far: boolean) {
  const { x, z } = t;
  const bend = z === MILL.bend && x === MILL.repairX;
  const south = x === MILL.repairX && z >= RIVER.mill && z <= MILL.bend;
  const west = z === MILL.bend && x >= MILL.end && x <= MILL.repairX;
  const bed = millBed(x,z);
  if ((!south && !west && !bed) || t.occupantId || t.blocked) return;
  const live = t.ground === 'restored';
  const length = repaired ? 1 : .59;
  const y = h + .105;
  if (south || west) {
    for (const along of [true,false]) {
      if (along ? !south : !west) continue;
      const u = x + (along ? .8 : bend ? .4 : .5);
      const v = z + (!along ? .79 : bend ? .4 : .5);
      const span = length * (bend ? .8 : 1);
      const bar = (offset:number, dy:number, width:number, depth:number, tone:string) =>
        b.add('box',tone,[u + (along ? offset : 0), y+dy, v + (along ? 0 : offset)],
          along ? [width,depth,span] : [span,depth,width]);
      bar(0,0,.26,.064,tones.clay16);
      for (const sign of [-1,1]) bar(sign*.119,.045,.055,.085,repaired ? tones.sand35 : tones.cedar36);
      if (flow) {
        bar(0,.039 + .029*flow,.18,.013,tones.lagoon5);
        if (!far) bar(.055,.048 + .029*flow,.018,.008,tones.jade4);
      }
    }
    if (repaired && !far)
      b.add('box',tones.sand10,[x+.8, y+.069, z+(west ? .79 : .5)],[.29,.045,.09]);
  }
  if (!bed || !live || far) return;
  for (let j=0;j<3;j++) {
    const u=x+.22+j*.28, v=z+.32+.11*Math.sin(j*4+x);
    b.add('sphere',flow ? tones.cedar3 : tones.sand16,[u,y,v],[.31,.08,.38]);
    for (let i=0;i<7;i++) {
      const angle=i*2.4+j, dx=Math.sin(angle), dz=Math.cos(angle);
      const rise=flow ? .22+.11*Math.cos(i) : .065;
      b.tri(flow ? (i%2 ? tones.leaf18 : tones.fern4) : tones.gold1,
        [u-.061*dz,y+.025,v+.061*dx],[u+.061*dz,y+.025,v-.061*dx],
        [u+.15*dx,y+rise,v+.15*dz],[0,1,0]);
    }
    if (flow) {
      for(let i=0;i<6;i++) b.add('sphere', j%2 ? tones.coral7 : tones.gold14,
        [u+.058*Math.sin(i*1.047), y+.28,v+.058*Math.cos(i*1.047)],[.09,.052,.09]);
      b.add('sphere',tones.honey7,[u,y+.308,v],.083);
    }
  }
}

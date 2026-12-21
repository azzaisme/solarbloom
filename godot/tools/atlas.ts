// The same cell generator and coordinate space used by Walker, save packing and the browser renderer.
// Bake the immutable part at build time. Changes during play come from the live Sim.
import { Sim } from '../../src/gameplay/Sim';
import { newGarden } from '../../src/app/NewGarden';
import { heightAt, levelY, rampAt } from '../../src/core/Height';
import { canal, onSpillway } from '../../src/core/IslandRiver';
import { onJetty, allPiles, ISLAND_GEN, seaCell, pondCell, regionPond } from '../../src/core/OldCityLayout';
import { skerry } from '../../src/core/IslandShore';
import { REGIONS, OLD_CITY, KEEPERS, LANDING } from '../../src/data/oldcity';
import { CLOCK_FACE, brokenGlass, fallenGlass, CLOCK_WAKE_SECONDS, STOPPED_CLOCK, LOCK_OPEN_DEG, LOCK_OPEN_SECONDS } from '../../src/rendering/LandmarkPose';
import { WORKS } from '../../src/data/works';
import { SPIRE_TOWERS } from '../../src/data/spireTowers';
import { writeFileSync } from 'node:fs';

const seed = 4176460351;
const sim = new Sim(newGarden(seed));
const g = sim.grid;
const areas: string[] = [];
const features = ['paving', 'lawn', 'road', 'sand', 'clay', 'litter', 'obstacle', 'building', 'jetty', 'fresh', 'river', 'canal', 'sea'];
const cells: number[][] = [];
const props: [number,number,string,number][] = [];
const terrain = (x:number,z:number) => Math.round(1000 * (levelY(heightAt(x,z,ISLAND_GEN)) - 2.4));
const lo = OLD_CITY.min*16, hi=(OLD_CITY.max+1)*16;
for(let z=lo; z<hi; ++z) for(let x=lo; x<hi; ++x){
  const t = g.get('g', x, z)!;
  const area = sim.areas.map.areaOfCell(x,z);
  if (!areas.includes(area)) areas.push(area);
  const island = skerry(x,z);
  const water = onJetty(x,z) ? 'jetty' : canal(x,z) || onSpillway(x,z) ? 'river' :
    pondCell(x,z) || regionPond(x,z) ? 'fresh' : seaCell(x,z,ISLAND_GEN) ? 'sea' : t.feature==='water' ? 'canal' : undefined;
  const kind = island ? 'sand' : (water ?? t.feature);
  const h = terrain(x+.5,z+.5);
  const ramp = rampAt(x,z,ISLAND_GEN);
  const id = features.indexOf(kind ?? "unknown");
  if (id<0) throw new Error('Unmapped tile '+kind);
  const cell = [island ? -3270 : h, id, areas.indexOf(area), Number(t.blocked) | (island?2:0)];
  if (ramp) cell.push(terrain(x+.99999,z+.5)-terrain(x+.00001,z+.5),terrain(x+.5,z+.99999)-terrain(x+.5,z+.00001), Number(ramp.ramp.kind==='stair'));
  cells.push(cell);
  if (t.prop) props.push([x,z,t.prop,t.variant]);
}
const regions=REGIONS.map(({id,name,material,ring,landmark,patch,gate,keeper,seam,ponds,ladders,perches})=>
  ({id,name,material,ring,landmark,patch,gate,keeper,seam,ponds,ladders,perches}));
const piles=Object.fromEntries(allPiles().map(p=>[p.id,p]));
const keepers=Object.fromEntries(KEEPERS.map(({id,x,z,name,region})=>[id,{x,z,name,region}]));
writeFileSync('sim/atlas.json', JSON.stringify({seed,lo,hi,cells,props,areas,features,piles,keepers,regions,
  clock:{face:CLOCK_FACE,broken:[0,1,2,3].map(brokenGlass),fallen:fallenGlass(),duration:CLOCK_WAKE_SECONDS,
    stopped:STOPPED_CLOCK.hour*60+STOPPED_CLOCK.minute},lock:{duration:LOCK_OPEN_SECONDS,degrees:LOCK_OPEN_DEG},
  jetty:LANDING.jetty,towers:SPIRE_TOWERS,works:WORKS}));
console.log(`Island · ${cells.length} cells, ${props.length} prop cells, ${regions.length} Keeper districts`);

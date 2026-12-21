// The same cell generator and coordinate space used by Walker, save packing and the browser renderer.
// Bake the immutable part at build time. Changes during play come from the live Sim.
import { VENT, ventPanes } from '../../src/rendering/GreenhouseVents';
import { verge } from '../sim/avenues';
import { treeSpot, treeWorldOf } from '../../src/rendering/TreePlacement';
import { orchardBox } from '../../src/rendering/OldMarket';
import { PAGES } from '../../src/data/journal';
import { MAINLAND } from '../../src/data/mainland';
import { MAKER_WORKSHOP } from '../../src/data/makerWorkshop';
import { courses } from '../sim/watershed';
import { RIVER, MILL, EAST } from '../../src/core/IslandRiver';
import { JAM } from '../../src/gameplay/IslandFlow';
import { roofRise, launches } from '../sim/journeys';
import { MOVE_LAND, MOVE_TRIPS } from '../../src/data/moveSpots';
import { Sim } from '../../src/gameplay/Sim';
import { newGarden } from '../../src/app/NewGarden';
import { heightAt, levelY, rampAt } from '../../src/core/Height';
import { canal, onSpillway } from '../../src/core/IslandRiver';
import { onJetty, allPiles, ISLAND_GEN, seaCell, pondCell, regionPond } from '../../src/core/OldCityLayout';
import { parkFenceGap } from '../../src/core/ParkFence';
import { skerry } from '../../src/core/IslandShore';
import { PARK_SET, REGIONS, OLD_CITY, KEEPERS, LANDING } from '../../src/data/oldcity';
import { CLOCK_FACE, brokenGlass, fallenGlass, CLOCK_WAKE_SECONDS, STOPPED_CLOCK, LOCK_OPEN_DEG, LOCK_OPEN_SECONDS } from '../../src/rendering/LandmarkPose';
import { WORKS } from '../../src/data/works';
import { SPIRE_TOWERS } from '../../src/data/spireTowers';
import { writeFileSync } from 'node:fs';

const seed = 4176460351;
const sim = new Sim(newGarden(seed));
const g = sim.grid;
const arboretum = treeWorldOf(sim);
const areas: string[] = [];
const features = ['paving', 'lawn', 'road', 'sand', 'clay', 'litter', 'obstacle', 'building', 'jetty', 'fresh', 'river', 'canal', 'sea'];
const cells: number[][] = [];
const avenues:[number,number,string,number][]=[];
const orchards: number[][] = [];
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
  const h = terrain(x+.5,z+.5)+1200*roofRise(x,z);
  const ramp = rampAt(x,z,ISLAND_GEN);
  const id = features.indexOf(kind ?? "unknown");
  if (id<0) throw new Error('Unmapped tile '+kind);
  const cell = [island ? -3270 : h, id, areas.indexOf(area), Number(t.blocked) | (island?2:0)];
  if (ramp) cell.push(terrain(x+.99999,z+.5)-terrain(x+.00001,z+.5),terrain(x+.5,z+.99999)-terrain(x+.5,z+.00001), Number(ramp.ramp.kind==='stair'));
  cells.push(cell);
  if (area==='oldMarket'&&orchardBox(t)) orchards.push([x,z,t.variant]);
  const detail=verge(t,area,area==='elderGrove'&&!!sim.trees.hasTree(t));
  // On the astronomical dials a street tree keeps its planting hole.
  // The enamel still runs beneath the edging, through the adjacent road.
  const inlay=detail==='Clock face'||detail==='Star chart'||detail==='Moon flowers';
  if((!detail||inlay)&&!water&&!t.blocked&&!t.prop&&!ramp&&kind==='paving'
    &&!(area==='oldMarket'&&orchardBox(t))
    &&treeSpot(t,'park',arboretum)?.planter)avenues.push([x,z,'Tree pit',t.variant]);
  else if(detail)avenues.push([x,z,detail,t.variant]);
  if (t.prop) props.push([x,z,t.prop,t.variant]);
}
// Store the two sides of each bank separately. Opening one garden can
// uncover a previously hidden edge on the far side of that garden.
const borders:Record<string,{inside:string;outside:string;run:number[][]}>={};
for(let z=lo+1;z<hi-1;z++)for(let x=lo+1;x<hi-1;x++){
  const tile=cells[(z-lo)*(hi-lo)+x-lo];
  const inside=areas[tile[2]];
  if(inside==='sea'||inside==='park'||tile[1]>=8)continue;
  for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const next=cells[(z+dz-lo)*(hi-lo)+x+dx-lo];
    const outside=areas[next[2]];
    if(outside===inside||outside==='sea'||outside==='park'||next[1]>=8)continue;
    // The cliff is its own barrier. Whips at its foot would pass through
    // rock, and through the returning water at the two spillways.
    if(Math.abs(next[0]-tile[0])>623)continue;
    const gate=REGIONS.find(r=>r.id===inside)?.gate;
    // A trailing whip reaches past the next cell. Leave room for the
    // glider to unfold at the far end of Observatory Hill's narrow cut.
    const halfZ=gate?.kind==='cliff'?2.83:1.66;
    if(gate?.cells.some(([gx,gz])=>Math.abs(x+dx*.5-gx)<1.66 && Math.abs(z+dz*.5-gz)<halfZ))continue;
    const key=inside+'-'+outside;
    (borders[key]??={inside,outside,run:[]}).run.push([x,z,dx,dz]);
  }
}
const railing=Array.from({length:16},(_,i)=>i).filter(x=>!parkFenceGap(x,16)||!rampAt(x,15,ISLAND_GEN));
const regions=REGIONS.map(({id,name,material,ring,landmark,patch,gate,keeper,seam,ponds,ladders,perches})=>
  ({id,name,material,ring,landmark,patch,gate,keeper,seam,ponds,ladders,perches}));
const piles=Object.fromEntries(allPiles().map(p=>[p.id,{...p,units:sim.salvage.size(p)}]));
const keepers=Object.fromEntries(KEEPERS.map(({id,x,z,name,region})=>[id,{x,z,name,region}]));
writeFileSync('sim/atlas.json', JSON.stringify({seed,lo,hi,cells,props,orchards,avenues,door:PARK_SET.shed.door,letters:PAGES,areas,features,piles,keepers,regions,borders:Object.values(borders),railing,
  vents:{...VENT,panels:ventPanes()},
  clock:{face:CLOCK_FACE,broken:[0,1,2,3].map(brokenGlass),fallen:fallenGlass(),duration:CLOCK_WAKE_SECONDS,
    stopped:STOPPED_CLOCK.hour*60+STOPPED_CLOCK.minute},lock:{duration:LOCK_OPEN_SECONDS,degrees:LOCK_OPEN_DEG},
  crossing:{road:MAINLAND.causeway,broken:MAINLAND.broken,ramps:MAINLAND.rampLength,house:MAKER_WORKSHOP},
  water:{courses,river:RIVER,mill:MILL,east:EAST,jam:JAM},
  journeys:{launches,places:MOVE_LAND,trips:MOVE_TRIPS},jetty:LANDING.jetty,towers:SPIRE_TOWERS,works:WORKS}));
console.log(`Island · ${cells.length} cells, ${props.length} prop cells, ${regions.length} Keeper districts`);

import { assert, garden, face, put, Client } from './support';
import { CROP_IDS, PLANTER } from '../../src/data/crops';
import { PARK } from '../../src/core/Areas';
import { COMPOST } from '../../src/data/compost';

export function vegetables(){
  const g=garden(),c=new Client();
  const s=g.sim;
  s.areas.clear(PARK,true);
  g.sv.pack={fertiliser:2,timber:4,clay:3,seeds:12,biomass:6};
  const p=put(g,'planter',5,11);
  const bin=put(g,'compostBin',5,13);
  face(g,p,{x:5,z:12});
  c.load(g,'seed');
  c.use();
  c.choose('Feed the soil');
  c.choose(/^A trellis/);
  c.choose(/^A flooded bed/);
  c.choose('Choose seeds');
  c.choose('Radish');
  const planted=c.read();
  const b=planted.sim.farm.bedById(p.id)!;
  const bed=planted.sim.farm.bed(b);
  assert(bed.fed&&bed.trellis&&bed.flooded);
  assert.equal(bed.crop,'radish');
  assert.equal(planted.sv.pack.seeds,12-PLANTER.seedCost);
  assert.equal(planted.sv.pack.timber,2);
  assert.equal(planted.sv.pack.clay,1);
  assert.equal(planted.sv.pack.fertiliser,1);
  assert.equal(c.data.island.farm.beds[0].parents[0].id,'radish');
  assert(planted.sim.farm.ripenNow(b));
  c.load(planted,'ripe');
  const res=c.use();
  assert(res.events.some((e:any)=>e.kind==='planter.harvested'));
  assert(!res.island.farm.beds[0].parents.length);
  const out=c.read();
  assert.equal(out.sv.pack.food,2);
  assert.equal(out.sv.pack.seeds,14-PLANTER.seedCost);
  assert(!out.sim.farm.bed(out.sim.farm.bedById(b.id)!).fed);
  face(g,bin,{x:5,z:12});
  c.load(g,'compost');
  c.use();
  c.choose('Add Greens');
  const after=c.read();
  const contents=after.sim.compost.bin(after.sim.machine(bin.id)!);
  assert.equal(contents.feed,Math.min(COMPOST.feedCapacity,6));
  console.log('Beds • feed, flood, trellis, plant, save, harvest, compost and spend once passed');
}

export function allotment(){
  const g=garden(),c=new Client();
  const s=g.sim;
  s.areas.clear(PARK,true);
  g.sv.crops=CROP_IDS.filter(id=>id!=='radish');
  g.sv.pack={seeds:17,clay:5,timber:5};
  const crops=[...CROP_IDS].sort((a,b)=>priority(b)-priority(a));
  function priority(k:string){return ['sunflower','beans','sweetcorn','tomato','moonflower'].includes(k)?1:0;}
  for(let i=0;i<crops.length;i++){
    const id=crops[i];
    const p=put(g,'planter',4+(i%5),10+2*Math.floor(i/5));
    if(id==='beans'||id==='moonflower')assert(s.farm.addExtra(p,'trellis'));
    if(id==='rice')assert(s.farm.addExtra(p,'flooded'));
    assert(s.farm.plant(p,id),s.farm.plantProblem(p,id));
    assert(s.farm.ripenNow(p));
  }
  for(let i=0;i<3;i++)put(g,'orchard',9,10+2*i);
  put(g,'beehive',8,14);
  face(g,{x:6,z:12},{x:6,z:13});
  c.load(g,'allotment');
  const rows=c.data.island.farm.beds;
  assert.equal(rows.length,14);
  assert(rows.every((b:any)=>b.parents.length===1&&b.ripe));
  assert.equal(c.data.island.farm.habitats.length,4);
  console.log('Allotment • all fourteen varieties with individual clocks survive reload');
}

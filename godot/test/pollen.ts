import { assert, garden, put, Client, face } from './support';

export function pollen(){
  const g=garden(),c=new Client();
  g.s.time=430;
  for(const [x,z] of [[6,14],[6,12],[6,10],[8,10],[8,12],[8,14],[10,11],[10,13],[11,14],[12,12],[13,13],[10,9],[10,7],[6,8]]){
    const t=g.tile({x,z})!;
    t.ground='restored';
    g.sim.grid.touch(t);
    put(g,'pollinator',x,z);
  }
  for(const [x,z] of [[7,13],[9,12],[5,12],[11,11],[12,13]]){
    const t=g.tile({x,z})!;
    t.ground='restored';
    g.sim.grid.touch(t);
    put(g,'solar',x,z);
  }
  face(g,{x:7,z:14},{x:7,z:15});
  c.load(g,'chain');
  const all:any[]=[];
  c.step(4);
  c.act('pulse',{x:7,z:14});
  for(let i=0;i<50;i++)all.push(...(c.step(1,.1).events??[]));
  const steps=all.filter(e=>e.kind==='chain.event').map(e=>e.body.event);
  const ends=all.filter(e=>e.kind==='chain.ended').map(e=>e.body);
  assert.equal(ends.length,1);
  assert.equal(ends[0].combo,29);
  assert.equal(ends[0].starter,'player');
  const gardenBeds=new Set(g.s.machines.filter(m=>m.type==='pollinator').map(m=>m.id));
  const panels=new Set(g.s.machines.filter(m=>m.type==='solar').map(m=>m.id));
  for(const event of steps) {
    if(event.type==='POLLINATE'){
      assert(gardenBeds.has(event.source));
      assert(g.sim.grid.byTileId(event.target));
    }
    if(event.type==='PRODUCE_ENERGY')assert(panels.has(event.target));
    if(event.type==='CORRIDOR')assert(gardenBeds.has(event.source)&&gardenBeds.has(event.target));
  }
  console.log('Linked gardens • one tap,',steps.length,'events and',ends[0].combo,'linked effects passed');
  for(const type of ['POLLINATE','PRODUCE_ENERGY','CORRIDOR'])assert(steps.some(e=>e.type===type),type);
}

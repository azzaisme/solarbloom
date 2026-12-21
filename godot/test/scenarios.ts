import { assert, garden, face, put, Client } from './support';
import { PARK } from '../../src/core/Areas';

function workroom(){
  const g=garden(),c=new Client();
  const bench=g.sim.bench.at!;
  g.sim.journal.readNote('workbench');
  g.sv.pack={copper:6,timber:12,clay:14,sand:8};
  g.sv.keepers.sluice={step:'request1'};
  face(g,bench,g.sim.bench.front());
  c.load(g,'workroom');
  c.use();
  assert.equal(c.page.id,'table');
  c.choose('Make supplies');
  c.choose(/^Pipe /);
  const version=c.page.version;
  c.choose(/^Make 4 /);
  c.act('pick',{row:0,version});
  c.choose('At the vice');
  assert.equal(c.page.rows.length,1);
  c.choose(/^Stop making/);
  const cancel=c.read();
  assert.equal(cancel.sv.pack.copper,6);
  assert.equal(cancel.sv.pack.clay,14);
  c.act('back');
  c.choose(/^Make 4 /);
  for(let i=0;i<13;i++) c.act('work',{seconds:.25});
  const crafted=c.read();
  assert.equal(crafted.sv.pack.pipe,4);
  assert.equal(crafted.sv.pack.copper,5);
  assert.equal(crafted.sim.time,cancel.sim.time);
  assert.equal(c.page.working,false);
  c.act('back');c.act('back');
  c.choose('Research');
  assert(c.page.rows.length>2);
  const focus=c.page.rows.findIndex((r:any)=>r.info==='Study this find');
  assert(focus>=0);
  const before=c.page.rows[focus].name;
  c.choose(focus);
  assert.equal(c.row(before),-1);
  console.log('Workbench • batch prices, stale button, refund, work while paused, completion and study passed');
}

function distillation(){
  const g=garden(),c=new Client();
  const s=g.sim;
  g.s.time=435;
  assert.equal(s.water.placeProblem('desalination','g',10,42),undefined);
  const plant=put(g,'desalination',10,42,2);
  const tank=s.water.plantTank(plant.id)!;
  s.water.fill(tank.id,tank.capacity*.55);
  face(g,plant,{x:9,z:42});
  c.load(g,'still-unplugged');
  c.step(10);
  const state=()=>c.data.networks.vessels.find((v:any)=>v.id===plant.id);
  assert(!state().moving);
  for(let x=9;x<=13;x++)put(g,'solar',x,41);
  c.load(g,'still-running');
  c.step(18);
  assert(state().moving && state().level>.55,JSON.stringify(state()));
  s.water.fill(tank.id,tank.capacity);
  c.load(g,'still-filled');
  c.step(10);
  assert(!state().moving && state().level===1);
  console.log('Desalination • disconnected, running, stopped at capacity');
}

function hydraulics(){
  const g=garden(),c=new Client();
  const s=g.sim;
  s.areas.clear(PARK,true);
  g.sv.keepers.sluice={step:'request1'};
  g.sv.pack={pipe:32};
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){
    const t=g.tile({x,z})!;
    if(t.feature==='water'&&!t.blocked){t.ground='restored';s.grid.touch(t);}
  }
  // Two pumps from the same pond, with a dry spur on the far side.
  put(g,'pump',4,11);put(g,'solar',4,10);
  put(g,'pump',4,13);put(g,'solar',4,14);
  for(const z of [11,13])for(let x=5;x<=9;x++)assert(s.water.pipes.lay('g',x,z),s.water.pipes.layProblem('g',x,z));
  assert(s.water.pipes.lay('g',9,12));
  assert(s.water.pipes.lay('g',8,12));
  assert(s.water.pipes.lay('g',12,4));
  for(let j=0;j<3;j++){s.power.tick(1);s.water.tick(1);}
  face(g,{x:4,z:11},{x:5,z:11});
  c.load(g,'dawn');
  c.step(12);
  assert(c.data.networks.pipes.every((p:any)=>!p.flow.length),'Early sun cannot drive either pump');
  g.s.time=300;
  c.load(g,'pumps');
  c.step(12);
  const pipes=c.data.networks.pipes;
  const at=(x:number,z:number)=>pipes.find((p:any)=>p.x===x&&p.z===z);
  assert.deepEqual(at(5,11).flow,[[1,0]],JSON.stringify(pipes.map((p:any)=>[p.x,p.z,p.flow])));
  assert.deepEqual(at(9,11).flow,[[0,1]]);
  assert.deepEqual(at(9,13).flow,[[0,-1]]);
  assert.deepEqual(at(9,12).flow,[]);
  assert(!at(12,4).wet);
  assert.deepEqual(at(12,4).flow,[]);
  const id=put(g,'reservoir',10,12,2).id;
  const tank=s.water.tank(id)!;
  c.load(g,'reading-tanks');
  c.step(12);
  const display=c.data.networks.lines.find((q:any)=>q.tanks);
  assert(display&&display.capacity===tank.capacity&&display.amount>0,JSON.stringify(display));
  assert.equal(s.water.amountOf(tank.id),0);
  s.water.fill(tank.id,.73*tank.capacity);
  c.load(g,'pond-in-a-pot');
  const charge=s.charge;
  g.s.charge={value:.01};
  const last=c.load(g).info;
  assert.equal(last.budget,1);
  g.s.charge.value=charge.cost('pulse')*6;
  assert.equal(c.load(g).info.budget,6);
  g.s.charge.value=0;
  assert.equal(c.load(g).info.budget,0);
  console.log('Water • opposing inlets, stagnation, stored amounts and last pulse passed');
}

import { assembly, courier, companion, capacitors, generators } from './engines';
import { vegetables, allotment } from './farm';
import { homestead, rooms } from './homestead';
import { almanac } from './almanac';
import { photography } from './photography';
import { story,repertoire } from './story';
import { friends, market } from './keepers';
import { wildlife } from './wildlife';
import { cats } from './whiskers';
import { repairs } from './repairs';
import { habitat } from './habitat';
import { discovery } from './discovery';
import {gates,routes} from './routes';
import {river} from './watershed';
import {ending} from './last_page';
import {spire} from './spire';
import { campaign } from './campaign';
import { care } from './care';
import { pollen } from './pollen';
import { presents } from './presents';
const tests={presents,pollen,care,campaign,upkeep:()=>campaign(true),ending,spire,river,gates,routes,repairs,habitat,discovery,cats,wildlife,friends,market,story,repertoire,photography,almanac,homestead,rooms,vegetables,allotment,workroom,hydraulics,distillation,generators,capacitors,assembly,courier,companion};
const requested=process.argv.slice(3);
for(const [name,run] of Object.entries(tests))if(!requested.length||requested.includes(name))run();

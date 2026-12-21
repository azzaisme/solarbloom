import { garden, put, assert, face, Client, record } from './support';
import { DAY_SECONDS } from '../../src/data/time';
import { DIGESTER } from '../../src/data/compost';
import { HAND_JOBS } from '../../src/data/automation';

function shop() {
  const g=garden();
  g.s.time=442;
  const a=put(g,'crate',6,11),b=put(g,'crate',9,11);
  put(g,'assembler',7,11,2);
  put(g,'solar',7,10);
  put(g,'solar',8,10);
  const hub=put(g,'droneHub',7,13,2);
  put(g,'solar',6,13);
  g.sim.drones.spawn(hub);
  g.sv.pack={copper:18,clay:20,biomass:15,timber:9};
  g.sim.automation.put(a.id,'biomass',90);
  g.sim.automation.did('craft',HAND_JOBS.craft.times);
  g.sim.automation.did('carry',HAND_JOBS.carry.times);
  for(let i=0;i<3;i++)g.sim.power.tick(.2);
  face(g,a,{x:6,z:12});
  return {g,a,b,hub};
}

export function capacitors(){
  const g=garden(),c=new Client();
  g.s.time=442;
  const a=put(g,'battery',6,11);
  const b=put(g,'gridBattery',9,11,2);
  const pad=put(g,'charger',7,11);
  put(g,'solar',7,10);
  g.s.charge={value:g.sim.charge.max*.28};
  a.charge=g.sim.power.stored(a).capacity*.47;
  b.charge=g.sim.power.stored(b).capacity*.81;
  face(g,pad,{x:7,z:12});
  const snapshot=c.load(g,'capacitors').island.power;
  for(const [id,level] of [[a.id,.47],[b.id,.81],[pad.id,.28]] as const){
    const node=snapshot.find((n:any)=>n.id===id);
    assert(node && Math.abs(node.battery-level)<.001,JSON.stringify(node)+' '+level);
  }
  c.step(8);
  assert(c.read().sim.charge.share>.28);
  console.log('Three live gauges • small and large cell levels, nearby charger');
}

export function assembly(){
  const {g,a,b}=shop();
  const c=new Client();
  c.load(g,'supply');
  c.use();
  c.choose('Copper');
  c.choose('Put in 10');
  c.act('back');
  c.choose('Clay');
  c.choose('Put in 20');
  const bench=c.read();
  assert.equal(bench.sim.automation.count(a.id,'copper'),10);
  face(bench,{x:7,z:12},{x:6,z:12});
  c.load(bench,'assembly');
  c.use();
  c.choose('Take parts from');c.choose('Crate 1');
  c.choose('Send finished pieces to');c.choose('Crate 2');
  c.choose('Choose a recipe');c.choose(/^Pipe /);
  c.act('close');
  c.step(4);
  record('pressing',c.act('save').text);
  c.step(16);
  const result=c.read();
  assert.equal(result.sim.automation.count(b.id,'pipe'),4);
  assert.equal(result.sim.automation.count(a.id,'pipe'),0);
  assert.equal(result.sv.pack.copper,8);
  assert.equal(result.sv.pack.pipe??0,0);
  c.use();c.choose('Choose a recipe');c.choose('Stop assembly');
  const paused=c.read();
  assert.equal(paused.sim.automation.count(a.id,'copper'),9);
  assert.equal(paused.sim.automation.count(a.id,'clay'),18);
  console.log('Assembler • explicit input, output, completed batch and return of work in progress passed');
}

export function courier(){
  const {g,a,b,hub}=shop();
  const c=new Client();
  c.load(g);
  c.use();
  c.choose('Copper');c.choose('Put in 10');c.act('back');
  c.choose('Courier routes');c.choose('Crate 2');c.choose('Copper');
  const boss=c.read();
  assert.equal(boss.sim.automation.routes()[0]?.item,'copper');
  face(boss,{x:hub.x+1,z:hub.z},{x:9,z:13});
  c.load(boss,'jobs');
  c.use();c.choose(/^Choose a job/);c.choose('Courier');
  c.act('close');
  record('courier',c.act('save').text);
  c.use();
  const watch=c.choose('Watch the flights');
  assert.equal(watch.native.data.type,'flights');
  assert.equal(watch.native.data.hub,hub.id);
  const prices=c.data.info.pack.biomass;
  let flying=false;
  for(let i=0;i<48;i++){
    c.step(1,.2);
    const peek=c.data.air?.ships??[];
    const drone=peek.find((d:any)=>d.home===hub.id);
    assert(drone);
    if(drone.leg==='pickup')assert.deepEqual([drone.tx,drone.tz,drone.destination,drone.span],[a.x+.5,a.z+.5,'g',1]);
    if(!drone.cargo)continue;
    assert.deepEqual([drone.tx,drone.tz,drone.place,drone.leg],[b.x+.5,b.z+.5,'crate','delivery']);
    c.use();c.choose(/^Choose a job/);c.choose('Restorer');c.act('close');
    flying=true;break;
  }
  c.step(32);
  const result=c.read();
  assert.equal(result.sim.automation.count(b.id,'copper'),10,JSON.stringify(result.s.drones));
  assert.equal(result.sim.automation.count(a.id,'copper'),0);
  assert(flying,'Courier in transit');
  c.use();c.choose(/^Choose a job/);c.choose('Courier');c.act('close');
  assert.equal(c.data.info.pack.biomass,prices);
  console.log('Couriers • route, cargo in flight, finish after refit, no double charge passed');
}

export function companion() {
  const g=garden(),c=new Client();
  const lamp=g.sim.machine(g.sim.drones.oldHomeId()!)!;
  face(g,lamp,{x:6,z:5});
  c.load(g,'buddy');
  c.step(2);
  assert(c.data.air.ships.some((d:any)=>d.state==='asleep'));
  assert.match(c.data.action.id,/^wake:/);
  c.use();
  c.step(6);
  assert(!c.read().sim.drones.oldAsleep);
  assert(c.data.air.ships.some((d:any)=>d.old&&d.state!=='asleep'));
  console.log('Old drone • sleeping on the lamp, wake and persistent companionship passed');
}

export function generators(){
  const g=garden(),c=new Client();
  g.s.time=442;
  const b=put(g,'bioDigester',6,11);
  g.sv.pack={biomass:17};
  face(g,b,{x:6,z:12});
  const pick=(power:any[],id=b.id)=>power.find(n=>n.id===id);
  const empty=pick(c.load(g,'empty-hopper').island.power);
  assert.equal(empty.greens,0);
  assert.equal(empty.wireLive,false);
  c.use();
  const fed=pick(c.choose('Feed Greens').island.power);
  assert.equal(fed.greens,17/DIGESTER.capacity);
  assert.equal(fed.working,0);
  c.act('close');
  const idle=c.read();
  c.load(idle,'hopper-idle');
  c.step(4);
  const still=pick(c.data.networks.power);
  assert.equal(still.working,0);
  assert.equal(still.greens,fed.greens);
  const pad=put(idle,'charger',7,11);
  idle.s.charge={value:idle.sim.charge.max*.08};
  face(idle,pad,{x:7,z:12});
  c.load(idle,'feeding');
  c.step(12);
  const load=pick(c.data.networks.power);
  assert(load.working>0&&load.wireLive&&load.greens<fed.greens,JSON.stringify(load));
  const backup=put(idle,'solar',7,10);
  put(idle,'solar',6,10);
  c.load(idle,'green-backup');
  c.step(12);
  const spare=pick(c.data.networks.power);
  assert(pick(c.data.networks.power,backup.id).output>0);
  assert.equal(spare.working,0);
  assert.equal(spare.greens,fed.greens);
  console.log('Digester • fuel, charging, actual draw and daylight reserve');
  const gardenWind=garden();
  const mast=put(gardenWind,'windTurbine',6,11);
  const first=put(gardenWind,'relay',6,12);
  const other=put(gardenWind,'relay',11,12);
  other.golden=true;
  face(gardenWind,{x:7,z:12},{x:7,z:13});
  const here=new Set<string>();
  for(let day=1;day<200;day++){
    const weather=gardenWind.sim.weather.kindOn(day);
    if(here.has(weather)||(weather!=='wind'&&weather!=='sunny'))continue;
    here.add(weather);
    gardenWind.s.time=DAY_SECONDS*(day-1+.406);
    gardenWind.s.clock={offset:0};
    c.load(gardenWind,'mill-'+weather);
    c.step(6);
    const readings=c.data.networks.power;
    assert.equal(pick(readings,mast.id).output>0,weather==='wind');
    assert.equal(pick(readings,first.id).wireLive,weather==='wind');
    if(weather!=='sunny')continue;
    const logs:any[]=[];
    logs.push(...c.act('pulse',{x:7,z:12}).events);
    for(let i=0;i<27;i++)logs.push(...c.step(1,.12).events);
    assert(logs.some(e=>e.kind==='relay.city'&&e.body.from===first.id&&e.body.to===other.id));
  }
  assert.equal(here.size,2);
  const pair=garden();
  put(pair,'windTurbine',6,11);
  put(pair,'windTurbine',7,11);
  face(pair,{x:7,z:11},{x:7,z:12});
  c.load(pair,'adjacent-mills');
  console.log('Power on the hill • windy, calm and a bloom crossing without power');
}

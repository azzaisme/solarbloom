import { assert,garden,Client,put } from './support';
import { DAY_SECONDS } from '../../src/data/time';
import { PARK } from '../../src/core/Areas';
import { habitats,populations } from '../sim/habitat';

export function habitat(){
  const g=garden(), c=new Client(),s=g.sim;
  assert(!habitats(g).places.some(x=>x.type==='cats'||x.type==='rabbits'));
  s.areas.clear(PARK,true);
  g.sv.tier=1;
  g.s.stats.pulses=111;
  for(const t of s.areas.tiles(PARK)){
    if(t.blocked&&t.feature!=='water')continue;
    t.ground='restored';
    t.bloom=3;
    s.grid.touch(t);
  }
  Object.assign(g.pose,{x:6.5,z:10.5,facing:Math.PI});
  g.s.clock={offset:0};
  g.refreshRegion();
  s.ecosystem.refresh(true);
  g.s.time=DAY_SECONDS*.333;
  const start=habitats(g);
  assert(start.places.some(x=>x.key==='perch:fountain'));
  const rabbits=start.places.filter(x=>x.type==='rabbits');
  assert(rabbits.some(x=>x.stops.length));
  for(const a of rabbits){
    for(const b of a.stops){
      for(let k=0;k<=10;k++){
        const x=a.home.x+(b.x-a.home.x)*k/10,z=a.home.z+(b.z-a.home.z)*k/10;
        assert(g.walker.fits('g',x,z));
        assert.notEqual(s.grid.get('g',Math.floor(x),Math.floor(z))!.feature,'water');
      }
    }
  }
  assert.deepEqual(habitats(g),start);
  assert.equal(populations(g).length,5);
  assert(!start.places.some(x=>x.type==='fireflies'));
  assert(c.load(g,'clover').habitats.places.length);
  const nest=c.read();
  const bat=put(nest,'batBox',4,12);
  const bird=put(nest,'birdBox',5,10);
  nest.sim.farmExtras.tick(.29*DAY_SECONDS);
  assert(nest.sim.farmExtras.occupied(bat)&&nest.sim.farmExtras.occupied(bird));
  assert(!nest.sim.farmExtras.creatureOut(bat));
  c.load(nest,'eaves');
  nest.s.time=DAY_SECONDS*.846;
  assert(nest.sim.farmExtras.creatureOut(bat));
  c.load(nest,'at-dusk');
  g.s.time=DAY_SECONDS*.845;
  const night=c.load(g,'warm-evening').habitats;
  assert(night.night && night.places.some((x:{type:string})=>x.type==='fireflies'));
  assert(!night.places.some((x:{type:string})=>x.type==='butterflies'));
  g.s.time=DAY_SECONDS*23.36;
  const snow=c.load(g,'frosty-morning');
  assert(snow.info.snow>.15);
  assert(!snow.habitats.places.some((x:{type:string})=>x.type==='butterflies'));
  const t=s.areas.tiles('elderGrove');
  for(const cell of t){
    if(cell.blocked||cell.occupantId)continue;
    cell.ground='restored';
    cell.bloom=3;
    s.grid.touch(cell);
  }
  Object.assign(g.pose,{x:-20.5,z:-4.5});
  const area=g.s.areas.elderGrove;
  area.sealed=true;area.fog='cleared';
  assert(!habitats(g).places.some(x=>x.type==='squirrels'));
  area.sealed=false;
  assert(habitats(g).places.some(x=>x.type==='squirrels'));
  console.log('Habitats • park milestones, snow, fireflies, paths, daytime species and sealed areas passed');
}

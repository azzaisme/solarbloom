import { assert, garden, face, put, Client } from './support';
import { currentAction } from '../sim/interact';
import { supplyHint } from '../sim/supply';
import { district } from '../sim/regions';
import { PARK } from '../../src/core/Areas';
import { DAY_SECONDS } from '../../src/data/time';
import { unlock,abroad } from './repairs';

function power(){
  const g=garden(),s=g.sim;
  const m=put(g,'pump',6,11),p=s.power;
  // Both intakes requesting their full draw, irrespective of pipe flow.
  p.register('pump',{consumer:{shed:'pump',draw:3}});
  const sky={...p.sky(),sun:1,solar:1};
  p.skyOverride=()=>sky;
  p.invalidate();p.tick(1);
  const hint=()=>supplyHint(g,p.networkOf(m));
  assert.match(hint(),/Connect/);
  put(g,'solar',6,12);
  p.invalidate();p.tick(1);
  sky.sun=sky.solar=0;
  p.tick(1);
  assert.match(hint(),/sun has set/);
  sky.sun=1;sky.solar=.47;sky.cloudy=true;p.tick(1);
  assert.match(hint(),/Clouds/);
  put(g,'pump',7,12);
  sky.solar=1;sky.cloudy=false;
  p.invalidate();p.tick(1);
  assert.match(hint(),/more at the moment/);
}

export function care(){
  const g=garden(),s=g.sim,c=new Client();
  s.areas.clear(PARK,true);
  g.sv.tier=1;
  g.s.time=DAY_SECONDS*.303;
  const soil=s.areas.tiles(PARK).filter(t=>!t.blocked&&!t.occupantId&&t.feature!=='water'&&!t.ramp&&!s.trees.hasTree(t));
  for(const t of soil){t.ground='restored';t.bloom=1;s.grid.touch(t);}
  const here=soil.filter(t=>t.x>=3&&t.x<14&&t.z>=2&&t.z<14&&!s.water.isWatered(t)).find(t=>{
    if(!g.walker.fits('g',t.x+.5,t.z+1.5))return false;
    face(g,t,{x:t.x,z:t.z+1});
    t.bloom=4;
    if(currentAction(g)?.id==='gather:'+t.id)return true;
    t.bloom=1;return false;
  });
  assert(here);
  const start=c.load(g,'seed-clock');
  assert.equal(start.action.name,'Greens and seeds');
  const a=c.use();
  assert.equal(a.info.pack.seeds,2);
  assert(a.info.pack.biomass>0);
  assert(a.events.some((e:any)=>e.kind==='heads.saved'));
  assert(a.tiles.some((t:any)=>t.key===here.id&&t.regrow>s.time));
  const done=c.read();
  const later=c.load(done);
  assert.notEqual(later.action?.id,start.action.id);
  assert.equal(later.info.pack.seeds,2);
  assert(!s.decay.cozyMode);
  s.decay.tick();
  assert.equal(here.drySince,s.time);
  const dry=here.drySince!;
  assert(!s.decay.thirsty(here));
  g.changes.clear();
  g.s.time+=DAY_SECONDS*.26;s.decay.tick();
  assert(s.decay.thirsty(here)&&!s.decay.wilting(here)&&g.changes.has(here.id));
  g.changes.clear();
  here.drySince=g.s.time-DAY_SECONDS*.75+4;
  g.s.time+=10;s.decay.tick();
  assert(s.decay.wilting(here)&&g.changes.has(here.id));
  district(g,'park');
  assert(g.book?.rows.some(r=>r.name==='Wilting flowers'));
  g.close();
  assert(s.decay.tend(here));
  assert(!s.decay.thirsty(here));
  here.drySince=dry-DAY_SECONDS;
  g.s.time+=10;s.decay.tick();
  assert.equal(here.ground,'polluted');
  s.decay.setCozyMode(true);
  here.ground='restored';here.drySince=0;s.grid.touch(here);
  g.s.time+=3*DAY_SECONDS;s.decay.tick();
  assert(!s.decay.wilting(here)&&here.ground==='restored');
  const h=abroad();
  unlock(h,'glasshouse');
  const patch=[...h.sim.keepers.patchTiles('fern')][0];
  assert(!h.sim.decay.caretaker!(patch));
  h.sv.keepers.fern.step='settled';
  assert(h.sim.decay.caretaker!(patch));
  power();
  console.log('Care • seed heads, regrowth, thirst, wilting, dry ground, Cozy Mode, Fern and power advice passed');
}

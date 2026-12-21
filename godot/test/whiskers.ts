import { assert, garden, face, Client,put } from './support';
import { CAT_REWARD_NAMES } from '../../src/gameplay/LuckyCatSystem';
import { PARK } from '../../src/core/Areas';
import { TUNING } from '../../src/data/tuning';
import { CAT_ANCHORS } from '../../src/data/templates';
import { CAT_DECOR } from '../../src/data/cozy';

function quiet(){
  const g=garden();
  g.sv.tier=1;
  g.s.stats.pulses=50;
  g.sim.areas.clear(PARK,true);
  g.s.time=110;
  for(const t of g.sim.areas.tiles(PARK)){
    if(t.feature!=='water'&&!t.blocked){t.ground='restored';t.bloom=3;g.sim.grid.touch(t);}
  }
  return g;
}

export function cats() {
  const g=quiet(),c=new Client(),sys=g.sim.cat;
  const target=CAT_ANCHORS[0];
  assert(sys.candidates().some(a=>a.id===target.id),sys.candidates().map(a=>a.id).join(','));
  assert(sys.spawn(target.id));
  assert(!sys.spawn());
  assert.equal(sys.spots()[0].variant,'standard');
  const id=sys.spots()[0].id;
  assert(!sys.known);
  face(g,{x:3,z:7});
  const r=c.load(g,'kitten');
  const view=[3.5,.21,9,0,0,-1,1,0,0,1,0,.51,.91];
  g.eyes.tick({view,seen:[]});
  assert.equal(g.eyes.classify(target),'visible');
  g.eyes.tick({view:[3.5,.21,5,...view.slice(3)],seen:[]});
  assert.equal(g.eyes.classify(target),'offscreen');
  assert(!r.cats.known);
  assert.notEqual(r.action?.kind,'cat');
  c.act('field');
  assert(!JSON.stringify(c.page).includes('Lucky cat'));
  c.act('back');
  c.act('step',{seconds:.12,sight:{view,seen:['other']}});
  assert.notEqual(c.data.action?.kind,'cat');
  c.act('step',{seconds:.12,sight:{view,seen:[id]}});
  assert.equal(c.data.action?.kind,'cat');
  c.act('step',{seconds:.12,sight:{view,seen:[]}});
  assert.notEqual(c.data.action?.kind,'cat');
  c.act('step',{seconds:.12,sight:{view,seen:[id]}});
  const done=c.use();
  assert(done.cats.known);
  const event=done.events.find((e:any)=>e.kind==='cat.found');
  assert.equal(event.body.reward,'luckyHarvest');
  assert(!done.cats.spots.length);
  const again=c.read();
  assert.equal(again.s.cat.found,1);
  assert.equal(again.s.stats.catsFound,1);
  assert(again.s.cat.nextSpawnAt!>again.s.time+100);
  assert.equal(again.sim.cat.discoveries().rewards.luckyHarvest,1);
  assert.equal(again.sim.cat.claim(id),undefined);
  assert.equal(again.s.cat.found,1);
  c.load(again,'first-cat');
  c.act('field');
  c.choose('Lucky cats');
  assert.equal(c.page.id,'lucky');
  assert(JSON.stringify(c.page).includes('Lucky Harvest'));
  assert(again.sim.cat.spawn(target.id));
  again.s.cat.active!.variant='golden';
  again.s.cat.active!.spawnedAt=again.s.time-TUNING.cat.hintAfter-1;
  assert(again.sim.cat.invade(5)>=1);
  again.s.cat.invasion![0].variant='rainbow';
  const golden=c.load(again,'gold-cat');
  assert(golden.cats.spots.length>1);
  assert(golden.cats.spots[0].hinted);
  assert.equal(c.data.action?.kind,'cat');
  c.use();
  assert.equal(c.data.cats.spots.length,golden.cats.spots.length-1);
  again.s.cat.active!.variant='rainbow';
  c.load(again,'rainbow-cat');
  const rainbow=c.use().events.find((e:any)=>e.kind==='cat.found');
  assert.equal(rainbow.body.reward,'jackpot');
  const places=new Set(again.sim.cat.spots().map(a=>a.anchorId));
  assert.equal(places.size,again.sim.cat.spots().length);
  const relay=quiet();
  assert(relay.sim.cat.spawn(target.id));
  put(relay,'solar',3,7);
  relay.sim.cat.relocateIfBlocked();
  assert(!relay.sim.cat.spots().some(a=>a.anchorId===target.id));
  const prizes=new Set<string>();
  for(let i=0;i<72;i++) {
    if(!again.s.cat.active)again.sim.cat.spawn(target.id);
    if(!again.s.cat.active)break;
    const result=again.sim.cat.claim(again.s.cat.active.id);
    assert(result?.summary);
    prizes.add(result.type);
  }
  assert(prizes.size>1);
  assert(!again.sim.cat.nextDecor('standard'));
  console.log('Lucky cats • first sight, hidden log, single collection, cooldown, moving, multiple cats, variants,',CAT_DECOR.length,'decorations and',Object.keys(CAT_REWARD_NAMES).length,'reward entries passed');
}

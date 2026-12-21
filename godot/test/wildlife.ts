import { habitats } from '../sim/habitat';
import { assert, garden, face, Client,record,put } from './support';
import { DIVERSITY, VISITORS, VISIT, TIERS } from '../../src/data/wildlife';
import { DAY_SECONDS } from '../../src/data/time';
import { REST } from '../../src/data/rest';
import { PARK } from '../../src/core/Areas';
import { FRIENDSHIP } from '../../src/data/keepers';
import { planVisits } from '../../src/gameplay/Wildlife';

function onBench(){
  const g=garden();
  const s=g.sim;
  g.s.stats.pulses=50;
  g.sv.tier=1;g.sv.pack={scrap:6};
  s.areas.clear(PARK,true);
  const b=s.rest.benchAt(10,6)!;
  assert(b);
  face(g,b);
  g.s.rest={mended:[b.id]};
  return g;
}

export function wildlife(){
  const g=onBench(),c=new Client(),s=g.sim;
  const bench=s.rest.benchAt(10,6)!;
  g.s.rest={mended:[]};
  const initial=c.load(g,'old-seat');
  assert.equal(Object.keys(initial.wildlife.visitors).length,VISITORS.length);
  assert.equal(initial.action.id,bench.id);
  c.use();
  assert.equal(c.data.info.pack.scrap,6-REST.mendCost.scrap!);
  assert(c.data.island.mended.includes(bench.id));
  assert.equal(c.data.action.verb,'Sit');
  c.use();
  assert.equal(c.data.company.kind,'bench');
  assert(!c.data.company.friend);
  assert(c.data.company.visitors.length<=1);
  c.act('stand');
  assert(!c.data.info.sleeping);
  g.s.rest={mended:[bench.id]};
  let i=0;
  for(const t of s.areas.tiles(PARK)){
    if(t.feature!=='water'&&(t.blocked||t.occupantId))continue;
    t.ground='restored';t.bloom=3;
    if(t.feature!=='water'&&++i%4===0)t.plant=(['meadow','rare','grove'] as const)[i%3];
    s.grid.touch(t);
  }
  assert(s.wildlife.diversity(PARK).score>=DIVERSITY.tiers.thriving);
  const mix=s.wildlife.diversity(PARK);
  assert.equal(mix.tier,'rare',JSON.stringify(mix));
  const seeds=new Set<string>();
  const perches=new Set<string>();
  for(const tier of TIERS)for(let n=0;n<225;n++){
    for(const v of planVisits(tier,'garden'+n,0,n%2===0)){
      seeds.add(v.id);
      perches.add(v.perch);
    }
  }
  assert.equal(seeds.size,VISITORS.length);
  let which=0;
  for(;which<127;which++){
    const calls=planVisits(mix.tier,g.s.seed+'|'+PARK+'|'+which,g.s.time,false);
    if(calls.some(v=>v.perch==='nest')&&calls.some(v=>v.perch==='lap'))break;
  }
  assert(which<127);
  g.s.wildlife={sits:which,log:{}};
  c.load(g,'full-seat');
  c.use();
  const arrivals=c.data.company.visitors;
  assert.equal(arrivals.length,VISIT.count.rare);
  assert(c.data.company.reserve);
  c.step(3,.19);c.act('stand');c.step(14,.2);
  assert.deepEqual(c.read().s.wildlife!.log,{});
  c.load(g);
  c.use();
  c.act('fast');
  c.step(43,.23);
  const result=c.read();
  assert.equal(Object.keys(result.s.wildlife!.log).length,VISIT.count.rare);
  assert.equal(result.s.wildlife!.sits,which+1);
  c.act('stand');
  const spring=g.s.time;
  for(let day=1;day<=300;day++){
    g.s.time=DAY_SECONDS*(day-1+.36);
    if(s.weather.kind()==='snow'&&s.seasons.snowCover()>.75) break;
  }
  c.load(g,'winter-seat');
  c.use();
  assert(c.data.company.visitors.some((v: {id:string})=>v.id==='badger'));
  c.act('stand');
  g.s.time=spring;
  s.areas.clear('saltwind',true);
  g.sv.keepers.tide={step:'settled',hearts:FRIENDSHIP.giftsToFriend};
  assert(s.keepers.isFriend('tide'));
  c.load(g,'friend-seat');
  c.use();
  assert.equal(c.data.company.friend,'tide');
  c.act('stand');
  Object.assign(g.s.wildlife,result.s.wildlife);
  c.load(g,'logbook');
  c.act('field');
  c.choose('Wildlife notebook');
  assert.equal(c.page.id,'visitors');
  assert.equal(c.choose(arrivals[0].id==='heron'?'Grey heron':VISITORS.find(v=>v.id===arrivals[0].id)!.name).native.id,'study');
  assert(habitats(g).places.some(a=>a.type==='visitor'&&a.animal&&result.s.wildlife!.log[a.animal]));
  // Compare the same terrain with each of the 15 different histories.
  // Only a visit that the simulation recorded in this area can send a
  // second guest. An ambient guest never writes a new visit to the book.
  g.s.time=DAY_SECONDS*.37;
  g.s.wildlife={sits:0,log:{}};
  const returning=()=>habitats(g).places.filter(p=>p.type==='visitor');
  assert.equal(returning().length,0);
  for(const v of VISITORS){
    const seen={first:0,count:1,where:[PARK]};
    g.s.wildlife.log={[v.id]:seen};
    if(v.night){
      assert.equal(returning().length,0);
      g.s.time=DAY_SECONDS*.882;
    }
    const previous:string=JSON.stringify(g.s.wildlife);
    const guests=returning();
    assert.equal(guests[0]?.animal,v.id,v.id+' finds a home');
    assert.deepEqual(returning(),guests);
    assert.equal(JSON.stringify(g.s.wildlife),previous);
    const p=guests[0].home;
    assert(!s.nightFinds.at(Math.floor(p.x),Math.floor(p.z)),v.id+' avoids night finds');
    assert(!s.salvage.pileAt(Math.floor(p.x),Math.floor(p.z)),v.id+' avoids piles');
    if(['otter','heron','frog','kingfisher'].includes(v.id)){
      const t=s.grid.get('g',Math.floor(p.x),Math.floor(p.z))!;
      assert(s.grid.neighbors(t).some(n=>n.feature==='water'&&s.water.covered(n)));
    }
    record('met-'+v.id,g.save());
    g.s.time=DAY_SECONDS*.37;
  }
  g.s.wildlife={sits:0,log:{}};
  g.s.cat.found=1;
  for(const target of s.areas.tiles(PARK)){
    if(target.x<4||target.x>=13||target.z<=1||target.z>=13)continue;
    if(target.feature==='water'||target.occupantId||target.blocked||target.prop||target.ground!=='restored')continue;
    put(g,'solar',target.x,target.z);
    if(habitats(g).places.some(p=>p.type==='cats'))break;
  }
  assert(habitats(g).places.some(p=>p.type==='cats'),'A sleeping cat near a finished machine');
  record('sunbeam',g.save());
  console.log('Wildlife •',seeds.size,'visitors,',perches.size,'natural perches, five tiers, seats, log and early departures passed');
}

import {assert, Client, garden, face, Session} from './support';
import {chartPins} from '../sim/discovery';
import {BURIED_BOXES} from '../../src/data/buriedBoxes';
import {DAY_SECONDS,NIGHT_FINDS} from '../../src/data/time';
import {REGIONS} from '../../src/data/oldcity';
import {STASHES,VAULTS} from '../../src/data/moveSpots';
import {PARK} from '../../src/core/Areas';

function base(){
  const g=garden();
  g.s.stats.pulses=50;
  g.sv.tier=1;
  g.sv.pack={};
  g.sim.areas.clear(PARK,true);
  g.s.time=DAY_SECONDS*.316;
  g.s.clock={offset:0};
  return g;
}
function detect(g:Session){
  for(const t of g.sim.buried.near(7,8,13)){
    try{face(g,t);}catch{continue;}
    const c=new Client();
    c.load(g);
    c.act('sniff');
    if(c.data.action?.id==='dig:'+t.id)return t;
  }
  throw Error('No accessible mound');
}
export function discovery(){
  const g=base(), c=new Client();
  const t=detect(g);
  const initial=c.load(g,'survey');
  assert(!initial.discoveries.mounds.length);
  assert(!initial.discoveries.evening.length);
  const begin=c.act('sniff');
  const ping=begin.events.find((e:any)=>e.kind==='pulse.ripple');
  assert.equal(ping.body.tileId,g.tile(g.here)!.id);
  assert(ping.body.targets.some((q:any)=>q.id===t.id));
  assert(!ping.body.targets.some((q:any)=>q.kind==='cat'));
  assert(!c.act('sniff').events.some((e:any)=>e.kind==='pulse.ripple'));
  assert.equal(c.data.action.id,'dig:'+t.id);
  const a=c.read();
  const b=c.load(a,'mounds');
  assert(b.discoveries.mounds.some((m:any)=>m.id===t.id));
  c.act('field');c.choose('Underfoot');
  assert.equal(c.page.id,'finds');
  assert(c.page.rows.some((r:any)=>r.name.startsWith('Buried ')));
  c.act('back');c.act('back');
  const take=c.use();
  assert(take.events.some((e:any)=>e.kind==='buried.dug'&&e.body.n===t.n));
  const saved=c.read();
  assert(saved.s.buried?.dug.includes(t.id));
  assert(!saved.sim.buried.known(t.x,t.z));
  assert.equal(saved.sv.pack[t.material],t.n);
  const fog=base();
  let fogDay=1;
  for(;fogDay<200;fogDay++){
    fog.s.time=DAY_SECONDS*(fogDay-1+.34);
    if(fog.sim.weather.effects().fogFinds)break;
  }
  assert(fogDay<200);
  const kinds=new Set<string>();
  for(const f of NIGHT_FINDS) {
    const day=base();
    day.s.time=f.when==='fog'?fog.s.time:DAY_SECONDS*.858;
    face(day,f);
    assert(day.sim.nightFinds.visible(f.id));
    const was=c.load(day);
    assert(was.discoveries.evening.some((item:any)=>item.id===f.id));
    assert.equal(was.action?.id,'night:'+f.id,'at '+f.x+','+f.z+' '+was.action?.id);
    if(!kinds.has(f.kind))c.load(day,'find-'+f.kind);
    kinds.add(f.kind);
    const after=c.use();
    assert(after.events.some((e:any)=>e.kind==='night.found'));
    assert(!after.discoveries.evening.some((item:any)=>item.id===f.id));
    const later=c.read();
    assert(!later.sim.nightFinds.visible(f.id));
    if(!f.when){later.s.time+=DAY_SECONDS;assert(later.sim.nightFinds.visible(f.id));}
  }
  const treasures=base();
  for(const r of REGIONS)treasures.sim.areas.clear(r.id,true);
  treasures.sv.keepers.vega={step:'settled'};
  treasures.sv.abilities.push('prune');
  treasures.sv.research={done:['rb-pry2'],running:[],levels:{},analysed:[]};
  const star=Session.read(treasures.save());
  star.sim.gates.open(REGIONS.find(r=>r.id==='observatory')!.gate.id,true);
  star.sim.gates.openRegion('observatory');
  face(star,{x:59,z:-52});
  const left=[...BURIED_BOXES];
  const seen=new Set<string>();
  let mask=0;
  while(left.length){
    const current=c.load(star,mask===0?'survey-vega':undefined);
    const {stars,target}=current.discoveries.lens;
    assert.equal(stars,mask);
    assert(!seen.has(target.id));
    assert.equal(current.action.id,'vega:'+target.id);
    const pins=chartPins(star).filter(p=>p.type==='box');
    assert.equal(pins.length,left.length);
    assert(pins.some(p=>p.x===target.x+.5&&p.z===target.z+.5),'Needle agrees with the chart');
    const arrow=c.use().native;
    assert.equal(arrow.id,'waypoint');
    assert.equal(arrow.data.x,target.x);
    assert.equal(arrow.data.z,target.z);
    const index=left.findIndex(b=>b.id===target.id);
    assert(index>=0);
    left.splice(index,1);
    seen.add(target.id);
    mask|=1<<BURIED_BOXES.findIndex(b=>b.id===target.id);
    star.sv.caches.push(target.id);
  }
  const done=c.load(star,'survey-all-stars');
  assert.equal(done.discoveries.lens.stars,(1<<BURIED_BOXES.length)-1);
  assert(!done.discoveries.lens.target);
  assert(!done.action?.id.startsWith('vega:'));
  for(const [kind,items] of [['box',BURIED_BOXES],['stash',STASHES],['vault',VAULTS]] as const){
    let tried=0;
    for(const target of items){
      try{face(treasures,target);}catch{continue;}
      const a=c.load(treasures);
      if(a.action?.id!==kind+':'+target.id)continue;
      c.load(treasures,'survey-'+kind);
      const taken=c.use();
      assert(taken.discoveries.opened.includes(target.id));
      if(kind==='box')assert(taken.discoveries.lens.stars>0,'A star lights for a real opening');
      const reloaded=c.read().sim.moves;
      assert(reloaded.opened(target.id));
      assert(!reloaded.boxAt(target.x,target.z)&&!reloaded.stashAt(target.x,target.z)&&!reloaded.vaultAt(target.x,target.z));
      tried++;
      break;
    }
    assert(tried,'No reachable '+kind);
  }
  console.log('Sense •',ping.body.targets.length,'echoes, reload, dig,',NIGHT_FINDS.length,'hidden finds across',kinds.size,'kinds, time windows, boxes and stashes passed');
}

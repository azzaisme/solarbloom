import { populations } from './habitat';
import { DIVERSITY, TIERS, TIER_NAMES, VISIT, VISITORS, VISITOR_LOOK, VISIT_POINTS, type Perch } from '../../src/data/wildlife';
import { REST } from '../../src/data/rest';
import { PARK } from '../../src/core/Areas';
import { REGIONS } from '../../src/data/oldcity';
import type { Act } from '../../src/story/SceneTypes';
import type { Visit } from '../../src/gameplay/Wildlife';
import { button, line, section, type Row, type Session } from './session';

function name(area:string) {
  return area===PARK?'Fountain Park':REGIONS.find(r=>r.id===area)?.name??area;
}
const catalogue=Object.fromEntries(VISITORS.map(v=>[v.id,{name:v.name,flies:v.flies??false,...VISITOR_LOOK[v.id]}]));
export const library={visitors:catalogue,points:VISIT_POINTS,timing:VISIT,rest:REST};

export function study(g:Session,area?:string) {
  const s=g.sim,w=s.wildlife;
  const loc=area??s.areas.areaOf({roofId:g.layer,x:Math.floor(g.p.x),z:Math.floor(g.p.z)})??PARK;
  const bio=w.diversity(loc),world=s.ecosystem.score(),all=w.logRows();
  const pages=all.filter(row=>row.seen).length;
  const next=TIERS[1+TIERS.indexOf(bio.tier)];
  const target=next?DIVERSITY.tiers[next]:0;
  const onTheBank=w.here().map(v=>catalogue[v.id].name);
  const rows:Row[]=[];
  if(onTheBank.length)rows.push(line('Keeping you company',onTheBank.join('  ·  ')));
  const tip=bio.restored<DIVERSITY.minRestored?'Bring '+(DIVERSITY.minRestored-bio.restored)+' more patches back to life.':
    next==='rare'?'A rare plant among seven kinds is a rare mix.':
    next?'Try a different seed or build a shelter.':'Sit still for a while. Some visitors only come by in the dark.';
  rows.push(line(name(loc)+'  ·  '+TIER_NAMES[bio.tier],tip,
    {bar:next?Math.min(1,bio.score/target):1,badge:next&&target>bio.score?bio.score+' / '+target:bio.score+' points'}),
    line('What’s growing',bio.kinds.length?bio.kinds.join('  ·  '):'Look for a patch to mend.',{badge:bio.kinds.length+' kinds'}),
    line('In bloom',bio.homes+' wildlife homes   ·   '+bio.pollinators+' pollinators',{badge:Math.round(bio.bloomShare*100)+'%'}),
    line('Whole island  ·  '+world.rank,world.next?'Next is '+world.next.rank+' at '+world.next.at+' points.':'The island is teeming with life.',{badge:world.score+' points'}),
    section('Visitors   '+pages+' / '+all.length));
  for(const {def:d,seen} of all){
    const first=TIER_NAMES[d.from];
    if(!seen){
      rows.push(line('Still to meet',first+(d.night?'   ·   At night':''),{badge:d.rare?'Rare':'?'}));
      continue;
    }
    const count=seen.count===1?'1 visit':seen.count+' visits';
    const where=seen.where.map(name).join('  ·  ');
    if(s.keepers.step('tide')==='asleep')rows.push(line(d.name,where,{badge:count}));
    else rows.push(button(d.name,where+'   ·   See Tide’s drawing',()=>g.signal('study',{id:d.id}),undefined,{badge:count}));
  }
  rows.push(...populations(g));
  g.show({id:'visitors',name:'Wildlife notebook',info:pages?'You might spot a familiar face near the bench again. Keep their part of the island in bloom.':'Rest on a bench or a charging pad to see who comes over.',rows});
}

export function preview(act:Act) {
  const guest=act.visitor;
  if(!guest||!(guest.kind in catalogue)||!(guest.perch in VISIT_POINTS))return;
  return {...guest,perch:guest.perch as Perch};
}

// These are plans, not sightings. The simulation logs a visitor only when
// it reaches its perch. Leaving during the approach cancels the sighting.
export function company(g:Session){
  const {sim:s,resting:r}=g,w=s.wildlife;
  const visitors:Visit[]=w.visits;
  if(!r&&!visitors.length)return;
  const seat=w.seat();
  const friend=r?.kind==='bench'?s.rest.friends(r.bench.x,r.bench.z)[0]:undefined;
  const reserve=!!friend||visitors.some(v=>v.perch==='beside');
  const pad=r?.kind==='charger'?s.machine(r.machineId):undefined;
  return {visitors,seat,friend,reserve,pad:pad?.size,kind:r?.kind};
}

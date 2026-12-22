import { ITEM_IDS } from '../../src/data/items';
import { BURIED_BOXES } from '../../src/data/buriedBoxes';
import { REGIONS } from '../../src/data/oldcity';
import { RIPPLE } from '../../src/data/pulse';
import { VAULTS, STASHES } from '../../src/data/moveSpots';
import { NIGHT_FIND_GIVES } from '../../src/data/time';
import { button, dist, itemName, line, section, type Row, type Point, type Session } from './session';

export const objects={
  survey:RIPPLE,boxes:BURIED_BOXES,items:ITEM_IDS,
  containers:Object.fromEntries([...VAULTS,...STASHES].map(({id,gives})=>[id,gives]))
};

function buried(g:Session){
  const list=g.s.buried?.known??[];
  return list.flatMap(id=>{
    const [,x,z]=id.split(':');
    const entry=g.sim.buried.known(Number(x),Number(z));
    return entry?[entry]:[];
  });
}

export function groundFinds(g:Session) {
  return {lens:starReading(g),mounds:buried(g),evening:g.sim.nightFinds.out(),opened:g.sv.caches,pages:g.sv.pages,radius:g.sim.upgrades.rippleRadius};
}

export function listenForLife(g:Session) {
  if(!g.ground||g.resting)return;
  const t=g.tile(g.here);
  if(!t||!g.sim.pulseLoad.sense(t))return;
  if(!g.bus.fifo.some(e=>e.kind==='pulse.ripple'&&(e.body as {targets:unknown[]}).targets.length))g.say('It’s quiet here.',1.88);
}

export function boxesMarked(g:Session) {
  return g.sim.keepers.step('vega')==='settled';
}

// All 52 armillaries sight the same box. Starting a trail here and
// reading the needle in the world must choose exactly the same place.
const dome=REGIONS.find(r=>r.id==='observatory')!.landmark;
export function starReading(g:Session){
  if(!boxesMarked(g))return {stars:-1};
  let stars=0;
  let target:typeof BURIED_BOXES[number]|undefined;
  let nearest=Infinity;
  BURIED_BOXES.forEach((b,i)=>{
    if(g.sim.moves.opened(b.id)){
      stars|=1<<i;
      return;
    }
    const d=Math.hypot(b.x-dome.x-.5,b.z-dome.z-.5);
    if(d<nearest){target=b;nearest=d;}
  });
  return {stars,target};
}

export function chartPins(g:Session){
  const earth=buried(g).map(t=>({x:t.x+.5,z:t.z+.5,type:'soil',name:'Buried '+itemName(t.material).toLowerCase()}));
  const boxes=boxesMarked(g)?BURIED_BOXES.filter(b=>!g.sim.moves.opened(b.id)).map(t=>({x:t.x+.5,z:t.z+.5,type:'box',name:'Buried box'})):[];
  return [...earth,...boxes];
}

export function findPage(g:Session){
  const entries=groundFinds(g);
  const rows:Row[]=[
    line('Listen to the ground','Use Sense when you’re out walking. The ripple reaches '+entries.radius+' tiles.'),
    line('Earth and gravel','An echo can uncover a little mound. Return to dig when there’s room in the backpack.'),
  ];
  const follow=(t:Point,name:string,note:string)=>button(name,note,()=>{
    g.close();
    g.signal('waypoint',{x:t.x,z:t.z,name});
  },undefined,{badge:Math.round(dist(g.p,{x:t.x+.5,z:t.z+.5}))+' m'});
  if(entries.mounds.length){
    rows.push(section('Unearthed'));
    for(const t of entries.mounds.sort((a,b)=>dist(g.p,a)-dist(g.p,b)))rows.push(follow(t,'Buried '+itemName(t.material).toLowerCase(),'A little turned earth'));
  }
  if(entries.evening.length){
    rows.push(section('In the park now'));
    for(const t of entries.evening){
      const label=NIGHT_FIND_GIVES[t.kind];
      rows.push(follow(t,label.verb+' '+label.name,t.when==='fog'?'While the mist lasts':'Until dawn'));
    }
  }else rows.push(line('After dark','A few plants only open at night. Look for the dewcaps in fog.'));
  if(boxesMarked(g)){
    const left=BURIED_BOXES.filter(b=>!g.sim.moves.opened(b.id));
    rows.push(section('Boxes Vega saw   ·   '+(BURIED_BOXES.length-left.length)+' / '+BURIED_BOXES.length));
    rows.push(line('Observatory Hill',left.length?'Touch a brass arrow for a trail to the box nearest the dome. Its star turns gold when you open it.':'All the stars around the dome are gold.'));
    for(const box of left)rows.push(follow(box,'Buried box',REGIONS.find(r=>r.id===box.region)?.name??'The island'));
  }
  g.show({id:'finds',name:'Underfoot',info:'Choose a find to follow the leaves.',rows});
}

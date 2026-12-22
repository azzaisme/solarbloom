import { GROUND } from '../../src/core/GameState';
import { canal, RIVER, EAST, MILL, TIDE, lockOpen, tideFront, millRepaired, millCurrent, millSupply } from '../../src/core/IslandRiver';
import { JAM, jammed } from '../../src/gameplay/IslandFlow';
import { REGIONS } from '../../src/data/oldcity';
import { button, line, section, type Row, type Session } from './session';

// In current order, not tile order. The first three cells are the rocky
// spring above the west falls. The last east cell is the whole deep pond.
export const courses:[number,number][]=[];
for(let z=RIVER.spring;z<RIVER.mouth;z++) for(let x=-5;x<=1;x++)
  if(z<RIVER.lip?x===-3:canal(x,z))courses.push([x,z]);
for(let x=EAST.first;x<=EAST.lip;x++)courses.push([x,EAST.z]);

const gardens=REGIONS.flatMap(area=>(area.ponds??[]).flatMap(p=>
  Array.from({length:p.w*p.d},(_,i)=>({x:p.x+i%p.w,z:p.z+Math.floor(i/p.w),area:area.id}))));

// On the first flood the float can rise as soon as the last stretch
// starts to fill. Keep one graduation below the lowest ebb for a shut gate.
function tideMark(g:Session){
  const {sim}=g;
  if(!lockOpen(sim))return 0;
  const rows=tideFront(sim)-RIVER.lockExit;
  return Math.max(0,1-rows/(TIDE.low+1));
}

export function watershed(g:Session) {
  const {sim}=g;
  const water=sim.water, flow=water.flow;
  const coast=tideFront(sim);
  const levels:number[]=[];
  const stream:number[]=[];
  // A reversing tide is seawater. The rendering can show it in the lower
  // channel without putting a single extra unit in the freshwater budget.
  for(const [x,z] of courses){
    const c=flow?.at(x,z);
    const tide=x<EAST.first&&z>=coast;
    const depth=c?c.volume/c.capacity:0;
    levels.push(Math.round(1000*(tide?Math.max(.84,depth):depth)));
    stream.push(Math.round(1000*(c?Math.min(1,c.discharge/.35):0)));
  }
  const pools:number[][]=[];
  for(const {x,z,area} of gardens){
    if(sim.areas.fog(area)==='hidden')continue;
    const t=sim.grid.peek(GROUND,x,z);
    if(!t||t.ground!=='restored')continue;
    const body=water.bodyAt(t);
    if(!body)continue;
    const depth=water.levelOf(body.id);
    if(depth>.001)pools.push([x,z,depth,1-water.bared(t)]);
  }
  // Small moats belong to the crossings. They provide no pump intake.
  return {levels,stream,pools,coast,mark:tideMark(g),haze:sim.areas.fog('cistern')!=='hidden'&&!sim.storyLog.hasPlayed('fog-basin-fills')&&!g.s.water?.cisternSurge,flowing:!!flow,front:flow?.front??-1,
    mill:millRepaired(sim),intake:millSupply(sim),current:millCurrent(sim),
    jam:jammed(sim),tide:lockOpen(sim)};
}

export function waterways(g:Session,id:string):Row[] {
  if(!['cistern','saltwind'].includes(id)||g.sim.areas.fog(id)==='hidden')return [];
  const {sim}=g;
  const live=!!sim.water.flow;
  const mill=millRepaired(sim);
  const blocked=jammed(sim);
  const directions=(name:string,detail:string,x:number,z:number,where:string)=>
    button(name,detail,()=>{g.close();g.signal('waypoint',{x,z,name:where});});
  if(id==='cistern') {
    const level=live?sim.water.flow!.depth(EAST.lip,EAST.z):0;
    return [line('The eastern pool',live?'The flume carries water down from the old cistern.':'Mend the cistern to bring water back to both sides of the island.',
      {badge:Math.round(level*100)+'%',bar:level})];
  }
  const rows:Row[]=[section('Along the river')];
  if(!live)rows.push(line('The spring is quiet.','The headwaters come from the old cistern.'));
  if(!mill)rows.push(directions('Find the broken mill','Pulse the sand beside the axle to mend the waterwheel.',MILL.repairX,RIVER.mill,'Waterwheel'));
  else rows.push(line('The waterwheel',millCurrent(sim)>.02?'Water is turning the paddles.':'The wheel will turn when the current reaches it.'));
  if(blocked)rows.push(directions('Find the driftwood','Pulse the bank beside the jam to open the other channel.',JAM.bank,JAM.z,'Driftwood jam'));
  if(mill)rows.push(directions('Follow the mill ditch',millSupply(sim)>0?'The sluice waters four beds near the bend.':'The ditch is waiting for water.',MILL.end,MILL.bend,'Mill garden'));
  if(lockOpen(sim))rows.push(line('Sea Lock',tideFront(sim)<=RIVER.lockExit?'The tide has reached the gates.':'Look for the tide mark along the lower bank.'));
  return rows;
}

export function gauge(g:Session,sea:boolean) {
  const id=sea?'saltwind':'cistern';
  const rows=waterways(g,id);
  if(!rows.length)return;
  if(sea){
    const height=tideMark(g);
    const reach=tideFront(g.sim)-RIVER.lockExit;
    const text=!lockOpen(g.sim)?'The doors are shut. The bay is on the other side.':
      reach===0?'High tide. The bay reaches the lock.':
      reach>TIDE.low?'Water is running up the channel from the bay.':
      reach===1?'One row of sand shows below the lock.':reach+' rows of sand show below the lock.';
    rows.unshift(line('Saltwater',text,{badge:!lockOpen(g.sim)?'Closed':height===1?'High':reach===TIDE.low?'Low':'Between',bar:height}));
  }
  g.show({id:'water-mark',name:sea?'Saltwind tide gauge':'Cistern gauge',
    info:sea?'Salt water stops at the lock. It won’t fill a pump.':'The little wheels turn with the water in the flume.',rows});
}

// Keep the cinematic compact. The only cells in shot are the eastern
// flume and the receiving pool. The final reading covers the whole island.
export function fillBasin(g:Session,replay:boolean) {
  const frames:number[][][]=[];
  g.sim.water.showCisternSurge(replay,flow=>{
    const rows:number[][]=[];
    for(let x=EAST.first;x<=EAST.lip;x++) {
      const c=flow.at(x,EAST.z)!;
      rows.push([flow.depth(x,EAST.z),Math.min(1,c.discharge/.35)]);
    }
    frames.push(rows);
  });
  return {frames,after:!replay&&frames.length>1?watershed(g):undefined};
}

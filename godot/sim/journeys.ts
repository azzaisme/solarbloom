import { arriveByLift, shaftAt } from './spire';
import { ATLAS_YARD, FERN_FRAME } from '../../src/data/scenes';
import { Walker, BOT } from '../../src/gameplay/Walker';
import { GROUND } from '../../src/core/GameState';
import { ISLAND_GEN, moveLandAt, seaCell } from '../../src/core/OldCityLayout';
import { levelAt, rampAt } from '../../src/core/Height';
import { MOVE_LEVELS, MOVE_TRIPS } from '../../src/data/moveSpots';
import { REGIONS, gateThing, type GateDef } from '../../src/data/oldcity';
import type { MoveTrip } from '../../src/gameplay/MoveSpots';
import type { Offer } from './interact';
import type { Session, Point } from './session';

// The relief pass flattened both roofs in the market into the paving.
// Restore the pair of steps above the *new* street, leaving the shared
// browser map alone. The atlas and the movement tests use the same heights.
export function roofRise(x:number,z:number) {
  if(x<30||x>34||z<20||z>22)return 0;
  const id=moveLandAt(x,z)?.id;
  return id==='marketRoof'?1:id==='marketRoofTop'?2:0;
}
function level(x:number,z:number){return levelAt(x,z,ISLAND_GEN)+roofRise(x,z);}
export class IslandWalker extends Walker {
  private omitted:Set<string>;
  constructor(sim:ConstructorParameters<typeof Walker>[0]){
    super(sim);
    // Keep the underlying plot options and the story fixtures solid.
    const plot=this.solid;
    const {block,bench}=ATLAS_YARD;
    this.solid=(layer,x,z)=>!!plot?.(layer,x,z)||layer===GROUND&&(
      x===FERN_FRAME.x&&z===FERN_FRAME.z||x===block.x&&z===block.z||x===bench.x&&z>=bench.z0&&z<=bench.z1);
    this.omitted=new Set(sim.grid.layer(GROUND)?.towerSkip);
  }
  walkable(layer:string,x:number,z:number) {
    const tower=layer===GROUND&&shaftAt(x,z);
    return !(tower&&!this.omitted.has(tower.id))&&super.walkable(layer,x,z);
  }
  protected terraceStep(ax:number,az:number,bx:number,bz:number){
    return roofRise(ax,az)===roofRise(bx,bz)&&super.terraceStep(ax,az,bx,bz);
  }
  stepOk(layer:string,ax:number,az:number,bx:number,bz:number) {
    if(layer===GROUND && roofRise(ax,az)!==roofRise(bx,bz))return false;
    return super.stepOk(layer,ax,az,bx,bz);
  }
  fits(layer:string,x:number,z:number,r:number=BOT.radius) {
    if(layer===GROUND&&x>29&&x<36&&z>19&&z<24){
      const h=roofRise(Math.floor(x),Math.floor(z));
      for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++)
        if(h!==roofRise(i,j))return false;
    }
    return super.fits(layer,x,z,r);
  }
}

// Keep the departure tile authoritative in flight. Saving at any point
// leaves the player on solid ground, and charging happens once at launch.
export type Way='glide'|'hover'|'climb';
export type Journey={id:string;kind:Way|'lift';x:number;z:number;dx:number;dz:number;u:number;seconds:number;arc:number;back:boolean;
  lift?:{ramp:(Point&{distance:number})[];board:number;ride:number;leave:number;end:Point;exit:Point;dest:string}};
function launch(g:Session,id:string,kind:Way,to:[number,number],back=false){
  const p=g.pose,dx=to[0]+.5-p.x,dz=to[1]+.5-p.z;
  const distance=Math.hypot(dx,dz);
  p.facing=Math.atan2(dx,dz);
  g.journey={id,kind,x:p.x,z:p.z,dx,dz,u:0,seconds:MOVE_LEVELS.tripSeconds+MOVE_LEVELS.tripSecondsPerTile*distance+.29,
    arc:MOVE_LEVELS.tripArc[kind],back};
  g.fast=g.sprintToggle=false;
  g.resetTrail();
  g.signal('trip',{id,kind});
}
export function fly(g:Session,dt:number){
  const a=g.journey!;
  a.u=Math.min(1,a.u+dt/a.seconds);
  if(a.u<1)return;
  if(a.lift){arriveByLift(g);return;}
  g.pose.x=a.x+a.dx;
  g.pose.z=a.z+a.dz;
  g.walker.settle(g.pose);
  g.refreshRegion();
  g.journey=undefined;
  g.refresh=true;
  g.refreshWorld=true;
}

const ledges=REGIONS.flatMap(r=>r.perches);
function glideGate(g:Session) {
  const p=g.here,f=g.front;
  const spot=ledges.find(q=>q.x===p.x&&q.z===p.z&&p.x+Math.sign(q.to[0]-p.x)===f.x&&p.z+Math.sign(q.to[1]-p.z)===f.z);
  return spot&&g.sim.gates.gateAt(...spot.to);
}

export function gateOffer(g:Session,add:Offer) {
  const {sim,front:f}=g;
  const gate=sim.gates.gateAt(f.x,f.z)??glideGate(g);
  if(!gate)return false;
  const hedge=gate.kind==='hedge';
  const task=({cliff:'Glide to',climb:'Climb',water:'Cross',lockBridge:'Raise',bridge:'Repair',hedge:'Prune'})[gate.kind];
  const r=sim.gates.regionOf(gate);
  const name=gate.kind==='cliff'?r.name:gate.kind==='climb'?'up to the roofs':gateThing(gate);
  const cost=gate.needs.repair;
  const hint=cost?g.describe(cost):sim.gates.wayText(gate);
  add('gate','gate:'+gate.id,task,name,()=>{
    if(!sim.gates.open(gate.id))return;
    g.say('The way to '+r.name+' is open.');
    if(gate.kind==='cliff')launch(g,gate.id,'glide',gate.cells[0]);
    if(gate.kind==='water'||gate.kind==='climb'){
      const land=gate.kind==='water'?farBank(g,gate):[f.x,f.z] as [number,number];
      if(g.walker.fits(g.layer,land[0]+.5,land[1]+.5))launch(g,gate.id,gate.kind==='water'?'hover':'climb',land);
    }
  },{refused:sim.gates.problem(gate),hold:hedge?sim.upgrades.pruneHold:undefined,hint});
  return true;
}
function farBank(g:Session,gate:GateDef):[number,number] {
  const {front:f,here:p}=g;
  const dx=f.x-p.x,dz=f.z-p.z;
  let x=f.x,z=f.z;
  for(let i=0;i<gate.cells.length && gate.cells.some(c=>c[0]===x&&c[1]===z);i++){x+=dx;z+=dz;}
  if(g.walker.fits(g.layer,x+.5,z+.5))return [x,z];
  return [x-dx,z-dz];
}

function rooftop(g:Session):MoveTrip|undefined {
  const p=g.here,f=g.front;
  if(!roofRise(p.x,p.z)&&!roofRise(f.x,f.z))return;
  if(!g.walker.walkable(g.layer,f.x,f.z)||rampAt(f.x,f.z,ISLAND_GEN))return;
  const delta=level(f.x,f.z)-level(p.x,p.z);
  const up=moveLandAt(f.x,f.z),on=moveLandAt(p.x,p.z);
  if(delta===1&&up)return {id:'climb:'+up.id,move:'climb',verb:'Climb up onto',name:up.name,to:[f.x,f.z]};
  if(delta===-1&&on)return {id:'down:'+on.id,move:'climb',verb:'Climb down',name:'',to:[f.x,f.z],back:true};
}

// The east coast now curves inland. Use the old pier's bearing and the
// last dry cell in each launch column instead of requiring a stance at sea.
const pier=MOVE_TRIPS.find(t=>t.id==='cliff-pier')!;
export const launches=Array.from({length:pier.from.w},(_,i)=>{
  const x=pier.from.x+i;
  let z=pier.from.z;
  while(z>pier.from.z-9 && seaCell(x,z,ISLAND_GEN))z--;
  return {x,z};
});

export function travelOffer(g:Session,add:Offer){
  const {sim,here:p,front:f}=g;
  for(const spot of ledges){
    const dx=Math.sign(spot.to[0]-spot.x),dz=Math.sign(spot.to[1]-spot.z);
    const here=spot.x===p.x&&spot.z===p.z&&f.x===p.x+dx&&f.z===p.z+dz;
    const home=spot.to[0]===p.x&&spot.to[1]===p.z&&f.x===p.x-dx&&f.z===p.z-dz;
    if(!home&&!here)continue;
    const to:[number,number]=home?[spot.x,spot.z]:spot.to;
    if(!g.walker.fits(g.layer,to[0]+.5,to[1]+.5))continue;
    add('gate','return:perch',home?'Glide back to':'Glide to',home?'the Terraces':'Observatory Hill',()=>launch(g,'perch','glide',to,home));
    return;
  }
  const alongShore=launches.some(o=>o.z===p.z&&o.x===p.x&&f.x===p.x&&f.z===p.z+1);
  const market=roofRise(p.x,p.z)||roofRise(f.x,f.z);
  const trip=alongShore?pier:market?rooftop(g):sim.moves.tripFrom([p.x,p.z],[f.x,f.z],(a,b)=>g.walker.walkable(g.layer,a,b));
  if(!trip||trip.move==='prune')return;
  const kind=trip.move;
  const land=g.walker.fits(g.layer,trip.to[0]+.5,trip.to[1]+.5);
  add('gate','trip:'+trip.id,trip.verb,trip.name,()=>{
    if(sim.moves.takeTrip(trip))launch(g,trip.id,kind,trip.to,trip.back);
  },{refused:sim.moves.tripProblem(trip)??(land?undefined:'The landing is blocked. Clear a space to come back here.')});
}

export function hedges(g:Session){
  return REGIONS.filter(r=>r.gate.kind==='hedge').map(({gate})=>{
    const share=g.sim.gates.aliveShare(gate),target=gate.needs.alive!;
    return {id:gate.id,share,target,ready:!g.sim.gates.problem(gate)};
  });
}

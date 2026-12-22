import { GROUND } from '../../src/core/GameState';
import { REGIONS } from '../../src/data/oldcity';
import { faceDir, SPIRE_TOWERS, liftDoor, ROOF_TOWER as glass, TOWER_ROOF_ID as roof, towerAt } from '../../src/data/spireTowers';
import type { Offer } from './interact';
import type { Point, Session } from './session';

const door=liftDoor(glass);
const car={x:door.x+.47,z:door.z};
const street={x:door.x+1.5,z:door.z+.5};
export const landing={x:glass.w-.5,z:glass.d/2+.5};
const span=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const world=(p:Point,upstairs:boolean)=>upstairs?{x:glass.x+p.x,z:glass.z+p.z}:{x:p.x,z:p.z};

// The two cells under each projecting lift are solid even when its
// cabin is overhead. Use the same mask for walking, gardening and building.
const shafts=new Map(SPIRE_TOWERS.flatMap(t=>{
  const p=liftDoor(t),f=faceDir(t);
  return [-1,1].map(i=>{
    const x=Math.floor(p.x+f.x*.5+f.z*i*.5);
    const z=Math.floor(p.z+f.z*.5+f.x*i*.5);
    return [x+','+z,t] as const;
  });
}));
export function shaftAt(x:number,z:number) {
  if(x>-37||x< -69||z>-46||z< -73)return;
  return shafts.get(x+','+z);
}

export function towerState(g:Session) {
  const s=g.sim,skipped=s.grid.layer(GROUND)?.towerSkip??[];
  const step=s.keepers.step('atlas');
  return {id:roof,x:glass.x,z:glass.z,running:s.landmarks.has('lifts'),open:s.grid.isPlayable(roof),
    planted:step==='landmark'||step==='settled',skipped};
}

function safe(g:Session,id:string,p:Point){
  const q={x:p.x,z:p.z,roofId:id,facing:0};
  if(!g.walker.settle(q,10))return;
  return {x:q.x,z:q.z};
}

function ride(g:Session,back:boolean) {
  const start=back?landing:street;
  const goal=back?street:landing;
  const entry=safe(g,g.layer,start);
  const dest=back?GROUND:roof;
  const end=safe(g,dest,goal);
  if(!entry||!end){g.say('The lift needs a clear space to open onto.');return;}
  const route=g.walker.path(g.layer,g.p.x,g.p.z,
    (x,z)=>x===Math.floor(entry.x)&&z===Math.floor(entry.z),entry);
  if(!route||route.length>24){
    g.say('I can’t reach the lift from here. The doors face the square.');return;
  }
  // Follow the actual path around the tower if the player called
  // from a side wall. Board at the door, never through the building.
  const gate={x:back?door.x-.381:door.x+1.154,z:door.z};
  const way=[world(g.p,back),...route.map(p=>world(p,back)),gate,car];
  let distance=0;
  const ramp=way.map((p,i)=>{
    if(i)distance+=span(p,way[i-1]);
    return {...p,distance};
  });
  const exit=world(end,!back);
  const board=.296+distance/2.94, ride=3.93, leave=.233+span(exit,car)/2.42;
  g.journey={id:'glass',kind:'lift',x:g.p.x,z:g.p.z,dx:0,dz:0,arc:0,back,u:0,seconds:board+ride+leave,
    lift:{ramp,board,ride,leave,end,exit,dest}};
  if(back&&g.pin?.roofId===GROUND)g.trail=undefined;
  else g.resetTrail();
  g.signal('trip',{kind:'lift',id:'glass'});
  g.sprintToggle=g.fast=false;
}

export function liftOffer(g:Session,add:Offer) {
  const f=g.front,s=g.sim;
  if(g.ground){
    const building=towerAt(f.x,f.z)??shaftAt(f.x,f.z);
    if(!building?.roof||s.grid.layer(GROUND)?.towerSkip?.includes(building.id))return false;
    const ready=s.grid.isPlayable(roof);
    add('gate','lift:glass','Ride up','to the rooftop',()=>ride(g,false),
      ready?{hint:'Glass Tower'}:{refused:'Help Atlas wake the Solar Spire to bring the lifts back.'});
    return true;
  }
  if(g.layer===roof&&!s.grid.inBounds(roof,f.x,f.z)){
    add('gate','lift:down','Ride down','to Spire Square',()=>ride(g,true));
    return true;
  }
  return false;
}

export function arriveByLift(g:Session) {
  const {end,dest}=g.journey!.lift!;
  g.journey=undefined;
  const resume=dest===GROUND&&g.pin?.roofId===GROUND?g.pin:undefined;
  g.changeLayer(dest,end.x,end.z,dest===roof?-Math.PI/2:Math.PI/2);
  if(resume)g.pin=resume;
  g.natureDue=g.local;
  g.refresh=true;
}

export function travelStops(g:Session) {
  const sim=g.sim;
  const stops:{id:string;name:string;x:number;z:number}[]=[];
  if(!g.ground&&g.layer!==roof||g.resting||g.journey)return stops;
  for(const r of REGIONS){
    if(sim.areas.fog(r.id)!=='cleared')continue;
    const m=sim.areas.landmark(r.id);
    if(m)stops.push({id:r.id,name:r.landmark.name,x:m.x+m.size/2,z:m.z+m.size/2});
  }
  if(g.layer!==roof&&sim.grid.isPlayable(roof))
    stops.push({id:roof,name:'Glass Tower roof',x:glass.x+glass.w/2,z:glass.z+glass.d/2});
  return stops;
}

export function travel(g:Session,id:string) {
  const dest=travelStops(g).find(p=>p.id===id);
  if(!dest){g.say('This stop isn’t open yet.');return;}
  const m=id===roof?undefined:g.sim.areas.landmark(id);
  const layer=id===roof?roof:GROUND;
  const p=safe(g,layer,m?{x:m.x+m.size/2,z:m.z+m.size+.6}:{x:glass.w/2,z:glass.d/2});
  if(!p){g.say('I need an open tile to land on.');return;}
  g.changeLayer(layer,p.x,p.z,id===roof?Math.PI/2:Math.PI);
  g.natureDue=g.local;
  g.refresh=true;
  g.signal('arrival',{name:dest.name});
}

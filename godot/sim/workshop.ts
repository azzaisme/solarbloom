import { shaftAt } from './spire';
import { Session, button, section, title, type Row, type Input, type Point } from './session';
import { buildItems, buildTabs, buildItem, kindGroups, levelItems, costWords, hasGroups, type MenuGroup, type BuildItem, type BuildTabId } from '../../src/ui/BuildCatalog';
import { decorType, furnitureType, edgingTool, laidOf, laidTool, machineTool, type Tool } from '../../src/ui/Hud';
import { dragsAsRun } from '../../src/app/BuildDrag';
import { dragCells, rowDirs } from '../../src/core/BuildShape';
import { edgeNear, dragEdges, cornerNear, type Edge } from '../../src/gameplay/Edging';
import { furnitureAt } from '../../src/data/oldcity';
import { DECOR_OPTION, DECOR_GEN, decorSize, decorAnchor } from '../../src/data/cozy';
import { MACHINES, machineName } from '../../src/data/machines';
import { LIGHT } from '../../src/data/lights';
import { isWallPiece, WALL_PIECE } from '../../src/data/wallDecor';
import { aimWallFacing, nearestWallSide, curtainSlot, pieceOver, type WallSlot } from '../../src/core/WallDecor';
import type { TileData, MachineData } from '../../src/core/types';

import { GROUND } from '../../src/core/GameState';
import { rampAt } from '../../src/core/Height';

// A landing can be a single row between two flights. Preserve at least one
// exit for every flight, including when placing a multi-cell machine.
export function obstruction(g:Session,x:number,z:number,w:number,d=w){
  if(g.layer!==GROUND)return;
  const a=g.walker;
  const gen=g.sim.areas.map.gen;
  const inside=(i:number,j:number)=>i>=x&&i<x+w&&j>=z&&j<z+d;
  for(let i=x;i<x+w;i++)for(let j=z;j<z+d;j++){
    if(a.solid?.(GROUND,i,j))return 'Leave room for the garden here.';
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
      if(inside(i+dx,j+dz)||!g.tile({x:i+dx,z:j+dz})?.ramp)continue;
      const steps=rampAt(i+dx,j+dz,gen);
      if(!steps||!a.stepOk(GROUND,i,j,i+dx,j+dz))continue;
      const open=(side:number)=>{
        for(let n=side;;n+=side){
          const u=i+n*dz,v=j+n*dx;
          if(rampAt(u+dx,v+dz,gen)?.key!==steps.key)return false;
          if(!inside(u,v)&&a.walkable(GROUND,u,v)&&a.stepOk(GROUND,u,v,u+dx,v+dz))return true;
        }
      };
      if(!open(-1)&&!open(1))return 'Keep a way on and off the steps.';
    }
  }
}

const TOO_FAR='Come a little closer.';
const EMPTY='There’s nothing to pick up here.';
const NONE='That sits beyond the edge of the garden.';
function affordable(i:BuildItem){
  return Math.min(...i.cost.filter(c=>c.need>0).map(c=>Math.floor(c.have/c.need)));
}

export function buildBook(g:Session,tab?:BuildTabId,group?:MenuGroup,replace=false){
  g.gifts.check(true);
  const list=buildItems(g.sim,g.sim.house.isInside(g.layer));
  const rows:Row[]=[];
  const tabs=buildTabs(list);
  const entry=(it:BuildItem)=>{
    const own=affordable(it);
    const price=it.cost.map(costWords).join('   ·   ');
    const plan=g.gifts.plans.find(p=>p.tool===it.tool);
    const facts=[plan?'From '+plan.from+'. '+plan.note:it.line,it.keeper,price].filter(Boolean).join('  ');
    return button(it.name,facts,()=>equip(g,it.tool),it.locked?it.lockText??'Still locked':undefined,
      {badge:it.locked?'':g.gifts.fresh(it.tool)?'New':Number.isFinite(own)?'× '+own:'',icon:it.tool});
  };
  let name='Build';
  if(!tab){
    const gifts=g.gifts.plans.map(p=>list.find(i=>i.tool===p.tool)).filter((i):i is BuildItem=>!!i&&!i.locked).reverse();
    const known=new Set<string>(gifts.map(i=>i.tool));
    const fresh=gifts.filter(i=>g.gifts.fresh(i.tool));
    if(fresh.length){
      rows.push(section('Something for you'));
      rows.push(...fresh.slice(0,2).map(entry));
    }
    if(gifts.length)rows.push(button('Gifts from the island','See who left each piece and put it in Bloombot’s hands.',
      ()=>g.show({id:'presents',name:'Gifts from the island',info:'Place as many as you like. Each gift stays with this garden.',rows:gifts.map(entry)}),
      undefined,{badge:fresh.length?fresh.length+' new':String(gifts.length)}));
    const history=g.recentTools.filter(t=>!known.has(t)).slice(0,3);
    if(history.length)rows.push(section('Last used'));
    for(const recent of history){
      const it=list.find(i=>i.tool===recent);
      if(it){
        rows.push(entry(it));
      }
    }
    if(rows.length)rows.push(section('Toolbox'));
    for(const t of tabs){
      const all=list.filter(i=>i.tab===t.id);
      const ready=all.filter(i=>!i.locked);
      const n=ready.filter(i=>i.affordable).length;
      const sample=(ready.length?ready:all).slice(0,3).map(i=>i.short).join('  ·  ');
      rows.push(button(t.label,sample,()=>buildBook(g,t.id),undefined,{badge:ready.some(i=>g.gifts.fresh(i.tool))?'New':n?n+' ready':ready.length?'Open':'Locked'}));
    }
    rows.push(button('Pick up','Tidy a path, take down a fence or move a decoration',()=>equip(g,'remove')));
  }else if(!group&&hasGroups(tab)){
    name=tabs.find(t=>t.id===tab)?.label??'Build';
    for(const sub of kindGroups(list,tab)){
      const pieces=levelItems(list,tab,sub.id);
      const unlocked=pieces.filter(i=>!i.locked);
      rows.push(button(sub.label,(unlocked.length?unlocked:pieces).slice(0,2).map(i=>i.short).join('  ·  '),
        ()=>buildBook(g,tab,sub.id),undefined,{badge:unlocked.some(i=>g.gifts.fresh(i.tool))?'New':unlocked.length+' / '+pieces.length}));
    }
  }else{
    name=kindGroups(list,tab).find(t=>t.id===group)?.label??tabs.find(t=>t.id===tab)?.label??'Build';
    const items=levelItems(list,tab,group);
    for(const locked of [false,true]){
      const subset=items.filter(i=>!!i.locked===locked);
      if(subset.length&&locked)rows.push(section('Still to discover'));
      for(const it of subset)rows.push(entry(it));
    }
  }
  const siblings=group&&tab?kindGroups(list,tab):tabs;
  const current=group??tab;
  const browse=(forward:boolean)=>{
    if(!siblings.length)return;
    const i=siblings.findIndex(t=>t.id===current);
    const index=i<0?(forward?0:siblings.length-1):(i+(forward?1:-1)+siblings.length)%siblings.length;
    if(group&&tab)buildBook(g,tab,kindGroups(list,tab)[index].id,true);
    else buildBook(g,tabs[index].id,undefined,!!tab);
  };
  g.show({id:'build',name,browse,tab:current,tabs:siblings.map(t=>t.label),info:tab?'The number beside each piece is how many you can make.':'Choose what to put in Bloombot’s hands.',rows},replace);
}

export function equip(g:Session,tool:Tool,rot=0){
  const it=tool==='remove'||furnitureType(tool)?undefined:buildItem(g.sim,tool);
  if(it?.locked){g.say(it.lockText??'Still locked.');return;}
  if(!it&&tool!=='remove'&&!furnitureType(tool))return;
  const fk=furnitureType(tool);
  if(fk&&!g.sim.house.isInside(g.layer))return;
  g.build={tool,rot};
  if(it)g.recentTools=[tool,...g.recentTools.filter(id=>id!==tool)].slice(0,6);
  g.close();
  g.signal('tool',{id:tool,name:it?.name??(fk?title(fk):'Pick up'),rot,
    rotatable:!!decorType(tool)||!!fk||!!edgingTool(tool)||laidTool(tool),
    drag:dragsAsRun(tool,rot),edge:!!edgingTool(tool),cost:it?.cost??[]});
}

function reach(g:Session,x:number,z:number,w=1,d=w){
  return Math.hypot(g.p.x-x-w*.5,g.p.z-z-d*.5)<=DECOR_GEN.reach+(Math.max(w,d)-1)*.5;
}
function edgePoint(e:Edge){
  return {x:e.x+(e.dir==='h'?.5:0),z:e.z+(e.dir==='v'?.5:0)};
}
function wall(g:Session,p:Point,kind:string|undefined,rot:number):WallSlot|undefined{
  if(!g.sim.house.isInside(g.layer))return;
  const room=g.cozy.wallRoom();
  // Wall keys are in tile coordinates. A floating point ray can point
  // diagonally at an invalid half-tile, especially near east and west.
  const dx=Math.sin(g.p.facing), dz=Math.cos(g.p.facing), eastWest=Math.abs(dx)>Math.abs(dz);
  const face=nearestWallSide(room,p.x,p.z,.823)??aimWallFacing(room,Math.floor(g.p.x),Math.floor(g.p.z),
    eastWest?Math.sign(dx):0,eastWest?0:Math.sign(dz),DECOR_GEN.reach);
  if(!face)return;
  const slot={...face,roofId:g.layer,high:rot%2===1};
  return kind&&WALL_PIECE[kind].window?curtainSlot(room,slot):slot;
}

type Plan={x:number;z:number;w:number;d:number;reason?:string;info?:string;edge?:Edge;slot?:WallSlot;end?:Point;item?:string;wire?:boolean;run?:()=>string|void};
function removal(g:Session,t:TileData,p:Point,rot:number):Plan{
  const {sim:s,cozy}=g;
  const {x,z,roofId}=t;
  const part:Plan={x,z,w:1,d:1};
  const m=s.occupant(t);
  const d=cozy.decorOf(t.occupantId);
  const lamp=s.lights.onPole(m);
  const wire=!t.occupantId?s.wires.near(roofId,p.x,p.z,.26):undefined;
  const e=edgeNear(p.x,p.z);
  const edge=s.edging.get(e);
  const slot=wall(g,p,undefined,rot);
  const hanging=slot&&(pieceOver(cozy.wallRoom(),cozy.wallPieces(),slot)??pieceOver(cozy.wallRoom(),cozy.wallPieces(),{...slot,high:!slot.high}));
  if(g.ground&&!d&&!t.occupantId&&s.water.pipes.has(x,z))return {...part,info:'Lift pipe',run:()=>{s.water.pipes.lift(x,z);}};
  if(wire)return {...part,info:'Take down wire',run:()=>{s.wires.remove(wire);}};
  if(g.ground&&edge)return {...part,edge:e,info:'Lift edging',run:()=>{s.edging.lift(e);}};
  if(lamp)return {...part,info:'Take down lights',run:()=>s.lights.unhang(m)};
  if(d)return {...part,info:'Pick up '+title(d.kind),run:()=>{cozy.removeDecor(roofId,x,z);}};
  if(hanging)return {...part,slot,info:'Take down wall piece',run:()=>{cozy.takeDown(hanging.key);}};
  if(m&&!m.starter&&m.type!=='core')return {...part,x:m.x,z:m.z,w:m.size,d:m.size,info:'Dismantle '+machineName(m),run:()=>s.build.remove(m.id)?undefined:'Couldn’t lift this yet.'};
  if(g.ground&&!t.occupantId&&t.laid)return {...part,info:'Lift '+title(t.laid),run:()=>{s.paths.lift(x,z);}};
  if(m)return {...part,reason:'This belongs to the island.'};
  const fixed=s.house.isInside(roofId)?s.house.furnitureAt(x,z):undefined;
  if(fixed&&s.house.movable(fixed))return {...part,info:'Move '+title(fixed.id),run:()=>equip(g,'furniture:'+fixed.id as Tool,fixed.rot)};
  return {...part,reason:EMPTY};
}
function wire(g:Session,m:MachineData|undefined,q:Plan):Plan{
  const {sim:s}=g;
  const a=g.s.machines.find(i=>i.id===g.build!.from);
  if(!s.wires.wireable(m))return {...q,reason:a?'Aim for another power connection.':'Choose a source, a battery, a pole or a consumer.'};
  const end=a?{x:a.x+a.size*.5,z:a.z+a.size*.5}:undefined;
  const here={...q,x:m.x,z:m.z,w:m.size,d:m.size,end,wire:true};
  if(!a||a.id===m.id)return {...here,info:a?'Put this end away':'Start from '+machineName(m),run:()=>{g.build!.from=a?undefined:m.id;}};
  return {...here,reason:s.wires.problem(a,m),info:(s.wires.between(a.id,m.id)?'Take down':'Connect')+'  ·  '+s.wires.distance(a,m).toFixed(1)+' tiles',
    run:()=>{const r=s.wires.connect(a,m);if('problem'in r)return r.problem;g.build!.from=undefined;}};
}
function planCell(g:Session,tool:Tool,p:Point,rot:number,dir:'x'|'z',edge?:Edge):Plan{
  const {sim:s,layer}=g;
  const x=Math.floor(p.x),z=Math.floor(p.z);
  const t=s.grid.inBounds(layer,x,z)?s.grid.get(layer,x,z):undefined;
  const q={x,z,w:1,d:1};
  if(!t)return {...q,reason:NONE};
  if(!reach(g,x,z)&&!machineTool(tool)&&!decorType(tool))return {...q,reason:TOO_FAR};
  if(s.grid.roof(layer)?.preview)return {...q,reason:'Open this roof first.'};
  if(tool==='remove')return removal(g,t,p,rot);
  if(tool==='wire')return wire(g,s.occupant(t),q);
  if(tool==='pipe')return {...q,reason:s.water.pipes.layProblem(layer,x,z),run:()=>{s.water.pipes.lay(layer,x,z);}};
  if(laidTool(tool)){
    const what=laidOf(tool);
    return {...q,reason:s.paths.layProblem(what,layer,x,z),run:()=>{s.paths.lay(what,layer,x,z,dir);}};
  }
  const border=edgingTool(tool);
  if(border){
    const e=edge??edgeNear(p.x,p.z,g.p);
    const c=edgePoint(e);
    const problem=s.edging.layProblem(border.mat,border.h,layer,e);
    return {...q,edge:e,reason:!reach(g,c.x,c.z,0)?TOO_FAR:problem==='skip'?'Already in place.':problem,run:()=>{s.edging.lay(border.mat,border.h,layer,e);}};
  }
  if(machineTool(tool)){
    const a=s.build.anchorFor(tool,p.x,p.z);
    const n=MACHINES[tool].size;
    const result=s.build.check(tool,layer,a.x,a.z);
    return {...a,w:n,d:n,reason:!reach(g,a.x,a.z,n)?TOO_FAR:g.cozy.plotUnder(layer,a.x,a.z,n)?'A garden plot is in the way.':result.reason??obstruction(g,a.x,a.z,n),
      run:()=>s.build.place(tool,layer,a.x,a.z)?undefined:'This spot is occupied.'};
  }
  const kind=decorType(tool);
  const f=furnitureType(tool);
  if(f){
    const item=s.house.furniture().find(k=>k.id===f);
    if(!item)return {...q,reason:'This piece is no longer in the room.'};
    const {w,d}=furnitureAt(item,x,z,rot);
    return {...q,w,d,reason:s.house.placeProblem(f,x,z,rot,g.here),run:()=>s.house.move(f,x,z,rot,g.here)};
  }
  if(!kind)return {...q,reason:EMPTY};
  const decor=g.cozy.decorOf(t.occupantId);
  if(!reach(g,x,z))return {...q,reason:TOO_FAR};
  if(decor)return {...q,info:'Move '+title(decor.kind),run:()=>{
    const held=g.cozy.removeDecor(layer,x,z);
    if(held)equip(g,'decor:'+held.kind as Tool,held.rot);
  }};
  if(LIGHT[kind]?.line)return {...q,reason:s.lights.canHang(kind,layer,x,z),run:()=>s.lights.hang(kind,layer,x,z)};
  if(isWallPiece(kind)){
    const slot=wall(g,p,kind,rot);
    if(!slot)return {...q,reason:'Stand by the wall where this should hang.'};
    return {...q,slot,reason:g.cozy.canHang(kind,slot),run:()=>{
      if(WALL_PIECE[kind].photo){g.mount=slot;g.signal('frame',{kind,slot});return;}
      return g.cozy.hang(kind,slot);
    }};
  }
  const [ax,az]=decorAnchor(kind,rot,x,z,g.p);
  const [w,d]=decorSize(kind,rot);
  return {x:ax,z:az,w,d,reason:g.cozy.canDecorate(kind,layer,ax,az,rot)??(DECOR_OPTION[kind]?.solid===false?undefined:obstruction(g,ax,az,w,d)),run:()=>g.cozy.placeDecor(kind,rot,layer,ax,az)};
}

export function workshop(g:Session,r:Input){
  if(r.op==='build'){buildBook(g);return;}
  if(r.op==='putAway'){g.build=undefined;return;}
  if(r.op==='remove'){equip(g,'remove');return;}
  const build=g.build;
  if(!build)return;
  const tool=build.tool;
  if(r.op==='cycle'){
    const list=buildItems(g.sim,g.sim.house.isInside(g.layer)).filter(i=>!i.locked&&i.tab===buildItem(g.sim,tool)?.tab);
    if(!list.length)return;
    equip(g,list[(list.findIndex(i=>i.tool===tool)+list.length+(r.on?1:-1))%list.length].tool);
    return;
  }
  const p={x:r.x??g.front.x+.5,z:r.z??g.front.z+.5};
  const rot=build.rot=((Math.floor(r.turn??build.rot)%4)+4)%4;
  const item=buildItem(g.sim,tool);
  const drag=dragsAsRun(tool,rot);
  const from=drag?r.extent:undefined;
  const shape=r.on?'fill':'line';
  const at=(point:Point)=>({x:Math.floor(point.x),z:Math.floor(point.z)});
  const raw=from?dragCells(shape,at(from),at(p)):[at(p)];
  const dirs=rowDirs(shape,raw);
  const edges=edgingTool(tool)&&from?dragEdges(shape,cornerNear(from.x,from.z),cornerNear(p.x,p.z)):[];
  const inputs=edges.length?edges.map(edgePoint):raw.map(c=>from?{x:c.x+.5,z:c.z+.5}:p);
  const points:Plan[]=[];
  let done=0,obstacle:string|undefined;
  const n=item&&!edgingTool(tool)&&!item.affordable?0:item?affordable(item):Infinity;
  let available=n;
  for(let i=0;i<inputs.length;i++){
    const a=inputs[i];
    const plan=planCell(g,tool,a,rot,inputs.length===1?(rot%2?'z':'x'):dirs[i],edges[i]);
    if(g.ground&&tool!=='remove'&&plan.run&&!plan.reason){
      for(let x=plan.x;x<plan.x+plan.w;x++)for(let z=plan.z;z<plan.z+plan.d;z++){
        const tower=shaftAt(x,z);
        if(tower&&!g.sim.grid.layer(g.layer)?.towerSkip?.includes(tower.id))plan.reason='Keep the lift doors clear.';
      }
    }
    if(!plan.reason&&available<1&&item?.cost.length&&!edgingTool(tool)&&!plan.info){
      plan.reason='Need more '+item.cost.filter(c=>c.need>0&&(c.have/c.need)<done+1).map(c=>c.name).join(' and ')+'.';
    }
    if(!plan.reason&&plan.run){
      if(r.op==='place'){
        const why=plan.run();
        if(why)plan.reason=why;
      }
      if(!plan.reason){done++;available--;}
    }
    if(plan.reason&&!obstacle)obstacle=plan.reason;
    points.push(plan);
    if(g.build!==build)break;
  }
  if(r.op==='preview'){
    const first=points[0];
    const summary=points.length>1?done+' of '+points.length+' ready':first.reason??first.info;
    g.preview={points,done,reason:obstacle,summary,tool,rot,stock:Number.isFinite(n)?n:undefined,
      price:item?.cost.map(c=>({...c,total:Math.max(1,points.length)*c.need}))??[],drag};
    return;
  }
  if(!done){g.say(obstacle??EMPTY);return;}
  if(g.native?.id==='frame')return;
  // Picking up a different piece swaps the tool without placing this one.
  if(build===g.build)g.gifts.placed(tool);
  g.refreshWorld=true;
  const placed=points.filter(p=>!p.reason);
  g.bus.fifo.push({kind:'bot.built',body:{tool,points:placed}});
  if(g.native||build!==g.build)return;
  if(machineTool(tool)||furnitureType(tool)){
    g.build=undefined;
    g.signal('stowed');
  }
  if(points.length>1)g.say(done+' placed.'+(obstacle?'  '+obstacle:''));
  else if(tool==='wire')g.say(build.from?'Now choose the other end.':'Wire put away.');
  else if(tool==='remove')g.say('Back in the pack.');
  else if(item)g.say(item.name+' in place.',1.72);
}

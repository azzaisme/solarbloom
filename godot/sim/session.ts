import { IslandWalker, fly, type Journey } from './journeys';
import { tending } from './tending';
import { Story } from './story';
import type { MaterialCost } from '../../src/data/salvage';
import { REST } from '../../src/data/rest';
import { Sim } from '../../src/gameplay/Sim';
import { Walker, BOT, spawnPose, type BotPose } from '../../src/gameplay/Walker';
import { TurnBack } from '../../src/gameplay/TurnBack';
import { Gifts } from './gifts';
import { Cozy } from '../../src/gameplay/Cozy';
import { CHARGE } from '../../src/data/charge';
import { RESEARCH } from '../../src/data/research';
import { TUNING } from '../../src/data/tuning';
import { newGarden } from '../../src/app/NewGarden';
import { EventBus, type GameEvents } from '../../src/app/EventBus';
import { SaveService } from '../../src/app/SaveService';
import { GROUND } from '../../src/core/GameState';
import { ISLAND_GEN, regionOfCell } from '../../src/core/OldCityLayout';
import type { GameState, ItemId, TileData } from '../../src/core/types';
import { itemDef } from '../../src/data/items';
import type { Candidate } from '../../src/app/Interact';
import { FIRST_PAGE } from '../../src/data/journal';

export const SEED = 4176460351;
export type Point = {x:number; z:number};
export type Focus = Point & {roofId?:string; label?:string};
export type Row = {
  name: string; info?: string; why?: string; badge?: string; bar?: number;
  run?: () => void; focus?: Focus; icon?: string; section?: boolean;
};
export type Book = {id:string; name:string; info?:string; rows:Row[]; tab?:string; tabs?:string[]; browse?:(forward:boolean)=>void; picture?:string; refresh?:()=>Book; working?:boolean};
export type Action = Candidate & Point & { hint?:string; run:()=>void };
import { Eyes,type Sight } from './whiskers';

export type Input = {
  sight?:Sight;
  op?:string; x?:number; z?:number; seconds?:number; dx?:number; dz?:number; fast?:boolean; held?:number;
  id?:string; name?:string; value?:string; on?:boolean; row?:number; page?:number; save?:string; all?:boolean;
  tool?:string; face?:number; turn?:number; extent?:Point; target?:string; layer?:string;
  mode?:string; keep?:boolean; version?:number;
};

export function title(id:string) {
  const s=id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]+/g,' ');
  return s[0]?.toUpperCase()+s.slice(1);
}
export const itemName=(id:string) => itemDef(id as ItemId)?.name ?? title(id);
export const costs=(cost:MaterialCost | undefined) =>
  Object.entries(cost ?? {}).map(([id,n])=>n+' '+itemName(id)).join('  ·  ');
export const line=(name:string,info?:string,more:Partial<Row>={}):Row=>({name,info,...more});
export const section=(name:string):Row=>({name,section:true});
export const button=(name:string,info:string|undefined,run:()=>void,why?:string,more:Partial<Row>={}):Row=>({name,info,run,why,...more});
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const center=(a:Point)=>({x:a.x+.5,z:a.z+.5});
export const atCell=(a:Point)=>({x:Math.floor(a.x),z:Math.floor(a.z)});
export const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export const secs=(n:number)=> n>=60? Math.floor(n/60)+'m '+Math.floor(n%60)+'s' : Math.max(0,Math.ceil(n))+'s';

export class Feedback extends EventBus {
  readonly fifo: {kind:string; body:unknown}[]=[];
  override emit<K extends keyof GameEvents>(type:K,payload:GameEvents[K]) {
    // Preserve chronology even when a Keeper event fires inside a delivery.
    // Tile events send the id. The client gets the final tile once per frame.
    const body=payload && typeof payload==='object' && 'tile' in payload && payload.tile && typeof payload.tile==='object' ? {...payload,tile:payload.tile.id,x:payload.tile.x,z:payload.tile.z} : payload;
    if(type!=='tile.transition' && type!=='tile.decayChanged') this.fifo.push({kind:type,body});
    super.emit(type,payload);
  }
}

const saves=new SaveService();

export class Session {
  readonly sim:Sim;
  readonly eyes:Eyes;
  readonly story:Story;
  readonly walker:Walker;
  readonly cozy:Cozy;
  readonly gifts:Gifts;
  readonly bus=new Feedback();
  readonly pose:BotPose;
  readonly turn=new TurnBack();
  readonly changes=new Map<string,TileData>();
  readonly stack:Book[]=[];
  readonly list=new Map<string,()=>void>();
  natureDue=-1;
  previous?:Point;
  label='';
  version=0;
  subStep=0;
  stride=0;
  fast=false;
  travelling=0;
  refresh=true;
  local=0;
  moved=0;
  airTime=-1;
  lastReading=-10;
  ageOfLastUpdate=-10;
  sinceAdvice=100;
  hint?:ReturnType<Sim['advisor']['suggest']>;
  pin?:Focus;
  trail?:Point[];
  guideAt?:Point;
  message?:{text:string; seconds:number};
  letter?:{id:string; name:string; text:string; voice?:string};
  native?:{id:string; data:unknown};
  watch?:{x:number;z:number;spacing?:number};
  action?:Action;
  cut?:string;
  journey?:Journey;
  device='keyboard';
  presses=false;
  sprintToggle=false;
  progress=0;
  build?:{tool:import('../../src/ui/Hud').Tool;rot:number;from?:string};
  preview?:unknown;
  developing=false;
  mount?:import('../../src/core/WallDecor').WallSlot;
  refreshWorld=false;
  recentTools:string[]=[];
  constructor(state:GameState=newGarden(SEED)){
    if(state.layers.find(l=>l.id===GROUND)?.gen!==ISLAND_GEN || state.seed!==SEED) throw Error('The island in this file uses a different map.');
    this.sim=new Sim(state,this.bus);
    tending(this);
    this.eyes=new Eyes(this);
    this.walker=new IslandWalker(this.sim);
    this.cozy=new Cozy(this.sim);
    this.gifts=new Gifts(this);
    const p=state.bot;
    this.pose=p&&[p.x,p.z,p.facing].every(Number.isFinite)&&this.sim.grid.layer(p.roofId)
      ? {...p} : spawnPose(this.sim,this.walker);
    this.sim.bot=this.pose;
    this.walker.settle(this.pose);
    this.refreshRegion();
    // The digester normally joins on the first clock tick. Reconnect a
    // saved hopper before drawing its fuel gauge and the feed wires.
    if(state.machines.some(m=>m.type==='bioDigester'))this.sim.compost.tick(0);
    // The same dirty hook that packs saves also wakes changed visuals,
    // including a helper doing its work while Bloombot is elsewhere.
    this.sim.grid.touchListeners.push(t=>this.changes.set(t.id,t));
    this.bus.on('action.failed',({reason})=>this.say(reason));
    this.bus.on('pile.salvaged',()=>this.sinceAdvice=30);
    this.bus.on('fountain.tier',()=>this.sinceAdvice=30);
    this.bus.on('keeper.woke',({keeperId})=>{
      if(keeperId==='tide')this.s.tidePhoto={introPending:true,misses:0};
    });
    this.bus.on('gate.opened',()=>this.sinceAdvice=30);
    this.story=new Story(this);
    this.bus.fifo.length=0;
  }

  static read(text:string):Session{
    const state=saves.deserialize(text);
    if(!state) throw Error('I could not read this garden. The last good copy is still on disk.');
    return new Session(state);
  }

  get s(){ return this.sim.state; }
  get sv(){ return this.sim.state.salvage!; }
  get p(){ return this.pose; }
  get here(){ return atCell(this.pose); }
  get layer(){return this.pose.roofId;}
  get ground(){return this.layer===GROUND;}
  get front(){ return this.walker.front(this.pose); }
  get book(){ return this.stack.at(-1); }
  get focus(){ return this.tile(this.front); }
  get resting(){ return this.sim.rest.sitting; }

  changeLayer(id:string,x:number,z:number,facing=this.pose.facing){
    Object.assign(this.pose,{roofId:id,x,z,facing});
    this.walker.settle(this.pose);
    this.resetTrail();
    this.refreshRegion();
    this.close();
    this.cut='travel';
    this.refreshWorld=true;
  }
  tile(pt:Point){return this.sim.grid.get(this.layer,pt.x,pt.z);}
  refreshRegion(){
    const {x,z}=this.here;
    this.label=this.ground ? regionOfCell(x,z,ISLAND_GEN)?.name ?? 'Fountain Park' : this.sim.grid.layer(this.layer)?.name ?? 'Home';
  }
  save(){
    this.s.bot={...this.pose};
    this.s.rngState=this.sim.rng.state;
    return saves.serialize(this.s);
  }
  header(){
    return {...saves.headerFor(this.s),region:this.label,charge:this.sim.charge.share,pages:this.sim.journal.count().found};
  }
  intro(){
    for(const id of ['intro-panels','intro-world','first-page']) this.sim.storyLog.markPlayed(id);
    this.sim.journal.read(FIRST_PAGE);
    this.sinceAdvice=20;
  }
  resetTrail(){
    this.trail=undefined;
    this.pin=undefined;
    this.guideAt=undefined;
  }
  signal(id:string,data:unknown={}){
    this.native={id,data};
  }
  say(text:string,seconds=3.2){
    if(text) this.message={text,seconds};
  }
  show(page:Book,replace=false){
    if(replace && this.stack.length) this.stack.pop();
    this.stack.push(page);
    this.version++;
  }
  page(render:()=>Book,replace=false){
    this.show({...render(),refresh:render},replace);
  }
  redraw(){
    const render=this.book?.refresh;
    if(render) this.page(render,true);
  }
  back(){
    this.stack.pop();
    this.redraw();
    this.version++;
    this.refresh=true;
  }
  close(){
    this.stack.length=0;
    this.version++;
    this.refresh=true;
  }
  pick(index:number,version:number){
    if(this.version!==version) return;
    const row=this.book?.rows[index];
    if(!row || row.section) return;
    if(row.why) this.say(row.why);
    else {
      row.run?.();
      if(version===this.version) this.redraw();
    }
  }
  packBook(){
    const page=this.book;
    return page && {...page,version:this.version,depth:this.stack.length,
      rows:page.rows.map(({run,...r})=>({...r,button:!!run}))};
  }
  describe(cost:MaterialCost){
    return this.sim.inventory.describe(cost).map(m=>m.name+' '+m.have+'/'+m.need).join('  ·  ');
  }
  walk(dx:number,dz:number,fast:boolean,seconds:number){
    const {walker,pose,sim}=this;
    let mag=Math.hypot(dx,dz);
    if(mag<.014){ mag=0; this.sprintToggle=false; }
    if(mag>1){ dx/=mag; dz/=mag; mag=1; }
    if(this.resting && mag) sim.rest.stand();
    const back=this.turn.tick(seconds);
    this.fast=mag>0 && sim.upgrades.canSprint && !sim.charge.empty && (fast || this.sprintToggle);
    const stride=1+RESEARCH.sprintSpeedPerLevel*sim.research.level('sprint');
    const speed=(this.fast? BOT.sprint*stride : BOT.walk*(sim.charge.empty?CHARGE.lowPowerWalk:1))*(walker.wading(pose)?BOT.wade:1);
    this.moved=0;
    if(back||mag>0){
      if(back){ dx=back.x; dz=back.z; }
      pose.facing=Math.atan2(dx,dz);
      const old=this.here;
      this.moved=walker.move(pose,dx*speed*seconds,dz*speed*seconds);
      if(this.fast && this.moved>.001)
        sim.charge.use('sprint',seconds*(sim.paths.onPath(pose.x,pose.z)?CHARGE.pathSprintShare:1));
      if(this.ground && !back && this.turn.bump(pose.x,pose.z,dx,dz))
        this.say(sim.mainland.opened?'The road is up. There’s still too much fog to cross safely.':'The middle of the causeway has slipped beneath the tide.');
      if(!same(old,this.here)){ this.refreshRegion(); this.refresh=true; }
      this.stride+=this.moved;
    }
    if(!walker.fits(pose.roofId,pose.x,pose.z)) walker.settle(pose);
  }
  step(input:Input) {
    this.eyes.tick(input.sight);
    const dt=Math.min(.3,Math.max(0,input.seconds ?? 0));
    this.local+=dt;
    if(this.journey)fly(this,dt);
    else this.walk(input.dx??0,input.dz??0,!!input.fast,dt);
    this.subStep+=dt*(this.resting&&this.sim.rest.fast?REST.fastTime:1);
    while(this.subStep>=TUNING.simStep-1e-10){
      this.sim.tick();
      this.subStep-=TUNING.simStep;
    }
    this.gifts.check();
    this.sinceAdvice+=dt;
    if(!this.previous||!same(this.previous,this.front)) this.refresh=true;
    this.previous=this.front;
  }
}

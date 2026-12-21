import { liftOffer, shaftAt } from './spire';
import { mechanism } from './regions';
import { visit, prompt } from './keepers';
import { homeOffers, handleRoomPulse } from './home';
import { farmOffers } from './horticulture';
import { fountainFirst, pickTarget, type TargetKind } from '../../src/app/Interact';
import { gateOffer,travelOffer } from './journeys';
import { setPieceAt } from '../../src/core/OldCityLayout';
import { PARK_SET } from '../../src/data/oldcity';
import { GATHER } from '../../src/data/farm';
import { NIGHT_FIND_GIVES } from '../../src/data/time';
import { REST } from '../../src/data/rest';
import { MoveSpots } from '../../src/gameplay/MoveSpots';
import { machineName } from '../../src/data/machines';
import { shareTomato } from './avenues';
import { gauge } from './watershed';
import { starReading } from './discovery';
import { clip,seedHeads } from './tending';
import { TUNING } from '../../src/data/tuning';
import { Session, dist, center, itemName, costs, type Action, type Point, type Input } from './session';
import { inspect } from './devices';
import { table } from './workroom';
import { fountain, page, storage } from './garden';

export type Offer=(kind:TargetKind,id:string,verb:string,name:string,run:()=>void,extra?:Partial<Action>)=>void;

export function candidates(g:Session) {
  const sim=g.sim;
  const f=g.front;
  const {x,z}=f;
  const t=g.focus;
  const list:Action[]=[];
  if(g.journey)return list;
  const add:Offer=(kind,id,verb,name,run,extra={})=>{
    list.push({...f,kind,id,verb,name,distance:dist(center(f),g.p),run,...extra});
  };
  if(g.resting) {
    add('bench','stand','Stand up','',()=>sim.rest.stand());
    return list;
  }
  if(homeOffers(g,add))return list;
  if(liftOffer(g,add))return list;
  g.eyes.offer(add);
  const occ=t?sim.occupant(t):undefined;
  if(g.ground){
    const shot=sim.nightFinds.at(x,z);
    if(shot) {
      const def=NIGHT_FIND_GIVES[shot.kind];
      add('salvage','night:'+shot.id,def.verb,def.name,()=>{
        const n=sim.nightFinds.take(shot.id);
        if(n)g.say('+'+n+' '+itemName(def.material),2.3);
      },{refused:sim.nightFinds.problem(shot.id)});
    }
    const pile=sim.salvage.pileAt(x,z);
    if(pile) {
      const left=sim.salvage.left(pile.id);
      const item=itemName(pile.material);
      add('salvage','pile:'+pile.id,pile.dig?'Dig':'Salvage',pile.model==='crate'?'the crate':item,()=>{
        const take=sim.salvage.salvage(pile.id);
        // Tally's extra unit and the Grove's doubled seeds do not come out of stock.
        const now=sim.salvage.left(pile.id);
        if(take>0) g.say('+'+take+' '+item+(now>0?'   ·   '+now+' left':''),2.24);
      },{hint:item+' × '+left,refused:sim.salvage.problem(pile.id),hold:sim.upgrades.salvageHold});
    }
    const maker=sim.journal.pageAt(x,z);
    if(maker) add('cache','page:'+maker,'Read',sim.journal.found(maker)?'the page again':'the page',()=>page(g,maker));
    const hidden=sim.buried.known(x,z);
    if(hidden) add('cache','dig:'+hidden.id,'Dig up',itemName(hidden.material),()=>{
      const n=sim.buried.dig(x,z);
      if(n)g.say('+'+n+' '+itemName(hidden.material));
      else g.say('No room to carry that. It’ll keep here.');
    },{hold:sim.upgrades.salvageHold});
    const piece=setPieceAt(x,z);
    if(piece?.kind==='lookout') add('gate','look:'+piece.id,'Look out','over the island',()=>{
      sim.salvage.see('lookout:'+piece.id);
      g.signal('vista',{x:x+.5,z:z+.5,region:piece.id.replace(/^l-/,'')});
    });
    if(piece?.kind==='works' && sim.areas.fog(piece.works.region)!=='hidden'){
      const w=piece.works;
      add('gate','works:'+w.region,'Inspect',w.name,()=>mechanism(g,w.region),{hint:sim.works.running(w.region)?w.done:w.needs});
    }
    const gate=gateOffer(g,add);
    const vault=sim.moves.vaultAt(x,z);
    if(vault)add('gate','vault:'+vault.id,'Pry open','the vault',()=>{
      const loot=sim.moves.openVault(vault.id);
      if(loot)g.say(MoveSpots.words(loot));
    },{refused:sim.moves.vaultProblem(vault),hold:sim.upgrades.vaultHold});
    const stash=sim.moves.stashAt(x,z);
    if(stash)add('cache','stash:'+stash.id,'Open','the stash',()=>{
      const loot=sim.moves.openStash(stash.id);
      if(loot)g.say(MoveSpots.words(loot));
    });
    if(t?.prop==='post'||t?.prop==='drain'){
      const sea=t.prop==='post';
      const region=sea?'saltwind':'cistern';
      if(sim.areas.map.areaOfCell(x,z)===region&&sim.areas.fog(region)!=='hidden')
        add('landmark','gauge:'+region,'Read',sea?'the tide gauge':'the cistern gauge',()=>gauge(g,sea));
    }
    if(t?.prop==='bollard'&&sim.areas.map.areaOfCell(x,z).startsWith('bs_')){
      const [doorX,doorZ]=PARK_SET.shed.door;
      const name=sim.house.hasInside()?'your front door':'the potting shed';
      add('landmark','homing','Find the way to',name,()=>{
        g.signal('waypoint',{x:doorX,z:doorZ,name,homing:[x,z]});
      },{hint:'The little bird always points home.'});
    }
    if(t?.prop==='bollard'&&sim.areas.map.areaOfCell(x,z)==='observatory'){
      const lens=starReading(g);
      if(lens.target){
        const box=lens.target;
        add('landmark','vega:'+box.id,'Follow','the brass arrow',()=>{
          g.signal('waypoint',{x:box.x,z:box.z,name:'Buried box'});
        },{hint:'Show the trail to a buried box.'});
      }
    }
    const box=sim.moves.boxAt(x,z);
    if(box)add('cache','box:'+box.id,'Dig up','the buried box',()=>{
      const items=sim.moves.digBox(box.id);
      if(items)g.say('A buried box! '+items.join('  ·  '));
    },{hold:sim.upgrades.salvageHold});
    if(!gate)travelOffer(g,add);
    const tag=sim.fountain.near();
    if(tag) {
      const m=tag.machine;
      const first=!sim.fountain.tier&&!sim.journal.noteFound('fountain');
      add('landmark','fountain:'+m.id,first?'Read':sim.fountain.canGive()?'Bring supplies to':'Inspect',first?'the fountain tag':'the fountain',()=>{
        g.p.facing=Math.atan2(m.x+m.size/2-g.p.x,m.z+m.size/2-g.p.z);
        if(first)page(g,'fountain',true);
        else fountain(g);
      },{distance:tag.distance,x:m.x,z:m.z});
    }
    const bench=sim.rest.benchAt(x,z);
    if(bench) {
      const ready=sim.rest.usable(bench);
      add('bench',bench.id,ready?'Sit':'Mend','the bench',()=>{
        if(ready)sim.rest.sitOnBench(bench);
        else g.say(sim.rest.mend(bench)??'Good as new. Take a seat.');
      },{hint:ready?'Rest and watch the wildlife':costs(REST.mendCost)});
    }
    if(sim.bench.isAt(g.layer,x,z)&&!sim.journal.noteFound('workbench'))
      add('machine','note:bench','Read','the workshop note',()=>page(g,'workbench',true));
    else if(sim.bench.isAt(g.layer,x,z))
      add('machine','bench:craft','Use','the workbench',()=>table(g));
    const k=sim.keepers.at(x,z);
    if(k&&sim.keepers.visible(k.id)) {
      const {verb,name,hint}=prompt(g,k.id);
      add('keeper','keeper:'+k.id,verb,name,()=>visit(g,k.id),{hint});
    }
    const lamp=sim.drones.nearSleepingLamp();
    const goal=lamp&&list.some(a=>a.kind==='door')?sim.advisor.suggest()?.action:undefined;
    if(lamp&&(!list.some(a=>a.kind==='door')||(goal?.kind==='focus'&&goal.x===lamp.machine.x&&goal.z===lamp.machine.z))) {
      const m=lamp.machine;
      add('keeper','wake:'+m.id,'Wake','the old drone',()=>{
        if(sim.drones.wakeOld()){g.say('A little whirr. Someone’s coming with you.');g.refreshWorld=true;}
      },{x:m.x,z:m.z,distance:lamp.distance});
    }
    if(occ?.type==='core') {
      const r=sim.landmarks.regionAt(occ.x,occ.z);
      if(r&&sim.areas.fog(r.id)!=='cleared') add('landmark','site:'+r.id,'Wake',r.landmark.name,()=>{
        const done=sim.landmarks.interact(r.id);
        if(done==='gave')g.say('Still to bring   ·   '+costs(sim.keepers.wants(r.keeper)),5.);
        if(done==='woke')g.say(sim.keepers.def(r.keeper).rewardText,6.6);
      },{refused:sim.landmarks.problem(r.id),hint:sim.keepers.step(r.keeper)==='landmark'?costs(sim.keepers.wants(r.keeper)):undefined});
      else if(r&&sim.inventory.nearStore()) add('storage','core:'+r.id,'Open','storage',()=>storage(g));
    }
    if(occ?.type==='chest') add('storage','chest:'+occ.id,'Open','the chest',()=>storage(g));
    if(farmOffers(g,add,occ))return fountainFirst(list,sim.fountain.canGive());
    if(t&&!occ&&sim.gather.canGather(t)) add('salvage','gather:'+t.id,'Gather',shareTomato(sim,t)?'Tomato and greens':seedHeads(t)?'Greens and seeds':'Greens',
      ()=>clip(g,t),{hold:GATHER.holdSeconds,refused:sim.gather.problem(t)});
  }
  if(!g.ground&&occ&&farmOffers(g,add,occ))return list;
  if(occ&&occ.type!=='core'&&occ.type!=='chest'&&!sim.bench.isAt(g.layer,x,z)){
    const breaker=sim.power.isTripped(occ);
    const box=occ.type==='crate';
    add(box?'storage':'machine','machine:'+occ.id,breaker?'Reset':box?'Open':'Inspect',machineName(occ),()=>{
      if(breaker&&sim.power.reset(occ)){g.say('Power restored.');g.refreshWorld=true;return;}
      inspect(g,occ);
    });
  }
  return fountainFirst(list,sim.fountain.canGive());
}

export const currentAction=(g:Session)=>pickTarget(candidates(g));

export function perform(g:Session,input:Input){
  const action=currentAction(g);
  if(!action || (input.id && action.id!==input.id)) {g.say('Face the thing you want to reach.'); return;}
  if(action.refused){g.say(action.refused,4.6);return;}
  if(!g.presses && action.hold && (input.held??0)+.002<action.hold) {
    g.say('Hold {interact} a little longer.');return;
  }
  g.bus.fifo.push({kind:'bot.act',body:{verb:action.verb,id:action.id,x:action.x,z:action.z}});
  action.run();
}

export function reach(g:Session,point?:Point){
  const face=g.front;
  if(!point||!Number.isInteger(point.x)||!Number.isInteger(point.z)||dist(center(point),g.p)>1.87) return face;
  if(!g.sim.grid.inBounds(g.layer,point.x,point.z))return face;
  return point;
}

export function pulse(g:Session,input:Input){
  const a=g.sim;
  const point=reach(g,input.x===undefined||input.z===undefined?undefined:{x:input.x,z:input.z});
  const t=g.tile(point);
  if(!t||g.resting)return;
  const shaft=g.ground&&shaftAt(t.x,t.z);
  if(shaft&&!a.grid.layer(g.layer)?.towerSkip?.includes(shaft.id)){g.say('The lift runs through here.');return;}
  if(handleRoomPulse(g,point.x,point.z))return;
  const who=g.ground?a.keepers.at(t.x,t.z):undefined;
  if(who&&a.keepers.visible(who.id)&&a.keepers.step(who.id)==='settled'){
    a.keepers.chat(who.id);
    return;
  }
  if(!a.restoration.pulseReady()){ g.say('Let the coils settle.',.64);return; }
  const full=(input.held??0)>=TUNING.mega.holdSeconds&&a.restoration.megaReady();
  const cone=full?a.restoration.megaTargets(t):undefined;
  const ok=who&&a.keepers.visible(who.id)?a.keepers.pulse(who.id):a.restoration.playerPulse(t.id,cone);
  if(ok) {
    g.bus.fifo.push({kind:'bot.pulse',body:{x:t.x,z:t.z,mega:full}});
    g.sinceAdvice=20;
  }
}

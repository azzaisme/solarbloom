import { fillBasin } from './watershed';
import { preview } from './wildlife';
import { REGIONS } from '../../src/data/oldcity';
import { SCENES, ATLAS_YARD, FERN_FRAME, FERN_LAWN, GABLE_OVERLOOK, TOCK_FLOWER, TIDE_WATER } from '../../src/data/scenes';
import { MAIN_SCENE_HINTS, ALL_KEEPERS, MAIN_SPOTS } from '../../src/data/scenesMain';
import { MATERIALS } from '../../src/data/salvage';
import { faceDir, liftDoor, ROOF_TOWER } from '../../src/data/spireTowers';
import { SceneRunner, SCENE_NEAR_TILES, sceneBlocker, sceneKeepers, castScene, TEXT_SPEEDS } from '../../src/story/SceneRunner';
import { giftWords, type SceneDef, type Act, type SceneVoice, type LookAt } from '../../src/story/SceneTypes';
import { FOUNTAIN_MID, gatherSpots, nearBy, pickGuide } from '../../src/story/SceneCast';
import { splitPages } from '../../src/story/ScenePages';
import { trActive } from '../../src/gameplay/Transitions';
import { button, dist, type Input, type Point, type Session } from './session';

const spatial=SCENES.filter(s=>s.trigger.on==='near');
const middle=(p:Point)=>({x:p.x+.5,z:p.z+.5});
const centre=(r:Point&{w:number;d:number})=>({x:r.x+r.w*.5,z:r.z+r.d*.5});
const named:Record<string,Point>={
  flower:middle(TOCK_FLOWER),lockWater:middle(TIDE_WATER),overlook:middle(GABLE_OVERLOOK),coldframe:middle(FERN_FRAME),
  bedside:middle({x:FERN_FRAME.x-1,z:FERN_FRAME.z}),frameEast:middle({x:FERN_FRAME.x+1,z:FERN_FRAME.z}),
  lawn:middle(FERN_LAWN),lawnFern:middle({x:FERN_LAWN.fern[0],z:FERN_LAWN.fern[1]}),
  lawnBloombot:middle({x:FERN_LAWN.bloombot[0],z:FERN_LAWN.bloombot[1]}),
  block:middle(ATLAS_YARD.block),kerb:ATLAS_YARD.kerb.seat,kerbFront:middle(ATLAS_YARD.kerb.front),
  bench:{x:ATLAS_YARD.bench.x+.5,z:(ATLAS_YARD.bench.z0+ATLAS_YARD.bench.z1+1)*.5},
  benchAtlas:middle(ATLAS_YARD.bench.atlasFront),benchAtlasSeat:ATLAS_YARD.bench.atlas,
  benchBot:ATLAS_YARD.bench.bot,benchBotFront:middle(ATLAS_YARD.bench.botFront),towers:centre(ROOF_TOWER),
};
const door=liftDoor(ROOF_TOWER),normal=faceDir(ROOF_TOWER);
named.lift={x:door.x+normal.x*.3,z:door.z+normal.z*.3};

const hill=REGIONS.find(r=>r.keeper==='vega')!.patch;
const basinPage=REGIONS.flatMap(r=>r.pages).find(p=>p.id==='p-cistern-1')!;
export function keeperPlaces(g:Session){
  const s=g.sim,log=s.storyLog,k=s.keepers;
  const progress=k.patch('vega');
  return {
    flower:named.flower,coldframe:named.coldframe,yard:ATLAS_YARD,basinPage:middle(basinPage),hill,
    open:log.hasPlayed('patch-tock')||k.isFriend('tock'),
    fruit:log.hasPlayed('patch-fern')||k.isFriend('fern'),
    planters:!['asleep','request1'].includes(k.step('atlas')),dial:log.hasPlayed('friends-atlas')||k.isFriend('atlas'),
    lamps:log.hasPlayed('patch-vega')||(progress.total>0&&progress.restored>=progress.total),
    page:log.hasPlayed('fog-dry-basin')&&!s.journal.found(basinPage.id),
    read:s.journal.found(basinPage.id),
  };
}

function scenery(g:Session,s:SceneDef){
  const id=sceneKeepers(s)[0];
  if(!id)return named;
  const k=g.sim.keepers,p=k.pose(id),r=k.region(id),l=r.landmark,a=r.patch;
  const around:Record<string,Point>={...named,landmark:{x:l.x+1,z:l.z+1},patch:centre(a),
    grass:middle({x:Math.min(a.x+a.w-1,Math.max(a.x,Math.floor(p.x))),z:Math.min(a.z+a.d-1,Math.max(a.z,Math.floor(p.z)))}),
    feet:{x:p.x*.7+g.p.x*.3,z:p.z*.7+g.p.z*.3},street:{x:p.x,z:p.z+3},wires:{x:p.x+3,z:p.z-3}};
  const water=r.ponds?.map(centre).sort((x,y)=>dist(l,x)-dist(l,y))[0];
  if(water)around.pond=water;
  return around;
}
const duration:Record<string,number>={sit:1.42,holdOut:1.5,offerHand:1.42,hug:1.86,turn:1.28,wave:1.12,point:1.12,
  takeHands:1.42,peek:1.29,pat:1.2,holdUp:1.47,lidOff:1.82,spin:2.16,heave:1.63,walkUp:2.47,float:3.07,
  hoverOut:4.36,glideHop:3.6,climbPost:5.11,walkToward:1.93,still:1.16};
function performance(act:Act){
  const gestures=(act.gestures??[]).map(a=>({...a,time:duration[a.name]??.814}));
  const seconds=Math.max(.61,(act.times??1)*.486,gestures.reduce((n,g)=>n+g.time,0));
  const visitor=preview(act);
  // Let the hedgehog reach the broken end, sniff it and turn back.
  const crossing=act.visitor?.kind==='hedgehog'&&act.visitor.perch==='sniff';
  return {gestures,visitor,seconds:Math.max(seconds,crossing?3.87:visitor?.beat==='arrive'?1.99:0),eyes:act.eyes,chirp:act.chirp,times:act.times??1};
}

type Recording=ReturnType<SceneVoice['state']>;
export type StoryInput={command?:string;speed?:keyof typeof TEXT_SPEEDS;voice?:Recording;motion?:boolean;moving?:boolean};
const isAlive=(g:Session,id:string)=>g.sim.keepers.step(id)!=='asleep';

// The same script machine owns choices, replays, later references and save
// state on both platforms. Send just the beats that started this frame.
// No clocks, recording handles, cameras or transforms go into the save.
export class Story {
  readonly runner:SceneRunner;
  private commands:object[]=[];
  private calling=new Set<string>();
  private visiting=new Map<string,string[]>();
  private snapshot:StoryInput={};
  private nextCheck=0;
  private recording?:Recording;
  private recalling=false;
  private watching=false;
  private lastLight=-100;
  constructor(private g:Session){
    const memory=g.sim.storyLog, k=g.sim.keepers, bus=g.bus;
    const command=(kind:string,data:object={})=>this.commands.push({kind,...data});
    const runner=this.runner=new SceneRunner(SCENES,{
      memory:{
        hasPlayed:id=>memory.hasPlayed(id),
        markPlayed:id=>memory.markPlayed(id),
        recordReply:(id,key,reply)=>memory.recordReply(id,key,reply),
        reply:(id,key)=>memory.reply(id,key),
        queue:(id,vars)=>memory.queue(id,vars),
        dequeue:id=>memory.dequeue(id),
        pending:()=>this.nearby(),
      },
      performer:{
        perform:(actor,act)=>{
          const move=performance(act);
          command('act',{actor,...move});
          return move.seconds;
        },
        moving:()=>!!this.snapshot.moving,
        said:(actor,line)=>command('say',{actor,text:line?.text,manner:line?.manner,page:line?.page}),
        hush:()=>command('hush'),
      },
      voice:{
        play:id=>{this.recording={id,at:0,ended:false};command('voice',{id});},
        stop:()=>{if(this.recording)command('stop');this.recording=undefined;},
        state:()=>this.recording,
      },
      fill:(text,vars)=>text.replace(/\{(\w+)\}/g,(token,key)=>vars[key]??token),
      pages:text=>splitPages(text,s=>s.length<=233),
      subtitles:text=>splitPages(text,s=>s.length<=142),
      textSpeed:()=>TEXT_SPEEDS[this.snapshot.speed??'normal']??TEXT_SPEEDS.normal,
      reducedMotion:()=>!!this.snapshot.motion,
      cast:s=>{
        const vars:Record<string,string>={};
        const guide=s.guide&&pickGuide(s.guide,id=>isAlive(g,id),memory.played());
        if(guide)vars.guide=guide;
        return vars;
      },
      blocker:s=>this.gate(s),
      onStart:(s,replay)=>{
        this.watching=!!replay;
        const cast=sceneKeepers(s);
        for(const id of cast)k.holdForScene(id,true);
        const group=s.gather?gatherSpots(s.gather,cast,id=>k.def(id).region,id=>k.def(id)):[];
        const positions=Object.fromEntries(group.map(row=>[row.id,middle(row.stand)]));
        const people=cast.map(id=>{
          const p=positions[id]??k.pose(id);
          return {id,x:p.x,z:p.z,name:k.def(id).name,asleep:s.id==='tide-asleep'};
        });
        const site=typeof s.frame.look==='object'&&'x' in s.frame.look ? middle(s.frame.look) : undefined;
        const recall=s.gather?FOUNTAIN_MID:people[0]??(s.id==='first-page'?middle(MAIN_SPOTS.beachSteps):site);
        command('start',{id:s.id,title:s.title,people,frame:s.frame,spots:scenery(g,s),group:s.gather,replay,recall});
      },
      onShot:shot=>command('shot',{shot}),
      onCue:(cue,_scene,replay)=>command('cue',{cue,replay,...(cue==='basin-fills'?fillBasin(g,!!replay):{})}),
      onEnd:(s,how,vars,replay)=>{
        for(const id of sceneKeepers(s)){
          k.holdForScene(id,false);
          if(this.calling.delete(id))k.comeTo(id,undefined);
        }
        for(const id of this.visiting.get(s.id)??[])k.leave(id);
        this.visiting.delete(s.id);
        const hint=MAIN_SCENE_HINTS[s.id];
        const words=(!replay&&how!=='aborted')?(vars.knack||[hint?.title,hint?.body].filter(Boolean).join(' ')):'';
        if(!replay&&how!=='aborted')g.refreshWorld=true;
        command('end',{id:s.id,how,words,replay,lesson:s.id==='meet-tide'&&!replay&&!!g.s.tidePhoto?.introPending});
        this.watching=false;
      },
    });
    bus.on('keeper.woke',({keeperId:keeper,gift,knack})=>{
      if(keeper==='tide')memory.dequeue('tide-asleep');
      runner.trigger({on:'keeper.woke',keeper},{keeper,gift:giftWords(gift,MATERIALS[gift]?.name),...knack?{knack}:{}});
    });
    bus.on('keeper.step',({keeperId:keeper,step})=>{
      if(step==='landmark')runner.trigger({on:'keeper.patch',keeper},{keeper});
      if(step==='settled')runner.trigger({on:'landmark.woke',keeper},{keeper});
    });
    bus.on('keeper.friend',({keeperId:keeper})=>runner.trigger({on:'keeper.friend',keeper},{keeper}));
    bus.on('fountain.tier',({tier})=>runner.trigger({on:'fountain.step',step:tier}));
    bus.on('journal.page',({id})=>runner.trigger({on:'page.read',page:id}));
    bus.on('area.cleared',()=>this.lastLight=g.local);
  }

  private point(s:SceneDef,where?:LookAt):Point|undefined{
    if(!where)return;
    if(typeof where==='string')return where==='bloombot'?this.g.p:this.g.sim.keepers.pose(where);
    return 'spot' in where?scenery(this.g,s)[where.spot]:middle(where);
  }

  private gate(s:SceneDef){
    const g=this.g,k=g.sim.keepers,b=g.p,t=s.trigger;
    const base=sceneBlocker({panel:!!g.book,building:!!g.build,resting:!!g.resting,indoors:!g.ground});
    if(base)return base;
    if(this.recalling)return;
    if(s.frame.dusk&&!g.sim.clock.dusky())return 'daylight';
    if(t.on==='keeper.patch'&&Array.from(k.patchTiles(t.keeper)).some(tile=>trActive(tile,g.sim.time)))return 'restoring';
    if(t.on==='landmark.woke'&&g.local-this.lastLight<1.4)return 'restoring';
    if(s.gather&&dist(b,FOUNTAIN_MID)>SCENE_NEAR_TILES)return 'far';
    const meet=this.point(s,s.frame.meet);
    if(meet&&dist(meet,b)>12)return 'far';
    for(const id of sceneKeepers(s)){
      if(s.gather){
        if(isAlive(g,id)&&!k.arrived(id))return 'far';
        continue;
      }
      if(!k.visible(id)||k.onTheWay(id))return 'far';
      if(dist(k.pose(id),meet??b)>(meet?2:SCENE_NEAR_TILES))return 'far';
    }
  }

  // Keep distant conversations in the journal queue. Missing a rendezvous
  // (Fern on the lawn, for instance) mustn't prevent a local greeting, or
  // hold the final gathering hostage. Keep each Keeper's dialogue in order.
  private nearby(){
    const g=this.g,records=g.sim.storyLog.pending();
    if(!records.length)return records;
    const here=dist(g.p,FOUNTAIN_MID)<=SCENE_NEAR_TILES;
    const waiting=new Set<string>();
    const eligible=records.filter(row=>{
      const def=this.runner.def(row.id);
      if(!def||g.sim.storyLog.hasPlayed(row.id))return true;
      const scene=castScene(def,row.vars);
      if(scene.gather)return here;
      const ids=sceneKeepers(scene);
      if(ids.some(id=>waiting.has(id)))return false;
      for(const id of ids)waiting.add(id);
      const meet=this.point(scene,scene.frame.meet);
      if(meet&&dist(g.p,meet)>12)return false;
      if(scene.frame.dusk&&!g.sim.clock.dusky())return false;
      return true;
    });
    if(here){
      const group=eligible.find(row=>this.runner.def(row.id)?.gather);
      if(group)return [group];
    }
    return eligible;
  }

  // Called when play is free, with the simulation still walking each
  // Keeper. A greeting has to wait for the walk and for the repair to end.
  private check(){
    const g=this.g,k=g.sim.keepers,m=g.sim.storyLog;
    if(!g.ground||g.book||g.resting||g.build)return;
    const mended=g.sim.gates.isOpen('g-glasshouse');
    if(mended)m.dequeue('broken-bridge');
    for(const s of spatial){
      if(mended&&s.id==='broken-bridge')continue;
      const t=s.trigger;
      if(t.on!=='near'||m.hasPlayed(s.id))continue;
      if(t.keeper&&(!k.visible(t.keeper)||t.asleep&&isAlive(g,t.keeper)))continue;
      const at=t.keeper?k.pose(t.keeper):{x:t.x!+.5,z:t.z!+.5};
      if(nearBy(t,at,g.p))this.runner.trigger(t,t.keeper?{keeper:t.keeper}:{});
    }
    const pending=this.nearby();
    const first=this.runner.def(pending[0]?.id);
    // Give visitors the park to themselves. When the player leaves before
    // everyone arrives, let the group go home and try again on their return.
    for(const [id,guests] of this.visiting){
      if(first?.id===id)continue;
      for(const visitor of guests)k.leave(visitor);
      this.visiting.delete(id);
    }
    for(const id of this.calling){
      if(first&&!first.gather&&sceneKeepers(castScene(first,pending[0].vars)).includes(id))continue;
      this.calling.delete(id);
      k.comeTo(id,undefined);
    }
    for(const w of pending.slice(0,1)){
      const def=this.runner.def(w.id);
      if(!def||m.hasPlayed(w.id))continue;
      const s=castScene(def,w.vars);
      const ids=sceneKeepers(s).filter(id=>isAlive(g,id));
      if(s.gather&&!this.visiting.has(s.id)){
        if(dist(g.p,FOUNTAIN_MID)>SCENE_NEAR_TILES)continue;
        const group=gatherSpots(s.gather,ids,id=>k.def(id).region,id=>k.def(id));
        for(const a of group)k.visit(a.id,a.stand,s.gather==='walkUp'?a.from:a.stand,a.from);
        this.visiting.set(s.id,ids);
      }else if(!s.gather&&this.gate(s)==='far'){
        const meet=this.point(s,s.frame.meet);
        if(meet&&dist(meet,g.p)>12)continue;
        for(const id of ids){
          if(!k.visible(id))continue;
          const side=this.point(s,s.frame.meetKeeper)??(meet&&[
            {x:meet.x+1,z:meet.z},{x:meet.x-1,z:meet.z},{x:meet.x,z:meet.z+1},{x:meet.x,z:meet.z-1},
          ].filter(p=>g.walker.fits(g.layer,p.x,p.z)).sort((a,b)=>dist(a,g.p)-dist(b,g.p))[0]);
          k.comeTo(id,side??{x:g.p.x,z:g.p.z},side ? .4 : undefined);
          this.calling.add(id);
        }
      }
    }
  }

  // Keepers can leave their workbench to meet Bloombot. The visible model,
  // targeting, wandering, tending and the story all read from this pose.
  cast(){
    const k=this.g.sim.keepers;
    return ALL_KEEPERS.map(id=>{
      const p=k.pose(id);
      return {id,x:p.x,z:p.z,facing:p.facing,doing:p.doing,awake:isAlive(this.g,id),visible:k.visible(id)||!!k.arrived(id)};
    });
  }

  library(){
    const g=this.g;
    const rows=g.sim.storyLog.replayable().filter(s=>!s.id.startsWith('intro-')).map(s=>{
      const def=this.runner.def(s.id)!;
      return button(def.title,sceneKeepers(def).filter(id=>id!=='guide').map(id=>g.sim.keepers.def(id).name).join(' · '),
        ()=>{g.close();g.signal('memory',{id:s.id});},g.ground&&!g.resting?undefined:'Stand up outside to watch this.',{badge:'Watch'});
    });
    rows.unshift(button('The crossing','Listen to the maker’s letter.',()=>{g.close();g.signal('replay');}));
    g.show({id:'remember',name:'Island memories',info:'Watch a moment again. Everyone will still remember the choice you made.',rows});
  }

  tick(input:Input&StoryInput){
    const r=this.runner;
    const dt=Math.max(0,Math.min(.25,input.seconds??0));
    this.snapshot=input;
    if(input.voice?.id===this.recording?.id&&input.voice)this.recording=input.voice;
    if(!r.playing){
      if(input.command==='replay'&&input.id){
        const id=input.id,m=this.g.sim.storyLog;
        this.recalling=true;
        const ok=m.hasPlayed(id)&&!id.startsWith('intro-')&&r.replay(id,m.varsOf(id),{anywhere:true});
        this.recalling=false;
        if(!ok)return {active:false,reason:'Stand outside to watch this memory.'};
      }else{
        if(this.nextCheck<=this.g.local||r.waiting&&!this.visiting.size){
          this.nextCheck=this.g.local+.25;
          this.check();
        }
        r.update(0);
      }
    }else{
      switch(input.command){
        case 'advance':r.advance();break;
        case 'choose':r.chooseByKey(input.row??0);break;
        case 'tap':r.choose(input.row??0);break;
        case 'focus':r.focus(input.row??1);break;
        case 'highlight':r.focusOn(input.row??0);break;
        case 'skip':r.skip();break;
        case 'abort':r.abort();break;
        default:r.update(dt);break;
      }
    }
    return {active:r.playing,id:r.scene?.id,replay:this.watching,view:r.view,commands:this.commands.splice(0),
      blocked:r.waitingOn?.blocker};
  }
}

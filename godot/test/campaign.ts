// Play from the jetty on one economy. No debug tools, edited saves,
// grants, or private interaction callbacks. Walking follows actual collision
// tests. Use --quick only when debugging. It coarsens the waits.
import { readFileSync } from 'node:fs';
import { approaches } from './routes';
import { ROLE_INFO } from '../../src/gameplay/DroneRoles';
import { buildItem,buildTabs,buildItems } from '../../src/ui/BuildCatalog';
import { MAINLAND } from '../../src/data/mainland';
import { LAST_PAGE } from '../../src/data/journal';
import { obstruction } from '../sim/workshop';
import { act } from '../sim/main';
import { currentAction } from '../sim/interact';
import { Session, itemName, type Point, type Input } from '../sim/session';
import { filed, shutter } from '../sim/photography';
import { BOT } from '../../src/gameplay/Walker';
import { CHARGE } from '../../src/data/charge';
import { allPiles } from '../../src/core/OldCityLayout';
import { GROUND } from '../../src/core/GameState';
import { REGIONS } from '../../src/data/oldcity';
import { assert, record } from './support';
import type { TileData, ItemId, BuildableType } from '../../src/core/types';

export function campaign(upkeep=process.argv.includes('--upkeep')){
  const mark=upkeep?'maintained-':'earned-';
  const fixed=!process.argv.includes('--quick');
  const resume=process.argv.find(t=>t.startsWith('--from='))?.slice(7);
  let g=resume?Session.read(readFileSync(process.argv[2]+'/'+mark+resume+'.json','utf8')):new Session();
  let s=g.sim;
  const fountain=s.areas.landmark('park')!;
  const piles=allPiles();
  let walked=0,pulses=0,takes=0;
  const scenes=new Set<string>();
  const status=()=>JSON.stringify({time:s.time,p:g.p,action:currentAction(g),page:g.book?.id,msg:g.message,charge:s.charge.share});
  function input(op:string,extra:Input={}){
    act(g,{op,...extra});
  }
  function row(label:string|RegExp){
    const list=g.book?.rows??[];
    const i=list.findIndex(r=>typeof label==='string'?r.name===label:label.test(r.name));
    assert(i>=0,'No '+label+' among '+list.map(r=>r.name)+' '+status());
    assert(!list[i].why, label+' blocked by '+list[i].why);
    input('pick',{row:i,version:g.version});
  }
  function close(){if(g.book)input('close');}
  // The desktop visual tests step every line, including choices and replay.
  // Here the skip control lets us verify which scenes actually trigger.
  function listen(){
    if(g.book||g.journey)return;
    for(let i=0;i<20;i++){
      const result=g.story.tick({seconds:0});
      if(!result.active)return;
      assert(result.id);
      scenes.add(result.id);
      const done=g.story.tick({command:'skip'});
      assert(!done.active,'Could not skip '+result.id);
      if(result.id==='meet-tide'){
        assert(shutter(g,false).draw);
        assert(filed(g,true).committed);
      }
    }
    throw Error('Repeated scene at '+status());
  }
  function pass(seconds:number){
    assert(!g.book,'Clock hidden by '+g.book?.name);
    if(fixed) {
      while(seconds>0.00001){const dt=Math.min(.25,seconds);g.step({seconds:dt});seconds-=dt;}
    } else {
      while(seconds>0.00001){const dt=Math.min(7,seconds);g.local+=dt;s.tick(dt);seconds-=dt;}
    }
    g.bus.fifo.length=0;
    g.changes.clear();
    listen();
  }
  function use(id:string){
    const a=currentAction(g);
    if(a?.id!==id||a.refused)throw Error('Could not use '+id+' '+status());
    input('use',{id,held:8});
    while(g.journey)g.step({seconds:.2});
    listen();
  }
  function towards(x:number,z:number){
    input('face',{face:Math.atan2(x+.5-g.p.x,z+.5-g.p.z)});
  }
  function walk(path:Point[]){
    let elapsed=0;
    for (const p of path){
      for(let i=0;i<8;i++){
        const x=p.x-g.p.x,z=p.z-g.p.z,d=Math.hypot(x,z);
        if(d<.001)break;
        const speed=BOT.walk*(s.charge.empty?CHARGE.lowPowerWalk:1)*(g.walker.wading(g.p)?BOT.wade:1);
        const dt=Math.min(.24,d/speed);
        if(fixed)g.step({dx:x/d,dz:z/d,seconds:dt});
        else {g.walk(x/d,z/d,false,dt);elapsed+=dt;}
        if(i===7) throw Error('Stranded walking to '+JSON.stringify(p)+' '+status());
      }
      walked++;
      if(elapsed>=2.25){pass(elapsed);elapsed=0;}
      else if(fixed)listen();
    }
    pass(elapsed);
  }
  function near(x:number,z:number,accept:(i:number,j:number)=>boolean){
    const route=g.walker.pathOrNearest(GROUND,g.p.x,g.p.z,accept,{x,z},28000);
    if(!route.reached)return false;
    walk(route.path);
    towards(x,z);
    return true;
  }
  function go(x:number,z:number,r=1){
    return near(x,z,(a,b)=>Math.max(Math.abs(a-x),Math.abs(b-z))<=r&&(r===0||a!==x||b!==z));
  }
  function target(x:number,z:number,id:string){
    const checked=new Set<string>();
    while(checked.size<8){
      if(!near(x,z,(a,b)=>Math.max(Math.abs(a-x),Math.abs(b-z))===1&&!checked.has(a+','+b)))return false;
      if(currentAction(g)?.id===id)return true;
      const key=g.here.x+','+g.here.z;
      if(checked.has(key))return false;
      checked.add(key);
    }
    return false;
  }
  function rest(){
    if(!s.charge.low)return;
    if(s.inventory.count('biomass')>1){
      input('eat');
      pass(4);
      if(!s.charge.low)return;
    }
    assert(go(fountain.x,fountain.z),'Return to fountain');
    for(let i=0;i<23&&s.charge.share<.94;i++)pass(5);
    assert(s.charge.share>.5,'Home trickle '+status());
  }
  function green(tile:TileData,bloom=0){
    for(let passNo=0;passNo<12;passNo++){
      if(tile.ground==='restored'&&tile.bloom>=bloom)return true;
      if(tile.ground==='growing'){pass(5);continue;}
      rest();
      if(!s.restoration.checkPulse(tile).ok||!go(tile.x,tile.z))return false;
      if(!s.restoration.checkPulse(tile).ok)continue;
      const strong=upkeep&&s.restoration.megaReady()&&tile.ground!=='restored';
      if(strong)pass(1.62);
      input('pulse',{x:tile.x,z:tile.z,held:strong?1.62:0});
      pulses++;
      pass(3.4);
    }
    return false;
  }
  function nearest<T extends Point>(items:T[]){
    const d=(p:T)=>Math.hypot(p.x+.5-g.p.x,p.z+.5-g.p.z);
    return items.sort((a,b)=>d(a)-d(b));
  }
  function supply(id:ItemId,n:number){
    for(let j=0;s.inventory.available(id)<n;j++){
      if(j>=n+70)throw Error('Out of '+id+' with '+s.inventory.available(id)+' of '+n+' '+status());
      const recipe=s.crafting.component(id);
      if(recipe){craft(recipe.id);continue;}
      if(id==='biomass'){
        const home=nearest(s.areas.tiles('park').filter(t=>s.gather.canGather(t)));
        const item=home.find(t=>target(t.x,t.z,'gather:'+t.id));
        if(item)use('gather:'+item.id);
        else assert(nearest(s.areas.tiles('park').filter(t=>t.ground==='restored'&&t.bloom<2)).some(t=>green(t,2)),'Grow more greens');
        pass(1.);
        continue;
      }
      const nearby=nearest(piles.filter(p=>p.material===id&&!s.salvage.problem(p.id)));
      const pile=nearby.find(p=>target(p.x,p.z,'pile:'+p.id));
      if(!pile){
        if(upkeep&&id==='seeds'){
          if(!s.inventory.room('biomass')){
            assert(go(fountain.x,fountain.z));
            input('bag');
            row('Storage');
            row('Greens');
            row('Put away '+s.inventory.count('biomass'));
            close();
          }
          const patch=nearest(s.areas.tiles('park').filter(t=>!t.occupantId&&!t.blocked&&!s.gather.regrowsAt(t)));
          const picked=patch.find(t=>green(t,4)&&s.gather.canGather(t)&&target(t.x,t.z,'gather:'+t.id));
          if(picked){
            use('gather:'+picked.id);
            pass(1.11);
            continue;
          }
        }
        if(!j){
          checkpoint('wait-'+id);
          console.log('No '+id,nearby.length,'of',piles.filter(p=>p.material===id).length,'at',g.p);
        }
        pass(180);continue;
      }
      const name='pile:'+pile.id;
      for(let i=0;i<25&&s.inventory.available(id)<n&&!s.salvage.problem(pile.id);i++){
        const a=currentAction(g);
        if(a?.id!==name)break;
        use(name);
        takes++;
        pass(.28+(a.hold??0));
      }
    }
  }
  function need(cost:Partial<Record<ItemId,number>>){
    // Filling the component order can consume material we also need loose.
    const entries=Object.entries(cost);
    entries.sort(([a],[b])=>Number(!!s.crafting.component(b))-Number(!!s.crafting.component(a)));
    for(const [id,n] of entries)supply(id as ItemId,n);
  }
  function fountainStep(){
    const tier=s.fountain.next()!;
    need(tier.delivery);
    const tag='fountain:'+fountain.id;
    assert(target(fountain.x,fountain.z,tag),'Walk up to fountain '+status());
    if(!s.journal.noteFound('fountain'))use(tag);
    use(tag);
    if(tier.tier===5)checkpoint('last-offering');
    row('Hand over what I have');
    close();
    if(tier.tier===5)record(mark+'great-bloom',g.save());
    pass(1.48);
    assert.equal(s.fountain.tier,tier.tier,'Fountain '+JSON.stringify(s.fountain.condition(tier))+' '+status());
    checkpoint('tier-'+tier.tier);
  }
  function restore(id:string,n:number){
    const choose=nearest(s.areas.tiles(id).filter(t=>!t.blocked&&!t.occupantId&&t.ground!=='restored'));
    for(const t of choose){
      if(s.areas.counts(id).restored>=n)break;
      green(t);
    }
    if(s.areas.counts(id).restored<n){
      const misses:Record<string,number>={};
      for(const tile of choose){
        if(tile.ground==='restored')continue;
        const key=s.restoration.checkPulse(tile).reason??'unreachable';
        misses[key]=(misses[key]??0)+1;
      }
      checkpoint('missed-'+id);
      throw Error('Short of '+n+' in '+id+' '+JSON.stringify([s.areas.counts(id),misses])+' '+status());
    }
  }
  function checkpoint(name:string){
    const encoded=g.save();
    record(mark+name,encoded);
    console.log(name,'walk',walked,'pulse',pulses,'collect',takes,'story',scenes.size,'minutes',(s.time/60).toFixed(1));
  }
  function bench(){
    const at=s.bench.at;
    assert(at,'Workbench not found');
    if(!s.journal.noteFound('workbench')){
      assert(target(at.x,at.z,'note:bench'));
      use('note:bench');
    }
    assert(target(at.x,at.z,'bench:craft'),'Workbench '+status());
    use('bench:craft');
  }
  function craft(id:string){
    const recipe=s.crafting.component(id)!;
    need(recipe.cost);
    bench();
    row('Make supplies');
    row(itemName(id)+'  × '+recipe.makes);
    row('Make '+recipe.makes+' '+itemName(id));
    close();
    pass(recipe.seconds+1);
  }
  function research(){
    const at=s.bench.at!,r=s.research;
    build('solar',at.x,at.z);
    build('solar',at.x,at.z);
    for(const id of ['rb-cells','rb-efficiency','rb-pulse']){
      const p=r.project(id)!;
      need(p.cost);
      bench();
      row('Reach more ground');
      if(!r.isOpen(p))row('Copper');
      row('Bloombot');
      row(p.name);
      close();
      for(let i=0;!r.done(id)&&i<290;i++)pass(15);
      assert(r.done(id),id+' research at '+status());
    }
    checkpoint('ripples');
  }
  function widen(to:number){
    const r=s.research,id='pulseRadius';
    const u=r.upgradeDef(id)!;
    while(r.level(id)<to){
      const level=r.level(id);
      need(u.levels[level].cost);
      bench();
      row('Tune Bloombot');
      row(u.name);
      close();
      assert.equal(r.level(id),level+1);
    }
  }
  function open(id:string){
    const gate=REGIONS.find(r=>r.id===id)!.gate;
    if(s.gates.isOpen(gate.id))return;
    if(gate.needs.repair)need(gate.needs.repair);
    if(gate.needs.alive){
      const from=s.gates.aliveArea(gate);
      restore(from,Math.ceil(s.areas.counts(from).restorable*gate.needs.alive));
    }
    rest();
    const [x,z,a,b]=approaches[id];
    assert(go(a,b,0),'No approach to '+id+' '+status());
    towards(x,z);
    use('gate:'+gate.id);
    pass(3);
    assert(s.gates.isOpen(gate.id),id);
  }
  function place(type:BuildableType|'pipe',x:number,z:number,size=1){
    const it=buildItem(s,type)!;
    const tab=buildTabs(buildItems(s,false)).find(t=>t.id===it.tab)!;
    input('build');
    row(tab.label);
    row(it.name);
    assert.equal(g.build?.tool,type);
    input('place',{x:x+size*.5,z:z+size*.5});
    input('putAway');
    pass(2.33);
  }
  function build(type:BuildableType,x:number,z:number,max=3){
    const n=type==='droneHub'?2:1;
    need(s.build.recipe(type)!);
    for(let d=1;d<=max;d++)for(let a=x-d;a<=x+d;a++)for(let b=z-d;b<=z+d;b++){
      if(Math.max(Math.abs(a-x),Math.abs(b-z))!==d)continue;
      const cells=s.grid.footprint(GROUND,a,b,n);
      if(!cells.every(t=>t&&!t.blocked&&!t.occupantId&&t.feature!=='water'&&green(t)))continue;
      if(!s.build.check(type,GROUND,a,b).ok||obstruction(g,a,b,n)||!near(a,b,(u,v)=>Math.max(Math.abs(u-a),Math.abs(v-b))===1&&(u<a||u>=a+n||v<b||v>=b+n)))continue;
      place(type,a,b,n);
      const result=s.occupant(g.tile({x:a,z:b})!);
      assert(result?.type===type,'Place '+type+' '+a+','+b+' '+status());
      return result;
    }
    throw Error('Build '+type+' near '+x+','+z+' '+JSON.stringify([s.build.recipe(type),g.sv.pack,s.build.check(type,GROUND,x+1,z)])+' '+status());
  }
  function irrigate(x:number,z:number){
    const pond=REGIONS.find(r=>r.id==='glasshouse')!.ponds![0];
    const pump=build('pump',pond.x,pond.z,5);
    build('solar',pump.x,pump.z);
    build('solar',pump.x,pump.z);
    need({pipe:1});
    const queue=[[{x:pump.x,z:pump.z}]];
    const seen=new Set<string>();
    for(const path of queue){
      const at=path.at(-1)!;
      if(Math.max(Math.abs(at.x-x),Math.abs(at.z-z))<=1){
        need({pipe:path.length-1});
        for(const p of path.slice(1)){
          assert(go(p.x,p.z,2),'Approach pipe');
          place('pipe',p.x,p.z);
          assert(s.water.pipes.has(p.x,p.z),'Pipe '+status());
        }
        return;
      }
      if(path.length>=40)continue;
      for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const a=at.x+dx,b=at.z+dz,key=a+','+b;
        if(seen.has(key)||s.water.pipes.layProblem(GROUND,a,b))continue;
        seen.add(key);
        queue.push([...path,{x:a,z:b}]);
      }
    }
    throw Error('No pipe route');
  }
  function sunshine(){
    for(let j=0;s.clock.daylight()<.82&&j<180;j++)pass(15);
  }
  function works(id:string){
    const task=s.works.def(id);
    if(!task)return;
    const {x,z}=task;
    if('power' in task.need){
      if(upkeep&&['terraces','observatory'].includes(id)){
        build('relay',x,z);
        build('windTurbine',x,z);
      }
      for(let j=0;!s.works.running(id)&&j<8;j++){
        build('solar',x,z);
        sunshine();
        pass(4);
      }
    }else if('drones' in task.need){
      const hub=build('droneHub',x,z,5);
      build('solar',hub.x,hub.z);
      if(task.need.job){
        const greens=s.roles.refitPrice(hub,task.need.job);
        need({biomass:greens});
        const bag=s.inventory;
        if(bag.count('biomass')<greens&&bag.nearStore()&&bag.stored('biomass')>0){
          input('bag');
          row('Storage');
          row('Greens');
          row('Take '+Math.min(bag.room('biomass'),bag.stored('biomass')));
          close();
        }
        const name='machine:'+hub.id;
        assert(target(hub.x,hub.z,name),'Visit drone hub '+status());
        use(name);
        row(/^Choose a job/);
        row(ROLE_INFO[task.need.job].name);
        close();
      }
    }else if('condenser' in task.need)build('condenser',x,z);
    else irrigate(x,z);
    sunshine();
    pass(10);
    for(let i=0;!s.works.running(id)&&i<650;i++)pass(18);
    if(!s.works.running(id)){
      checkpoint('idle-'+id);
      for(const m of s.machinesOfType('pump')){
        const pipe=s.water.pipes;
        const src=pipe.pumpSource(m);
        console.log('pump',m.x,m.z,src?.id,src&&s.water.levelOf(src.id),pipe.powered(m),pipe.pumpLive(m),'solar',s.power.sky().solar,pipe.keys());
      }
    }
    assert(s.works.running(id),'Works idle at '+id+' '+status());
  }
  function findKeeper(id:string){
    const name='keeper:'+id;
    for(let j=0;j<19;j++){
      const pose=s.keepers.pose(id);
      const x=Math.floor(pose.x),z=Math.floor(pose.z);
      if(target(x,z,name))return name;
      pass(1.);
    }
    throw Error('Cannot reach '+id+' '+status());
  }
  function district(id:string){
    console.log('Entering',id);
    open(id);
    const r=REGIONS.find(region=>region.id===id)!;
    const k=s.keepers.def(r.keeper);
    const step=()=>s.keepers.step(k.id);
    if(step()==='asleep'){
      need({scrap:5});
      rest();
      const name=findKeeper(k.id);
      input('pulse');
      pass(1.32);
      use(name);
      assert.equal(step(),'request1','Wake '+k.id+' '+status());
    }
    if(upkeep&&id==='mastRow'){
      research();
      widen(2);
    }
    if(upkeep&&id==='saltwind')widen(3);
    need(k.request1);
    use(findKeeper(k.id));
    row('Bring what I have');
    close();
    pass(3);
    assert.equal(step(),'request2','Supplies for '+k.id+' '+status());
    for(const tile of s.keepers.patchTiles(k.id)){
      assert(green(tile),'Patch '+tile.id+' '+JSON.stringify(s.restoration.checkPulse(tile))+' '+status());
    }
    if(upkeep){
      need(k.landmark);
      works(id);
      need(k.landmark);
    }else{
      restore(id,s.areas.need(id)+3);
      works(id);
      need(k.landmark);
    }
    restore(id,s.areas.need(id));
    const tag='site:'+id;
    assert(target(r.landmark.x,r.landmark.z,tag),'Walk to landmark '+id+' '+status());
    sunshine();
    pass(4.);
    use(tag);
    pass(1.1);
    assert.equal(s.areas.fog(id),'cleared','Wake '+id+' '+status());
    checkpoint(id);
    if([2,4,6,10].includes(s.fountain.landmarksAwake()))fountainStep();
    if(id==='cistern'){
      pass(46);
      assert.equal(s.water.flow?.front,48);
      g=Session.read(g.save());s=g.sim;
      if(!upkeep)input('cozy',{on:true});
      assert.equal(s.water.flow?.front,48);
    }
  }
  if(!upkeep)input('cozy',{on:true});
  if(!resume){
    input('intro');
    assert.equal(currentAction(g)?.id,'pile:sw-s1');
    supply('scrap',6);
    assert(go(fountain.x,fountain.z));
    const home=s.fountain.next()!;
    restore('park',home.needs.parkTiles!);
    fountainStep();
  }else if(REGIONS.some(r=>r.id===resume)&&s.fountain.next()?.needs.landmarks===s.fountain.landmarksAwake()){
    fountainStep();
  }
  for(const id of ['mastRow','oldMarket','saltwind','elderGrove','clockPlaza','cistern','terraces','glasshouse','spireHeights','observatory']){
    if(s.areas.fog(id)!=='cleared')district(id);
  }
  assert.equal(s.fountain.tier,5);
  assert.equal(s.fountain.landmarksAwake(),10);
  for(let i=0;i<120&&!s.storyLog.hasPlayed('great-bloom');i++)pass(1);
  assert(s.storyLog.hasPlayed('great-bloom'),'Great Bloom '+JSON.stringify(s.storyLog.pending()));
  assert(s.journal.found(LAST_PAGE));
  assert(s.mainland.opened);
  assert(go(MAINLAND.causeway.x0-1,MAINLAND.causeway.z0,0),'Return to sea');
  assert(!g.walker.walkable(GROUND,MAINLAND.causeway.x0,MAINLAND.causeway.z0));
  checkpoint('homecoming');
  console.log('Island • ten Keepers, ten landmarks, five fountain offerings, the Great Bloom and the return home passed');
}

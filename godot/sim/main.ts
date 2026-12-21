// Plain data crosses the native boundary. Commands re-evaluate targets in the
// simulation. No saved currency, stats, prices or rolls are accepted from UI.
import { clockGlassBroken } from '../../src/rendering/LandmarkPose';
import { seedHeads } from './tending';
import { inOldCity } from '../../src/core/OldCityLayout';
import { GROUND } from '../../src/core/GameState';
import { TOWER_ROOF_ID } from '../../src/data/spireTowers';
import { towerState, travel, shaftAt, landing } from './spire';
import { habitats } from './habitat';
import { groundFinds, findPage, objects, listenForLife } from './discovery';
import { catEntry } from './whiskers';
import { study, company, library } from './wildlife';
import { camera, pictureLight, shutter, filed, hang } from './photography';
import { sky, listen, steps, snowyVisit } from './climate';
import { homeView, travelHome } from './home';
import { horticulture } from './horticulture';
import { workshop } from './workshop';
import { watershed } from './watershed';
import { keeperPlaces } from './story';
import { hedges } from './journeys';
import { chart, district, pin, requests } from './regions';
import { Session, type Input, type Focus, type Row, button, dist, atCell } from './session';
import { currentAction, pulse, perform, reach } from './interact';
import { eat, fountain, notebook, pack, wheel } from './garden';
import { decorSize } from '../../src/data/cozy';
import { channels } from './avenues';
import { groundStyle, variantAt } from '../../src/data/ground';
import { DIGESTER } from '../../src/data/compost';
import { TUNING } from '../../src/data/tuning';
import type { TileData } from '../../src/core/types';
import { objectiveSentence } from '../../src/ui/ObjectiveCard';
import { goalSpot, type GoalSpot } from '../../src/ui/GoalSpot';
import { trailRoute, smoothWay } from '../../src/gameplay/TrailRoute';
import { REGIONS } from '../../src/data/oldcity';
import { treeWorldOf, treeSpot, giantNear } from '../../src/rendering/TreePlacement';
import { FIRST_PAGE } from '../../src/data/journal';

function pause(g:Session){
  const rows:Row[]=[
    button('Keep playing',g.label,()=>g.close()),
    button('Save garden','Keep a copy of this moment',()=>{g.close();g.signal('save');}),
    button('Photograph the island','Hide the HUD and arrange a shot',()=>{g.close();g.signal('photo');}),
    button('Listen to the crossing','Return here after the letter',()=>{g.close();g.signal('replay');}),
    button('Options','Sound, picture, motion and controls',()=>g.signal('settings')),
    button('Return to title','Save and return to the jetty menu',()=>g.signal('title')),
    button('Save and quit','Close Solarbloom',()=>g.signal('quit'))
  ];
  g.show({id:'pause',name:'A quiet moment',info:'Time is paused.',rows});
}

function fieldbook(g:Session){
  const rows:Row[]=[
    button('Backpack','Supplies, storage and pulse loads',()=>pack(g)),
    button('The maker’s pages','Notes, sketches and letters',()=>notebook(g)),
    button('The fountain',g.sim.fountain.next()?.name??'The Great Bloom',()=>fountain(g)),
    button('Pulse loads','Choose what the next pulse grows',()=>wheel(g)),
    button('Power and water','Follow a line from the machine to its source.',()=>g.show({id:'networks',name:'Power and water',info:'Move around to read the nearest line. Close with Back.',rows:[
      button('Power','Shows supply, demand and battery charge.',()=>{g.close();g.signal('network',{type:'power'});}),
      button('Water','Shows direction, pumps and dry pipe.',()=>{g.close();g.signal('network',{type:'water'});}),
    ]})),
    ...travelHome(g),
    button('Wildlife notebook','Meet the animals and see what thrives nearby.',()=>study(g)),
    button('Underfoot','Things I’ve heard below the soil and seen in the mist.',()=>findPage(g)),
    ...catEntry(g),
    button('Photographs and sketches','See the album and pages from Tide.',()=>{g.close();g.signal('album');}),
    button('Take a photograph','Enter the viewfinder.',()=>{g.close();g.signal('photo');}),
    button('Things I promised','Choose a Keeper’s request to follow',()=>requests(g)),
    button('Map',g.label,()=>{g.close();g.signal('map');}),
    button('Point the way','Follow the floating leaves',()=>{g.close();guide(g);})
  ];
  g.show({id:'field',name:'Field book',info:g.label,rows});
}

function guide(g:Session,pin?:Focus){
  const spot:GoalSpot|undefined=pin ? {roofId:pin.roofId??g.layer,x:pin.x,z:pin.z,kind:'pile',cell:atCell(pin),name:pin.label??'Your pin'}:goalSpot(g.sim);
  if(!spot){g.say('Open the field book to see what needs your help.');return;}
  // Map pins are always island coordinates. Upstairs point at the
  // landing without losing the player's actual destination.
  const down=g.layer===TOWER_ROOF_ID&&spot.roofId===GROUND;
  const route=trailRoute(g.sim,g.walker,g.p,down?
    {...spot,...landing,roofId:g.layer,cell:atCell(landing),kind:'pile'}:spot);
  g.pin={x:spot.x,z:spot.z,roofId:spot.roofId,label:spot.name};
  g.trail=smoothWay(route.points,route.open);
  g.guideAt={x:g.p.x,z:g.p.z};
  if(down) g.say('Ride down to follow the leaves to '+spot.name+'.');
  else if(route.why) g.say(route.why,6.);
  else if(g.trail.length<2) g.say('You’re beside '+spot.name+'.');
  else g.say('Follow the leaves to '+spot.name+'.');
}

export function act(g:Session,r:Input){
  if(typeof r.on==='boolean'&&r.op==='holds')g.presses=r.on;
  if(r.op==='cozy'){g.sim.decay.setCozyMode(!!r.on);g.sim.seasons.setCozyMode(!!r.on);return;}
  if(r.op==='real'){g.sim.clock.real=!!r.on;return;}
  if(g.book) {
    if(r.op==='work'&&g.book.working) {
      g.sim.crafting.work(Math.min(.35,Math.max(0,r.seconds??0)));
      g.redraw();
    }
    if(r.op==='browse'&&g.version===r.version)g.book.browse?.(!!r.on);
    if(r.op==='pick')g.pick(r.row??-1,r.version??-1);
    if(r.op==='back')g.back();
    if(r.op==='close')g.close();
    return;
  }
  if(g.journey&&r.op!=='step'&&r.op!=='pause')return;
  switch(r.op){
    case 'step': g.step(r);break;
    case 'build':case 'preview':case 'place':case 'putAway':case 'remove':case 'cycle': workshop(g,r);break;
    case 'mount': hang(g,r);break;
    case 'travel': travel(g,r.id??'');break;
    case 'chart': chart(g);break;
    case 'district': district(g,r.id??'park');break;
    case 'pin': pin(g);break;
    case 'intro': g.intro();break;
    case 'use': perform(g,r);break;
    case 'pulse': pulse(g,r);break;
    case 'eat': eat(g);break;
    case 'sniff': listenForLife(g);break;
    case 'sprint': g.sprintToggle=!g.sprintToggle;break;
    case 'stand': g.sim.rest.stand();break;
    case 'fast': if(g.resting)g.sim.rest.fast=!g.sim.rest.fast;break;
    case 'wheel': wheel(g);break;
    case 'nextLoad': g.sim.pulseLoad.step(r.on?1:-1);break;
    case 'journal': notebook(g);break;
    case 'bag': pack(g);break;
    case 'field': fieldbook(g);break;
    case 'pause': pause(g);break;
    case 'guide':
      if(r.x!==undefined&&r.z!==undefined) guide(g,{x:r.x,z:r.z,label:r.name,roofId:GROUND});
      else if(g.pin)g.resetTrail();else guide(g);break;
    case 'face': if(Number.isFinite(r.face))g.pose.facing=r.face!;break;
  }
}

function tracking(g:Session){
  if(!g.pin||g.journey)return;
  if(!g.trail||!g.guideAt){guide(g,g.pin);return;}
  if(g.pin.roofId===g.layer&&dist(g.p,g.pin)<1.24) {g.resetTrail();return;}
  if(dist(g.p,g.guideAt)<1.88)return;
  if(g.trail.every(pt=>dist(g.p,pt)>1.73)){
    const msg=g.message;
    guide(g,g.pin);
    g.message=msg;
  } else {
    let near=0;
    for(let i=1;i<g.trail.length;i++) if(dist(g.p,g.trail[i])<dist(g.p,g.trail[near])) near=i;
    g.trail.splice(0,near);
    g.guideAt={...g.p};
  }
}

function focusInfo(g:Session,r:Input) {
  const sel=reach(g,r.x!==undefined&&r.z!==undefined?{x:r.x,z:r.z}:undefined);
  const t=g.tile(sel);
  if(!t)return {x:sel.x,z:sel.z,ok:false};
  const s=g.sim;
  const shaft=g.ground&&shaftAt(sel.x,sel.z);
  if(shaft&&!s.grid.layer(g.layer)?.towerSkip?.includes(shaft.id))return {x:sel.x,z:sel.z,ok:false};
  const keeper=g.ground&&s.keepers.at(sel.x,sel.z);
  const check=s.restoration.checkPulse(t);
  const strong=s.restoration.megaReady();
  const targets=r.held && strong?s.restoration.megaTargets(t).map(({tile,depth})=>[tile.x,tile.z,depth]):[];
  return {x:t.x,z:t.z,ok:!!keeper||check.ok,reason:check.reason,plant:t.plant,stage:t.bloom,
    ready:s.restoration.pulseReady(),strong,targets,duration:TUNING.mega.holdSeconds,load:s.pulseLoad.next().id};
}

function tileView(g:Session,t:TileData){
  const s=g.sim;
  const tree=s.trees.hasTree(t);
  const w=treeWorldOf(s);
  const giant=tree==='giant'?giantNear(w,t.x,t.z):undefined;
  const species=tree==='tree' ? treeSpot(t,'park',w) : undefined;
  const stage=giant ? s.trees.giant(giant).stage : tree ? s.trees.stage(t):undefined;
  return {x:t.x,z:t.z,layer:t.roofId,key:t.id,ground:t.ground,plant:t.plant,bloom:t.bloom,
    feature:t.feature,prop:t.prop,occupied:t.occupantId?true:undefined,variant:t.variant,path:t.laid,pattern:t.laidStyle,row:t.laid?s.paths.dirAt(t.x,t.z):undefined,
    look:t.laidStyle?variantAt(groundStyle(t.laidStyle),t.x,t.z):undefined,blocked:t.blocked,
    lush:(t.lushUntil??0)>s.time,thirsty:s.decay.thirsty(t),wilt:s.decay.wilting(t),
    seeds:t.bloom>=TUNING.restore.fullBloom&&t.feature!=='water'&&!t.ramp&&!tree&&t.roofId===GROUND&&
      (s.gather.canGather(t)||s.gather.regrowsAt(t))?seedHeads(t):undefined,
    regrow:s.gather.regrowsAt(t),tree:stage,giant,species};
}

function parkWater(g:Session){
  // Shallow pond cells become fresh water individually. A player may
  // restore the bed before repairing the fountain, or drain it later.
  let wet=0,total=0;
  for(let z=10;z<14;z++)for(let x=1;x<=3;x++){
    const body=g.sim.water.bodyAt(g.sim.grid.get('g',x,z));
    if(body){wet++;total+=g.sim.water.levelOf(body.id);}
  }
  return {wet,level:wet?total/wet:g.sim.fountain.tier?1:0};
}
function dispatch(g:Session){
  const {sim}=g,a=sim.automation;
  const stores=a.crates().map(m=>{
    const entries=Object.entries(a.contents(m.id)).sort(([,l],[,r])=>(r??0)-(l??0));
    const used=a.load(m.id);
    return {id:m.id,used,space:used+a.room(m.id),item:entries[0]?.[0]};
  });
  const assemblies=a.assemblers().map(m=>{
    const recipe=a.recipeOf(m);
    const left=g.sv.assemblers?.[m.id]?.left;
    const total=recipe?sim.crafting.itemRecipes().find(r=>r.id===recipe)?.seconds:undefined;
    return {id:m.id,active:a.working(m),recipe,left,total};
  });
  return {stores,assemblies};
}

function readings(g:Session){
  const {sim}=g;
  const pipes=sim.water.pipes;
  const flow=pipes.flow();
  const networks=sim.power.networks();
  const nodes=networks.flatMap(n=>n.members);
  function extras(m:typeof nodes[number]){
    const grid=sim.power.networkOf(m);
    const wireLive=!!grid&&(grid.supply>1e-9||grid.stored>1e-9);
    if(m.type==='bioDigester'){
      const hopper=sim.machine(m.id);
      if(hopper)return {wireLive,network:grid?.id,greens:sim.compost.fuel(hopper)/DIGESTER.capacity,working:sim.compost.supplying(hopper)};
    }
    return {wireLive,network:grid?.id};
  }
  const dock=sim.chargers.docked()?.id;
  function meter(m:typeof nodes[number]){
    if(m.type==='charger')return m.id===dock?sim.charge.share:undefined;
    if(m.type!=='battery'&&m.type!=='gridBattery')return;
    const {stored,capacity}=sim.power.stored(m);
    return capacity>0?stored/capacity:0;
  }
  const tapped=new Set<string>();
  const lines=pipes.networks().map(n=>{
    const filled=n.tiles.filter(key=>{const [x,z]=key.split(',').map(Number);return pipes.carries(x,z);}).length;
    for(const m of [...n.pumps,...n.tanks])tapped.add(m.id);
    let amount=0,capacity=0;
    for(const tank of n.tanks){
      const b=sim.water.tank(tank.id)??sim.water.plantTank(tank.id);
      if(b){amount+=sim.water.amountOf(b.id);capacity+=b.capacity;}
    }
    return {tiles:n.tiles,count:n.tiles.length,filled,amount,capacity,pumps:n.pumps.filter(m=>pipes.moving(m)).length,
      total:n.pumps.length,tanks:n.tanks.length,feeding:pipes.filling(n).size};
  });
  return {
    river:watershed(g),hedges:hedges(g),channels:channels(sim),
    elderCharge:sim.areas.landmark('elderGrove')?.charge??0,
    sounds:listen(g),lines,pond:parkWater(g),farm:horticulture(g),
    ...dispatch(g),
    vessels:g.s.machines.filter(m=>m.type==='reservoir'||m.type==='desalination'||pipes.pumpSpec(m.type)).map(m=>{
      const body=sim.water.tank(m.id)??sim.water.plantTank(m.id);
      const isPump=!!pipes.pumpSpec(m.type);
      return {id:m.id,linked:tapped.has(m.id),pump:isPump,moving:isPump?pipes.moving(m):sim.water.desalinating.has(m.id)&&pipes.powered(m),
        source:isPump&&!!pipes.pumpSource(m),level:body?sim.water.levelOf(body.id):undefined};
    }),
    meters:Object.fromEntries(networks.map(({id,supply,demand,served,stored,capacity,batteryFlow})=>
      [id,{supply,demand,served,stored,capacity,batteryFlow}])) ,
    pipes:pipes.keys().map(key=>{
      const [x,z]=key.split(',').map(Number);
      return {x,z,flow:flow.get(key)??[],wet:pipes.carries(x,z),links:pipes.links(x,z),machines:pipes.machineLinks(x,z).map(l=>[l.dx,l.dz])};
    }),
    power:nodes.map(m=>({id:m.id,x:m.x,z:m.z,roofId:m.roofId,type:m.type,size:m.size,
      powered:sim.power.isPowered(m),battery:meter(m),share:sim.power.servedShare(m),output:sim.power.output(m),draw:sim.power.draw(m),
      ...extras(m),lamp:m.type==='relay'?sim.lights.onPole(sim.machine(m.id)):undefined})),
    lamps:sim.lights.all().map(l=>({...l})),plazaIvy:sim.storyLog.hasPlayed('garden-climbs'),
  };
}
function utilities(g:Session){
  const {sim}=g;
  return {
    ...readings(g),
    wires:sim.power.networks().flatMap(n=>[...n.links,...n.feeds,...n.wires].map(([a,b])=>[a.id,b.id])),
    wiresByHand:sim.wires.all(),routes:sim.automation.routes(),
    edges:sim.edging.all(),
    rooms:g.cozy.decorations().map(d=>({...d,span:decorSize(d.kind,d.rot)})),
    walls:g.cozy.wallPieces(),
  };
}
function fleet(g:Session){
  const {sim}=g;
  const ships=g.s.drones.filter(d=>sim.drones.roofOf(d)===g.layer).map(d=>{
    const hub=sim.machine(d.hubId);
    const state=d.old&&sim.drones.oldAsleep?'asleep':sim.drones.statusOf(d);
    const role=d.role??sim.roles.roleFor(d,hub);
    const comingHome=d.mode==='returning';
    const target=comingHome?hub:d.targetMachineId?sim.machine(d.targetMachineId):undefined;
    const tile=!comingHome&&d.targetTileId?sim.grid.byTileId(d.targetTileId):undefined;
    return {id:d.id,home:d.hubId,old:d.old,state,mode:d.mode,x:d.px,z:d.pz,role,cargo:d.cargo,
      destination:target?.roofId??tile?.roofId,
      span:target?.size,place:comingHome?'Home':target?.type,
      leg:d.route?(d.cargo?.length?'delivery':'pickup'):undefined,
      tx:target?target.x+target.size/2:tile?tile.x+.5:undefined,
      tz:target?target.z+target.size/2:tile?tile.z+.5:undefined};
  });
  return {ships};
}
function world(g:Session) {
  const {sim,s,sv}=g;
  const ground=s.layers.find(layer=>layer.kind==='ground');
  return {
    places:keeperPlaces(g),
    absentPiles:[...ground?.digLater??[],...ground?.digSkip??[]],
    causeway:{raised:g.sim.mainland.opened,waiting:g.sim.storyLog.pending().some(s=>s.id==='great-bloom')},
    tower:towerState(g),machines:s.machines, droids:s.drones, areas:s.areas, piles:sv.piles, gates:sv.opened,
    ...utilities(g),
    bench:sim.bench.at,mended:s.rest?.mended,notes:sv.notes,pages:sv.pages,oldDrone:sim.drones.oldAsleep,
    keepers:Object.fromEntries(Object.entries(sv.keepers).map(([id,k])=>[id,k.step])),
    beacons:sim.landmarks.has('beacons'),
    brokenDial:clockGlassBroken(sim.keepers.step('tock'),sim.areas.fog('clockPlaza')==='cleared'?'awake':'dormant'),
    canopy:TUNING.neighbourhood.canopy,
    sites:REGIONS.map(r=>({id:r.id,fog:sim.areas.fog(r.id),open:sim.gates.isOpen(r.gate.id),
      active:sim.works.running(r.id),step:sim.keepers.step(r.keeper)})),
    house:sim.house.level,home:homeView(g),
  };
}

function status(g:Session){
  const {sim}=g;
  const c=sim.clock;
  if(!g.hint||g.sinceAdvice>3) {
    g.hint=sim.advisor.suggest();
    g.sinceAdvice=0;
  }
  tracking(g);
  const objective=objectiveSentence(sim,g.hint);
  const load=sim.pulseLoad.next();
  const cost=sim.charge.cost('pulse');
  const budget=cost>0?Math.max(0,Math.ceil((sim.charge.value()-1e-6)/cost)):-1;
  return {budget,cell:sim.charge.max,objective,goal:goalSpot(sim,objective),hint:g.hint,label:g.label,charge:sim.charge.share,
    real:c.real,hour:c.hour(),minute:c.minute(),day:c.gameDay(),night:c.isNight(),sun:c.daylight(),fraction:c.dayFraction(),
    canSprint:sim.upgrades.canSprint,cozy:sim.decay.cozyMode,season:sim.seasons.label(),year:sim.seasons.year(),
    surface:steps(g),weather:sky(g),forecast:sim.weather.forecast(),sky:sim.weather.label(),snow:sim.seasons.snowCover(),
    pack:g.sv.pack,tier:sim.fountain.tier,load:load.id,stock:load.item?sim.pulseLoad.carried(load):0,
    sleeping:g.resting,fast:sim.rest.fast,charging:sim.charge.chargingFrom,eating:sim.charge.eating?.name,
    soak:sim.charge.soaking,pin:g.pin,trail:g.trail};
}

function present(g:Session,r:Input){
  const s=g.sim;
  if(r.op==='preview'){
    const preview=g.preview;
    g.preview=undefined;
    return {preview};
  }
  const action=r.op!=='step';
  const all=!!r.all||r.op==='new'||r.op==='load';
  const full=action || g.refresh || g.local-g.ageOfLastUpdate>=.22 || g.bus.fifo.length>0;
  const tiles:unknown[]=[];
  if(all) {
    // The simulation unpacks saved chunks on demand. The terrain texture,
    // map and vegetation rings need *all* the island's painted cells on
    // entry, including places the simulation hasn't visited yet this run.
    for(const key of Object.keys(s.grid.pending)){
      const [layer,cx,cz]=key.split('|');
      if(layer===GROUND&&inOldCity(+cx,+cz))s.grid.chunkAt(layer,+cx,+cz);
    }
    for(const chunk of s.grid.loadedChunks()) for(const t of chunk.tiles) {
      if(t&&(t.ground==='restored'||t.ground==='growing'||t.laid||t.drySince!==undefined||t.unblocked))
        g.changes.set(t.id,t);
    }
  }
  for(const tile of g.changes.values())tiles.push(tileView(g,tile));
  g.changes.clear();
  if(full) {
    g.action=currentAction(g);
    g.refresh=false;
    g.ageOfLastUpdate=g.local;
  }
  const significant=g.bus.fifo.some(e=>/^(pile\.|bench\.|machine\.|gate\.|area\.|journal\.page|fountain\.|keeper\.|house\.|assembler\.|route\.|drone\.role|landmark\.|works\.|canopy\.|clock\.|cache\.|farm\.|planter\.|plot\.)/.test(e.kind));
  const redress=all||significant||g.refreshWorld;
  const update=redress||g.local-g.lastReading>.72||g.bus.fifo.some(e=>e.kind==='biomass.gathered'||e.kind==='store.moved');
  if(update) g.lastReading=g.local;
  const seasonal=all||g.local>=g.natureDue||g.bus.fifo.some(e=>e.kind==='fauna.unlocked'||e.kind==='cat.found');
  if(seasonal)g.natureDue=g.local+1.85;
  const out={
    habitats:seasonal?habitats(g):undefined,
    objects:all?objects:undefined,discoveries:full?groundFinds(g):undefined,
    wildlife:all?library:undefined,company:company(g),cats:full?g.eyes.snapshot():undefined,
    cast:full||s.time!==g.airTime?g.story.cast():undefined,
    air:full||s.time!==g.airTime?fleet(g):undefined,
    pose:g.p,journey:g.journey,time:s.time,stride:g.stride,sprint:g.fast,wade:g.walker.wading(g.p),
    tiles:tiles.length?tiles:undefined,menu:action?(g.packBook()??null):undefined,feedback:g.message,cut:g.cut,
    info:full?status(g):undefined,focus:full||r.held?focusInfo(g,r):undefined,action:full?(g.action??null):undefined,
    island:redress?world(g):undefined,networks:!redress&&update?readings(g):undefined,events:g.bus.fifo.splice(0),native:g.native,
    intro:all&&!s.journal.found(FIRST_PAGE),
  };
  g.airTime=s.time;
  g.message=undefined;g.cut=undefined;g.native=undefined;g.refreshWorld=false;
  return out;
}

let live:Session|undefined;
export function solarRequest(text:string):string{
  try{
    const input:Input=JSON.parse(text);
    if(input.op==='snowDay'){
      const guest=new Session();
      snowyVisit(guest);
      live=Session.read(guest.save());
      return JSON.stringify(present(live,{op:'load'}));
    }
    if(input.op==='new')live=new Session();
    else if(input.op==='load')live=Session.read(input.save!);
    else if(input.op==='header')return JSON.stringify(Session.read(input.save!).header());
    else if(!live)throw Error('Open a garden first.');
    if(input.op==='story')return JSON.stringify(live.story.tick(input));
    if(input.op==='survey'){
      const s=live.sim;
      const nearby=REGIONS.find(r=>r.id===input.id);
      if(input.mode==='gate'){
        const show=!!nearby && nearby.gate.opensRegion!==false &&
          s.gates.isOpen(nearby.gate.id)&&s.salvage.see('vista:'+nearby.id);
        return JSON.stringify({show});
      }
      const seen:string[]=[];
      const offered=new Set((input.value??'').split(','));
      for(const r of REGIONS)if(offered.has(r.id)&&s.salvage.see('beacon:'+r.id))seen.push(r.id);
      return JSON.stringify({seen});
    }
    if(input.op==='camera')return JSON.stringify(camera(live));
    if(input.op==='photoLight')return JSON.stringify(pictureLight(live,input));
    if(input.op==='shutter')return JSON.stringify(shutter(live,!!input.on));
    if(input.op==='filed')return JSON.stringify(filed(live,!!input.on));
    if(input.op==='pictures')return JSON.stringify({photos:live.s.cozy?.photos??{}});
    if(input.op==='save')return JSON.stringify({text:live.save(),header:live.header()});
    if(input.op!=='new' && input.op!=='load') act(live,input);
    return JSON.stringify(present(live,input));
  }catch(error){
    return JSON.stringify({error:String(error),stack:(error as Error).stack});
  }
}
Object.assign(globalThis,{solarRequest});

import { equip, workshop, obstruction } from '../sim/workshop';
import { assert,Session,Client,garden,face,put } from './support';
import { DAY_SECONDS } from '../../src/data/time';
import { TIERS } from '../../src/data/salvage';
import { PARK_SET, REGIONS } from '../../src/data/oldcity';
import { WORKS,type WorksDef } from '../../src/data/works';
import { BURIED_BOXES } from '../../src/data/buriedBoxes';
import { PARK } from '../../src/core/Areas';

export function abroad(){
  const g=garden();
  const s=g.sim;
  g.sv.tier=4;
  g.sv.abilities=TIERS.flatMap(t=>t.ability?[t.ability]:[]);
  g.s.stats.pulses=119;
  g.s.clock={offset:0};
  g.s.time=.32*DAY_SECONDS;
  s.areas.clear(PARK,true);
  g.sv.pack={glassPane:80,gears:60,glass:160,scrap:400,copper:200,timber:260,seeds:200,sunstone:130,clay:90,biomass:200,wire:80,pipe:70,motor:20,planks:90};
  return g;
}
export function unlock(g:Session,id:string){
  const s=g.sim;
  const r=REGIONS.find(region=>region.id===id)!;
  s.gates.open(r.gate.id,true);
  s.gates.openRegion(id);
  g.sv.keepers[r.keeper]={step:'landmark'};
  assert(s.areas.landmark(id),'The landmark is on the island');
  return r;
}
export function mend(g:Session,id:string){
  for(const t of g.sim.areas.tiles(id)){
    if(t.blocked||t.occupantId)continue;
    t.ground='restored';t.bloom=2;
    g.sim.grid.touch(t);
  }
  g.s.areas[id].byBot=g.sim.areas.need(id);
}
function beside(g:Session,w:WorksDef){
  const here=g.tile(w)!;
  const out:{x:number;z:number}[]=[];
  for(let d=1;d<=3;d++)for(let x=w.x-d;x<=w.x+d;x++)for(let z=w.z-d;z<=w.z+d;z++){
    if(Math.max(Math.abs(x-w.x),Math.abs(z-w.z))!==d)continue;
    const t=g.tile({x,z})!;
    if(!t.blocked&&!t.occupantId&&!t.ramp&&t.feature!=='water'&&Math.abs(t.level!-here.level!)<1)out.push(t);
  }
  return out;
}
function landing(){
  const g=abroad(),s=g.sim;
  unlock(g,'glasshouse');
  // The row between the two flights down the beach is one square deep.
  const t=g.tile({x:4,z:32})!;
  t.ground='restored';
  t.bloom=1;
  s.grid.touch(t);
  face(g,t,{x:4,z:31});
  equip(g,'solar');
  const goal={x:4.5,z:32.5};
  workshop(g,{op:'preview',...goal});
  const result=()=>g.preview as {done:number;reason?:string};
  assert.equal(result().done,1,result().reason);
  assert(obstruction(g,4,32,2,1),'A big machine cannot cover the whole landing');
  put(g,'pump',5,32);
  const before=JSON.stringify([g.sv.pack,g.s.machines]);
  workshop(g,{op:'preview',...goal});
  assert.match(result().reason??'',/steps/);
  workshop(g,{op:'place',...goal});
  assert.equal(JSON.stringify([g.sv.pack,g.s.machines]),before);
  assert(g.walker.walkable('g',4,32));
}
function waterTheRows(c:Client){
  const g=abroad();
  const s=g.sim;
  unlock(g,'terraces');
  g.sv.pack.biomass=0;
  mend(g,'terraces');
  g.sv.keepers.sluice={step:'request1'};
  const wide=()=>g.tile({x:17,z:-46})!;
  face(g,wide(),{x:17,z:-45});
  assert(!s.water.isWatered(wide()));
  const tank=s.water.tank(put(g,'reservoir',13,-45).id)!;
  for(let x=14;x<=20;x++)assert(s.water.pipes.lay('g',x,-45),s.water.pipes.layProblem('g',x,-45));
  s.water.fill(tank.id,400);
  s.water.tick(1);
  assert(s.water.isWatered(wide()),'A full tank irrigates both sides of a line');
  c.load(g,'terrace-fed');
  c.step(6);
  assert.equal(c.data.action.name,'Tomato and greens');
  const picked=c.use();
  assert(picked.events.some((e:any)=>e.kind==='tomato.picked'),JSON.stringify([picked.feedback,picked.action,picked.events]));
  const save=c.read();
  assert.equal(save.sv.basket?.tomato,1);
  c.load(save,'tomato-basket');
  c.step(4);
  assert.notEqual(c.data.action?.name,'Tomato and greens','Clipping and fruit share the regrowth clock');
  s.water.draw(tank.id,400);
  s.water.tick(1);
  assert(!s.water.isWatered(wide()),'A dry pipe is no use to tomatoes');
  c.load(g,'terrace-dry');
}
function onTheBeach(c:Client){
  const id='dg-sand1';
  const fresh=garden();
  const sleeping=c.load(fresh,'sleeping-sand');
  assert.equal(sleeping.island.absentPiles.length,7);
  c.step(4);
  assert(c.data.island.absentPiles.includes(id));
  const held=abroad();
  Object.assign(held.pose,{x:6.5,z:21.5});
  held.refreshRegion();
  put(held,'solar',5,18);
  c.load(held,'reserved-sand');
  c.step(4);
  assert.deepEqual([...c.data.island.absentPiles].sort(),['dg-rubble1',id],'Occupied ground and the tile under Bloombot stay free');
  const away=c.read();
  face(away,{x:6,z:21},{x:7,z:21});
  c.load(away,'one-reserved');
  c.step(4);
  assert.deepEqual(c.data.island.absentPiles,['dg-rubble1']);

  const g=abroad();
  g.sv.pack={};
  face(g,{x:6,z:21},{x:7,z:21});
  c.load(g,'dig-here');
  c.step(4);
  assert.equal(c.data.action?.id,'pile:'+id);
  assert.equal(c.data.island.absentPiles.length,0);
  for(let left=10;left>=0;left-=2){
    const e=c.use().events.find((x:any)=>x.kind==='pile.salvaged');
    assert.equal(e?.body.left,left);
    assert.equal(e?.body.material,'sand');
    if(left===6)c.load(c.read(),'half-sand');
  }
  const dug=c.read();
  assert.equal(dug.sv.pack.sand,12);
  assert.equal(dug.sv.piles[id],0);
  assert.equal(dug.sim.salvage.pileAt(6,21)?.id,id,'Empty dig sites stay visible');
  assert.equal(dug.sim.salvage.digSpots().length,7);
  const first=dug.sim.salvage.digSpots().find(p=>p.id===id)!;
  const per=dug.sim.salvage.perUnit(first);
  dug.s.time=dug.sv.since![id]+per-.65;
  c.load(dug,'out-of-sand');
  c.step(24);
  assert.equal(c.data.island.piles[id],1,'Dig refill clock');
  const storm=c.read();
  storm.sim.salvage.blowIn();
  const filled=c.load(storm,'storm-sand');
  assert(!(id in filled.island.piles),'A full site leaves the sparse save');
  assert.equal(storm.sim.salvage.left(id),12);
  console.log('Reclamation • sleeping fountain, reserved tiles, six digs, half stock, refill and storm passed');
}

export function repairs(){
  landing();
  const c=new Client();
  onTheBeach(c);
  waterTheRows(c);
  const square=abroad();
  unlock(square,'oldMarket');
  face(square,{x:30,z:13},{x:30,z:14});
  c.load(square,'quiet-market');
  // The corner beside the counter is not one of the squares it opens on to.
  const corner=square.tile({x:31,z:13})!;
  corner.ground='restored';corner.bloom=1;
  square.sim.grid.touch(corner);
  c.load(square,'market-ramp');
  for(const r of REGIONS){
    const look=abroad();
    unlock(look,r.id);
    face(look,r.lookout);
    const start=c.load(look,'telescope-'+r.id);
    assert.equal(start.action?.id,'look:'+r.lookout.id,r.id);
    const opened=c.use().native;
    assert.equal(opened?.id,'vista');
    assert.equal(opened.data.region,r.id);
    assert(c.read().sv.seen?.includes('lookout:'+r.lookout.id));
  }
  for(const w of WORKS){
    const g=abroad(),s=g.sim;
    const r=unlock(g,w.region);
    face(g,w);
    const dark=c.load(g,'broken-'+w.look);
    assert.equal(dark.action?.id,'works:'+w.region);
    assert(!dark.island.sites.find((x:{id:string})=>x.id===r.id).active);
    c.use();
    assert.equal(c.page.id,'mechanism');
    assert(c.page.rows.some((row:{name:string})=>row.name===w.dark));
    assert(c.choose(/^Find .*?(Signal Mast|Market Hall|Sea Lock|Old Cistern|Clock Tower|Rooftop Core|Great Greenhouse|Sky Observatory|Solar Spire)/).native.id==='waypoint');
    if('power' in w.need||'condenser' in w.need){
      const free=beside(g,w).filter(t=>t.x!==g.here.x||t.z!==g.here.z);
      for(const p of free){
        const t=g.tile(p)!;
        t.ground='restored';t.bloom=1;
        s.grid.touch(t);
      }
      const kind='power' in w.need?'solar':'condenser';
      for(const p of free){
        if(s.works.met(w))break;
        const check=s.build.check(kind,'g',p.x,p.z);
        if(!check.ok)continue;
        assert(s.build.place(kind,'g',p.x,p.z),w.region);
      }
      assert(s.works.met(w),'Connected '+w.region);
      c.load(g,'installed-'+w.look);
      const events=Array.from({length:7},()=>c.step()).flatMap(st=>st.events);
      assert(events.some(e=>e.kind==='works.running'&&e.body.region===r.id),'Startup '+w.region);
      assert(c.data.island.sites.find((x:{id:string})=>x.id===r.id).active);
      assert(c.read().sim.works.running(w.region));
    }
  }
  const full=abroad();
  for(const r of REGIONS){
    const g=abroad(),s=g.sim;
    unlock(g,r.id);
    mend(g,r.id);
    if(s.works.gated(r.id)) {
      assert(s.landmarks.problem(r.id)?.includes(s.works.def(r.id)!.dark));
      assert(s.works.start(r.id));
    }
    assert(!s.landmarks.problem(r.id),s.landmarks.problem(r.id));
    const at=r.landmark;
    if(r.id==='elderGrove')s.areas.landmark(r.id)!.charge=7;
    face(g,at,{x:at.x,z:at.z-1});
    const info=c.load(g,'repair-'+r.landmark.kind);
    if(r.id==='clockPlaza')assert(!info.island.brokenDial);
    if(r.id==='elderGrove')assert.equal(info.island.elderCharge,7);
    assert.equal(info.action?.id,'site:'+r.id);
    if(r.id==='elderGrove'){
      const tree=s.areas.landmark(r.id)!;
      assert(s.chains.isElder(tree));
      assert.equal(s.chains.canopyBurstRadius(tree),2);
    }
    const result=c.use();
    assert(result.events.some((e:any)=>e.kind==='landmark.woken'&&e.body.region===r.id),r.id+' '+result.feedback?.text);
    const back=c.read();
    assert.equal(back.sim.areas.fog(r.id),'cleared');
    assert.equal(back.sim.keepers.step(r.keeper),'settled');
    assert(back.sim.landmarks.has(s.keepers.def(r.keeper).reward));
    c.load(back,'green-'+r.landmark.kind);
    back.s.time=.865*DAY_SECONDS;
    c.load(back,'night-'+r.landmark.kind);
    if(r.landmark.kind==='observatory'){
      back.sv.caches.push(...BURIED_BOXES.filter((_,i)=>i%2===0).map(b=>b.id));
      c.load(back,'gold-observatory');
    }
    unlock(full,r.id);
    full.sim.works.start(r.id);
    full.sim.areas.clear(r.id,true);
    full.sim.landmarks.reward(s.keepers.def(r.keeper).reward);
    full.sv.keepers[r.keeper]={step:'settled'};
  }
  Object.assign(full.pose,{x:8.5,z:10.5,facing:Math.PI});
  const alive=c.load(full,'lit-beacons');
  assert(alive.island.beacons);
  assert(alive.island.sites.every((r:{active:boolean})=>r.active));
  const street='bs_-2_1';
  mend(full,street);
  face(full,{x:-19,z:25});
  const address=c.load(full,'green-homing');
  full.s.time=.865*DAY_SECONDS;
  c.load(full,'night-homing');
  assert.equal(address.action?.id,'homing');
  const walk=c.use().native;
  assert.equal(walk.id,'waypoint');
  assert.deepEqual([walk.data.x,walk.data.z],PARK_SET.shed.door);
  console.log('Districts • nine inspections, working solar and water systems, ten landmark deliveries, gifts and settlement passed');
}

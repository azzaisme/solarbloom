import { distToFootprint } from '../../src/core/Grid';
import { wider } from './workroom';
import { supplyHint } from './supply';
import { waterways } from './watershed';
import { chartPins } from './discovery';
import { study } from './wildlife';
import { travel, travelStops } from './spire';
import { AREA_SPECIALTY, areaPanelData } from '../../src/ui/AreaPanel';
import { pinNext, requestRows, pinRequest } from '../../src/ui/BackpackModel';
import { regionProgress } from '../../src/ui/RegionProgress';
import { REGIONS } from '../../src/data/oldcity';
import { islandRoutes } from '../../src/ui/IslandRoutes';
import { PARK } from '../../src/core/Areas';
import { Session, section, button, line, type Row } from './session';
import type { AreaMode } from '../../src/core/types';

const priorities:[AreaMode|undefined,string,string][]=[
  [undefined,'Follow the garden','Helpers decide where they’re needed most.'],
  ['bloom','Keep blooming','Helpers tend these flowers first.'],
  ['frontier','Push into the fog','Drones start with the outer edges.'],
  ['off','Leave this one to me','Drones skip this part of the garden.']
];
export function requests(g:Session,replace=false){
  const rows:Row[]=[];
  const tasks=requestRows(g.sim);
  for(const r of tasks)rows.push(button(r.keeper+'  ·  '+r.region,r.text,()=>{
    pinRequest(g.sim,r.id);g.sinceAdvice=30;requests(g,true);
  },undefined,{badge:r.pinned?'Pinned':''}));
  if(!rows.length)rows.push(line('No requests yet','As you open the island, stop and chat with the Keepers.'));
  g.show({id:'requests',name:'Things I promised',info:'Choose a request to carry on your screen.',rows},replace);
}
export function pin(g:Session){
  const r=pinNext(g.sim);
  if(r){g.say(r.keeper+'   ·   '+r.text,5.);g.sinceAdvice=30;}
  else g.say('When a Keeper asks for help, you can pin their request here.');
}
export function chart(g:Session){
  const sim=g.sim;
  const places=[PARK,...REGIONS.map(r=>r.id)].map(id=>{
    const r=REGIONS.find(r=>r.id===id);
    const data=regionProgress(sim,id);
    const [x,z]=r?.gate.cells[0]??[8,8];
    const sealed=r&&!sim.gates.isOpen(r.gate.id);
    const detail=areaPanelData(sim,id);
    return {...data,id,x,z,sealed,fog:detail.fog,region:detail.type,
      landmark:r?.landmark,track:r?.gate.cells,
      note:r&&sealed ? sim.gates.problem(r.gate)??'Come to the gate to open it.':data.works?.text??AREA_SPECIALTY[detail.type],
      ready:detail.ready,machines:detail.machines};
  });
  g.signal('chart',{stops:travelStops(g),places,routes:islandRoutes(sim),finds:chartPins(g)});
}
export function district(g:Session,id:string,replace=false){
  if(id!==PARK&&!REGIONS.some(r=>r.id===id))return;
  const {sim}=g;
  const detail=areaPanelData(sim,id);
  const data=regionProgress(sim,id);
  const rows:Row[]=[
    line('Living ground',detail.fog==='cleared'?'Clear skies':detail.fog==='frontier'?'Thick fog':'Look for the landmark.',
      {badge:data.restored+' / '+data.target,bar:data.green/Math.max(1,data.target)})
  ];
  for(const stop of travelStops(g)){
    if(stop.id===id||(id==='spireHeights'&&stop.id==='tower-glass-roof'))
      rows.push(button('Travel to '+stop.name,'Leave a trail of petals as you arrive.',()=>travel(g,stop.id)));
  }
  if(data.works)rows.push(line('Regional works',data.works.text,{badge:data.works.running?'Running':'Waiting'}));
  const r=REGIONS.find(r=>r.id===id);
  if(r){
    const gate=r.gate;
    const shut=!sim.gates.isOpen(gate.id);
    const [x,z]=gate.cells[0];
    const label=shut?'Gate to '+r.name:r.landmark.name;
    const work=sim.works.def(id);
    if(work&&detail.fog!=='hidden')rows.push(button('Find '+work.name,sim.works.running(id)?work.running:work.goal,()=>{
      g.close();g.signal('waypoint',{x:work.x,z:work.z,name:work.name});
    }));
    const who=sim.keepers.def(r.keeper);
    if(sim.landmarks.has(who.reward))rows.push(line(who.name+'’s gift',who.rewardText));
    rows.push(button('Find the '+label,shut?sim.gates.problem(gate)??'Open the way here.':r.name,()=>{
      g.close();g.signal('waypoint',{x:shut?x:r.landmark.x,z:shut?z:r.landmark.z,name:label});
    }));
  }
  rows.push(button('Wildlife notebook','What grows here and who it brings.',()=>study(g,id)));
  rows.push(...waterways(g,id));
  const bench=sim.bench.at,hint=wider(g);
  if(hint&&bench&&detail.fog!=='hidden'&&data.restored<data.target){
    rows.push(button('Find the workbench',hint,()=>{
      g.close();g.signal('waypoint',{x:bench.x,z:bench.z,name:'Workbench'});
    }));
  }
  if(!sim.decay.cozyMode&&g.s.areas[id]&&detail.fog!=='hidden'){
    const thirsty=sim.areas.tiles(id).filter(t=>sim.decay.thirsty(t))
      .sort((a,b)=>(a.drySince??0)-(b.drySince??0));
    const first=thirsty[0];
    if(first){
      const wilt=thirsty.filter(t=>sim.decay.wilting(t)).length;
      rows.push(button(wilt?'Wilting flowers':'Dry ground','Pulse a dry patch to water it. Run pipes through the beds to keep them green.',()=>{
        g.close();g.signal('waypoint',{x:first.x,z:first.z,name:'Dry ground'});
      },undefined,{badge:wilt?wilt+' wilting':thirsty.length+' dry'}));
    }
  }
  const share=sim.areas.shareTarget(id);
  const done=g.s.areas[id]?.byBot??0;
  if(share>0)rows.push(line('Ground I’ve mended myself',sim.areas.shareMet(id)?'My helpers can work here now.':'I’ll need to start the garden before the helpers join in.',
    {bar:done/share,badge:done+' / '+share}));
  if(g.s.areas[id]){
    rows.push(section('Drone priorities'));
    for(const [mode,name,info] of priorities){
      rows.push(button(name,info,()=>{
        sim.areas.setMode(id,mode);
        district(g,id,true);
      },undefined,{badge:sim.areas.mode(id)===mode?'Active':''}));
    }
  }
  if(r&&detail.fog!=='hidden'){
    const count=REGIONS.filter(place=>g.sv.seen?.includes('lookout:'+place.lookout.id)).length;
    const again=g.sv.seen?.includes('lookout:'+r.lookout.id);
    const text=again?'Look through the telescope again.':'See the island through the old telescope.';
    const stars=REGIONS.filter(place=>g.sv.seen?.includes('beacon:'+place.id)).length;
    rows.push(button(again?'Back to the lookout':'Find the lookout',text+'   '+count+'/10 lookouts   ·   '+stars+'/10 beacons',()=>{
      g.close();g.signal('waypoint',{x:r.lookout.x,z:r.lookout.z,name:r.name+' lookout'});
    }));
  }
  g.show({id:'district',name:data.name,info:AREA_SPECIALTY[detail.type],rows},replace);
}

/** The same reach and job checks as the works themselves. Retain the
 * explanation after a repair so a returning player knows what changed. */
export function mechanism(g:Session,id:string){
  const {sim}=g;
  const r=REGIONS.find(region=>region.id===id);
  const st=sim.works.status(id);
  if(!r||!st||sim.areas.fog(id)==='hidden')return;
  const w=st.def;
  const awake=sim.areas.fog(id)==='cleared';
  const rows:Row[]=[line(st.running?w.running:w.dark,st.running?w.then:w.how,{badge:st.running?w.done:w.needs})];
  if(!st.running){
    if(st.power){
      const node=sim.works.node(id)!;
      const net=sim.power.networkOf(node);
      const served=Math.min(1,sim.power.servedShare(node));
      const pct=Math.round(100*served);
      const count=(n:number)=>String(Math.round(10*n)/10);
      rows.push(line('Power at the machine',
        count(net?.supply??0)+' W generated   ·   '+count(net?.demand||sim.power.draw(node))+' W needed',
        {badge:pct+'%',bar:served}));
      if(served<1)rows.push(line('Getting it started',supplyHint(g,net)));
    }
    if(w.kind==='drones'){
      const hubs=sim.machinesOfType('droneHub').filter(h=>h.roofId==='g'&&(!h.project||h.project.stage>=3))
        .filter(h=>distToFootprint(w.x,w.z,h.x,h.z,h.size)<=sim.drones.radius(h));
      const jobs=sim.state.drones.filter(d=>hubs.some(h=>h.id===d.hubId&&sim.power.isPowered(h)&&
        (!('job' in w.need)||!w.need.job||sim.roles.roleFor(d,h)===w.need.job)));
      rows.push(line('Helpers in reach',!hubs.length?'No hub reaches this spot.':
        !hubs.some(h=>sim.power.isPowered(h))?'The hub is close enough. Check its power.':
        jobs.length?'Someone is on the way.':'Check the jobs at the hub.',{badge:String(jobs.length)}));
    }
    const water=w.kind==='water';
    rows.push(button(water?'Trace the water':'Trace the power',undefined,()=>{
      g.close();g.signal('network',{type:water?'water':'power'});
    }));
  }
  const who=sim.keepers.def(r.keeper);
  rows.push(section(r.name));
  if(!awake){
    const why=sim.landmarks.problem(id);
    rows.push(button('Find '+r.landmark.name.replace(/^(?!The )/,'the '),why??g.describe(sim.keepers.wants(r.keeper)??{}),()=>{
      g.close();g.signal('waypoint',{x:r.landmark.x,z:r.landmark.z,name:r.landmark.name});
    }));
    if(sim.keepers.step(r.keeper)!=='landmark')rows.push(button('Find '+who.name,undefined,()=>{
      g.close();g.signal('waypoint',{x:who.x,z:who.z,name:who.name});
    }));
  }else rows.push(line(r.landmark.name,who.rewardText));
  rows.push(button('Local progress',undefined,()=>district(g,id)));
  g.show({id:'mechanism',name:w.name.replace(/^the /,'').replace(/^./,c=>c.toUpperCase()),info:r.name,rows});
}

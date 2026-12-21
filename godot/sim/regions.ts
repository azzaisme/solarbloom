import { chartPins } from './discovery';
import { study } from './wildlife';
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
  g.signal('chart',{places,routes:islandRoutes(sim),finds:chartPins(g)});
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
  if(data.works)rows.push(line('Regional works',data.works.text,{badge:data.works.running?'Running':'Waiting'}));
  const r=REGIONS.find(r=>r.id===id);
  if(r){
    const gate=r.gate;
    const shut=!sim.gates.isOpen(gate.id);
    const [x,z]=gate.cells[0];
    const label=shut?'Gate to '+r.name:r.landmark.name;
    rows.push(button('Find the '+label,shut?sim.gates.problem(gate)??'Open the way here.':r.name,()=>{
      g.close();g.signal('waypoint',{x:shut?x:r.landmark.x,z:shut?z:r.landmark.z,name:label});
    }));
  }
  rows.push(button('Wildlife notebook','What grows here and who it brings.',()=>study(g,id)));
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
  g.show({id:'district',name:data.name,info:AREA_SPECIALTY[detail.type],rows},replace);
}

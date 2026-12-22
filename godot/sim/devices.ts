import type { MachineData, ItemId, DroneRole } from '../../src/core/types';
import { digesterRows } from './horticulture';
import { MACHINES, machineName, tierOf } from '../../src/data/machines';
import { AUTOMATION, HAND_JOBS, type RouteItem } from '../../src/data/automation';
import { supplyHint } from './supply';
import { TUNING } from '../../src/data/tuning';
import { ITEM_IDS } from '../../src/data/items';
import { ROLE_INFO, ROLES } from '../../src/gameplay/DroneRoles';
import { Session, type Row, button, line, section, costs, itemName, secs, dist, title } from './session';

const fmt=(n:number)=>String(Math.round(n*10)/10);
const pct=(n:number)=>Math.round(n*100)+'%';
const watts=(n:number)=>fmt(n)+' W';
const place=(m:MachineData)=>m.x+', '+m.z;
const crateName=(g:Session,id:string)=>'Crate '+(g.sim.automation.crates().findIndex(c=>c.id===id)+1);
const loadName=(item:RouteItem)=>item==='all'?'Any supply':itemName(item);

function trace(g:Session,type:'water'|'power'){
  g.close();
  g.signal('network',{type});
}

function gridRows(g:Session,m:MachineData):Row[] {
  const {power:p}=g.sim;
  const net=p.networkOf(m);
  const rows:Row[]=[];
  const role=p.roleOf(m);
  if(!role)return rows;
  if(p.isTripped(m))rows.push(button('Reset the breaker','Switch the machine back on.',()=>{
    if(p.reset(m))g.say('Breaker reset.');
  }));
  if(role.source)rows.push(line('Output',m.boostUntil>g.sim.time?'Bloom boost for '+secs(m.boostUntil-g.sim.time):'Power produced now.',{badge:watts(p.output(m))}));
  if(role.consumer) {
    const load=p.draw(m);
    rows.push(line('Power',load?watts(load)+' requested.':'This device is resting.',{badge:load?p.isPowered(m)?'On':pct(p.servedShare(m)):'Idle',bar:load?p.servedShare(m):undefined}));
  }
  if(role.battery) {
    const store=p.stored(m);
    rows.push(line('Battery',fmt(store.stored)+' / '+fmt(store.capacity)+' watt-seconds',{bar:store.stored/Math.max(1,store.capacity)}));
  }
  if(net){
    const short=net.demand-net.supply+Math.min(0,net.batteryFlow);
    const summary=watts(net.supply)+' generated   ·   '+watts(net.demand)+' needed';
    rows.push(button('Check the circuit',summary,()=>diagram(g,m),undefined,{badge:short>.01?watts(short)+' short':'Connected'}));
    if(net.served+.01<net.demand)rows.push(line('Power shortage',supplyHint(g,net)));
    rows.push(button('Trace power lines','See which grid supplies each machine.',()=>trace(g,'power')));
  }
  if(role.pole)rows.push(line('Connections',g.sim.relays.linked(m).length+' links   ·   reaches '+fmt(g.sim.relays.range(m))+' squares'));
  return rows;
}

function diagram(g:Session,m:MachineData){
  const p=g.sim.power,n=p.networkOf(m)!;
  const rows:Row[]=[];
  for(const [group,nodes] of [['Generating',n.sources],['Storing',n.batteries],['Drawing power',n.consumers],['Relays',n.poles]] as const){
    if(!nodes.length) continue;
    rows.push(section(group));
    for(const node of nodes) {
      const real=g.sim.machine(node.id);
      const name=real?machineName(real):node.id==='research-station'?'Research station':title(node.type);
      const badge=group==='Storing'?pct(p.level(node)):group==='Generating'?watts(p.output(node)):group==='Drawing power'?watts(p.draw(node)*p.servedShare(node)):'';
      const where='At '+node.x+', '+node.z;
      const description=p.isTripped(node)?'Breaker tripped':group==='Drawing power'&&p.draw(node)>0&&!p.isPowered(node)?'Waiting for '+watts(p.draw(node)):undefined;
      rows.push(button(name,[where,description].filter(Boolean).join('    ·    '),()=>{
        g.close();g.signal('waypoint',{x:node.x,z:node.z,name});
      },undefined,{badge}));
    }
  }
  g.show({id:'grid:'+n.id,name:'On this circuit',info:'Choose a device to follow the leaves to it.',rows});
}

function pipeRows(g:Session,m:MachineData):Row[]{
  const {water:w}=g.sim,p=w.pipes;
  const rows:Row[]=[];
  const isPump=!!p.pumpSpec(m.type);
  if(!isPump&&m.type!=='reservoir'&&m.type!=='desalination')return rows;
  const nets=p.netsOf(m);
  const tank=w.tank(m.id)??w.plantTank(m.id);
  if(tank)rows.push(line('Stored water',fmt(w.amountOf(tank.id))+' / '+fmt(tank.capacity)+' units',
    {badge:pct(w.levelOf(tank.id)),bar:w.levelOf(tank.id)}));
  if(isPump){
    const source=p.pumpSource(m);
    const state=!source?'The intake is dry.':!nets.length?'Lay pipe against this machine.':!p.powered(m)&&!p.pumpLive(m)?'Waiting for power.':p.moving(m)?'Moving water.':'At rest. Check the tanks on the line.';
    rows.push(line('Intake',state,{badge:source?pct(w.levelOf(source.id)):undefined}));
  }
  for(const net of nets){
    const wet=net.tiles.filter(key=>{const [x,z]=key.split(',').map(Number);return p.carries(x,z);}).length;
    rows.push(line('Water line',wet+' of '+net.tiles.length+' sections wet   ·   '+net.tanks.length+' tanks',{bar:wet/net.tiles.length}));
  }
  rows.push(button('Follow the water','Check each section and see which way water flows.',()=>trace(g,'water')));
  return rows;
}

export function inspect(g:Session,m:MachineData) {
  const s=g.sim;
  if(m.type==='crate'){crate(g,m);return;}
  g.page(()=>{
    const rows:Row[]=[];
    if(m.type==='charger')rows.push(button('Meditate','Rest here while the pad charges Bloombot.',()=>{
      if(s.rest.meditate(m))g.close();
    },s.chargers.docked()!==m?'Come a little closer.':undefined));
    if(m.type==='droneHub')rows.push(...hubRows(g,m));
    if(m.type==='assembler')rows.push(...assemblyRows(g,m));
    if(m.type==='bioDigester')rows.push(...digesterRows(g,m));
    if(m.type==='cultivator')rows.push(line('Supplies',supply(g,m,'cultivator')));
    if(m.type==='solar'&&m.starter)rows.push(line('The old drone',s.drones.oldAsleep?'Asleep in the lamp.':'Following Bloombot between jobs.'));
    rows.push(...pipeRows(g,m),...gridRows(g,m));
    if(!rows.length)rows.push(line('Location',place(m)));
    return {id:'inspect:'+m.id,name:machineName(m),info:MACHINES[m.type].blurb,rows};
  });
}

function supply(g:Session,m:MachineData,role:DroneRole|'cultivator') {
  const f=g.sim.droneFuel,need=f.supply(role);
  const lack=f.short(m,role);
  const stock=[watts(need.power),need.water?fmt(need.water)+' water':'',need.biomass?fmt(need.biomass)+' Greens':''].filter(Boolean).join('   ·   ');
  const hint=lack==='power'?'Connect a generator.':lack==='water'?'Run a wet pipe alongside.':lack==='biomass'?'Put Greens in a nearby chest.':'';
  return [stock,hint].filter(Boolean).join('   ·   ');
}

function hubRows(g:Session,m:MachineData){
  const {roles:r,drones:d}=g.sim;
  const rows:Row[]=[];
  for(let slot=1;slot<=(tierOf(m)>=2?2:1);slot++){
    const job=slot===2?m.role2??r.roleOf(m):r.roleOf(m);
    rows.push(button((slot===2?'Second job':'Choose a job')+'  ·  '+ROLE_INFO[job].name,
      supply(g,m,job),()=>roles(g,m,slot)));
  }
  rows.push(button('Watch the flights','See which patch needs help and where each basket is going.',()=>{
    g.close();
    g.signal('network',{type:'flights',hub:m.id});
  }));
  const crew=g.s.drones.filter(x=>x.hubId===m.id&&!x.swarm);
  rows.push(line('Service area',fmt(d.radius(m))+' squares from home'+(crew.length?'   ·   '+fmt(d.speedOf(crew[0]))+' squares per second':'')));
  for(const [i,unit] of crew.entries()){
    const job=r.roleFor(unit,m);
    const label=ROLE_INFO[job].name+'  ·  '+title(d.statusOf(unit));
    const about=unit.jobs+' jobs finished'+(unit.cargo?.length?'   ·   '+unit.cargo.map(p=>p.n+' '+itemName(p.item)).join(', ')+' aboard':'');
    if(tierOf(m)>=3 && i<TUNING.super.megahub.drones)rows.push(button(label,about,()=>roles(g,m,1,i)));
    else rows.push(line(label,about));
  }
  return rows;
}
function roles(g:Session,m:MachineData,slot:number,individual?:number) {
  const r=g.sim.roles;
  const rows:Row[]=ROLES.map(role=>{
    const check=r.check(m.id,role,slot);
    const def=ROLE_INFO[role];
    return button(def.name,def.job+'  ·  '+supply(g,m,role),()=>{
      if(individual===undefined?r.choose(m.id,role,slot):r.chooseForDrone(m.id,individual,role)){
        g.say(def.name+' will take the next job.');g.refreshWorld=true;g.back();
      }
    },check.reason,{badge:check.price?check.price+' Greens':'Ready'});
  });
  if(individual!==undefined)rows.push(button('Use the hub’s job','Return to the shared job.',()=>{
    if(r.chooseForDrone(m.id,individual,undefined))g.back();
  }));
  g.show({id:'roles:'+m.id,name:individual===undefined?'Choose a job':'Drone '+(individual+1),info:'A refit is paid once per hub. A drone finishes the job it started.',rows});
}

export function crate(g:Session,m:MachineData){
  const a=g.sim.automation,inventory=g.sim.inventory;
  g.page(()=>{
    const rows:Row[]=[
      button('Courier routes','Send supplies to other crates.',()=>delivery(g,m),undefined,{badge:String(a.routes().filter(r=>r.from===m.id||r.to===m.id).length)}),
      section('Move supplies')
    ];
    const ids=ITEM_IDS.filter(i=>inventory.count(i)||a.count(m.id,i));
    if(!ids.length)rows.push(line('Empty','Bring supplies in your pack, or send a courier here.'));
    for(const id of ids)rows.push(button(itemName(id),'Pack  '+inventory.count(id)+'    ·    Crate  '+a.count(m.id,id),()=>transfer(g,m,id)));
    return {id:'crate:'+m.id,name:crateName(g,m.id),info:place(m)+'    ·    '+a.load(m.id)+' / '+AUTOMATION.crate.capacity+' pieces',rows};
  });
}
function transfer(g:Session,m:MachineData,id:ItemId){
  const a=g.sim.automation,inv=g.sim.inventory;
  g.page(()=>{
    const pocket=inv.count(id),box=a.count(m.id,id);
    const rows:Row[]=[];
    for(const deposit of [true,false]){
      const max=deposit?Math.min(pocket,a.room(m.id)):Math.min(box,inv.room(id));
      if(!max)continue;
      for(const n of new Set([1,Math.min(10,max),max])){
        const direction=deposit?'Put in ':'Take out ';
        rows.push(button(direction+n,'Pack  '+(pocket+(deposit?-n:n))+'    ·    Crate  '+(box+(deposit?n:-n)),()=>{
          const moved=deposit?a.fill(m.id,id,n):a.empty(m.id,id,n);
          if(moved)g.say((deposit?'Stored ':'Took ')+moved+' '+itemName(id));
        }));
      }
    }
    if(!rows.length)rows.push(line('No space','Make room in the crate or your pack.'));
    return {id:'transfer:'+id,name:itemName(id),info:'Pack  '+pocket+'    ·    Crate  '+box,rows};
  });
}

function delivery(g:Session,m:MachineData){
  const a=g.sim.automation;
  g.page(()=>{
    const rows:Row[]=[];
    if(!a.handDone('carry'))rows.push(line('Carry by hand first',HAND_JOBS.carry.name,{badge:a.handCount('carry')+' / '+HAND_JOBS.carry.times}));
    const routes=a.routes().filter(r=>r.from===m.id||r.to===m.id);
    for(const route of routes) {
      const outgoing=route.from===m.id,peer=outgoing?route.to:route.from;
      const available=a.hubsFor(route).length;
      const label=(outgoing?'To ':'From ')+crateName(g,peer);
      rows.push(button(label,loadName(route.item)+'    ·    '+(available?available+' hubs in range':'Needs a Courier hub in reach of both crates'),()=>editRoute(g,route.id,label)));
    }
    const peers=a.crates().filter(x=>x!==m).sort((x,y)=>dist(x,m)-dist(y,m));
    if(!peers.length)rows.push(line('Add a second crate','Routes need a crate at each end.'));
    else rows.push(section('Send from here'));
    for(const box of peers)rows.push(button(crateName(g,box.id),place(box)+'    ·    '+fmt(dist(box,m))+' squares away',()=>{
      filterItems(g,m.id,item=>{
        const result=a.addRoute(m.id,box.id,item);
        if(result.id){g.refreshWorld=true;g.back();}
        else g.say(result.why??'Could not send supplies.');
      });
    },a.routeProblem(m.id,box.id),{badge:a.load(box.id)+' pieces'}));
    return {id:'routes:'+m.id,name:'Courier routes',info:crateName(g,m.id)+'    ·    '+a.carry()+' per trip',rows};
  });
}

function editRoute(g:Session,id:string,name:string){
  const a=g.sim.automation;
  g.page(()=>{
    const r=a.routes().find(x=>x.id===id)!;
    return {id:'edit:'+id,name,rows:[
      button('Change cargo',loadName(r.item),()=>filterItems(g,r.from,item=>{
        if(a.setRouteItem(id,item)){g.refreshWorld=true;g.back();}
      })),
      button('End this route','The courier puts down any cargo it is carrying.',()=>{
        if(a.removeRoute(id)){g.refreshWorld=true;g.back();}
      })
    ]};
  });
}
function filterItems(g:Session,from:string,choose:(item:RouteItem)=>void){
  const a=g.sim.automation;
  const available=ITEM_IDS.filter(id=>a.count(from,id));
  const rows:Row[]=[button('Any supply','Carry whatever is available.',()=>choose('all'))];
  for(const id of [...available,...ITEM_IDS.filter(i=>!available.includes(i))]){
    rows.push(button(itemName(id),undefined,()=>choose(id),undefined,{badge:a.count(from,id)+' here'}));
  }
  g.show({id:'filter',name:'What will the courier carry?',rows});
}

function assemblyRows(g:Session,m:MachineData) {
  const a=g.sim.automation;
  const recipe=a.recipeOf(m);
  const running=a.working(m);
  const rows:Row[]=[line('Assembly',running?'Making '+itemName(recipe!):a.assemblerProblem(m)??'Ready to start.')];
  rows.push(button('Choose a recipe',recipe?itemName(recipe):'No recipe yet.',()=>{
    const recipes=g.sim.crafting.itemRecipes().map(r=>button(itemName(r.id)+' × '+r.makes,costs(r.cost),()=>{
      if(a.setRecipe(m,r.id))g.back();
    },undefined,{badge:secs(r.seconds)}));
    if(recipe)recipes.push(button('Stop assembly','Return the parts for this batch.',()=>{if(a.setRecipe(m,undefined))g.back();}));
    g.show({id:'assembly:'+m.id,name:'Make automatically',info:'Changing the recipe returns the parts in use.',rows:recipes});
  }));
  for(const which of ['input','output'] as const){
    const current=a.io(m)[which],near=a.cratesBeside(m);
    rows.push(button(which==='input'?'Take parts from':'Send finished pieces to',current?crateName(g,current.id):'No crate connected.',()=>{
      const options=near.map(box=>button(crateName(g,box.id),place(box),()=>{
        if(a.setCrate(m,which,box.id))g.back();
      },undefined,{badge:a.load(box.id)+' pieces'}));
      options.push(button('Nearest crate','Choose automatically.',()=>{if(a.setCrate(m,which,undefined))g.back();}));
      g.show({id:'io:'+m.id+which,name:'Choose a crate',rows:options});
    },near.length?undefined:'Build a supply crate alongside.'));
  }
  return rows;
}

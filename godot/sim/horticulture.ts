import type { MachineData } from '../../src/core/types';
import type { Bed } from '../../src/gameplay/FarmSystem';
import { isExtra, isHome } from '../../src/gameplay/FarmExtras';
import { CROPS, PLANTER, type CropId } from '../../src/data/crops';
import { BEEHIVE, HOMES, MUSHROOM_LOG, WORM_BIN, ORCHARD } from '../../src/data/farmExtras';
import { FRUITS, FRUIT_IDS } from '../../src/data/fruit';
import { COMPOST, DIGESTER } from '../../src/data/compost';
import { machineName } from '../../src/data/machines';
import { PLOT_WORK_TUNING } from '../../src/data/cozy';
import type { PlotSpot } from '../../src/core/Plots';
import { DAY_SECONDS } from '../../src/data/time';
import { Session, type Row, section, button, line, title, itemName, costs } from './session';
import type { Offer } from './interact';

const progress=(n:number)=>Math.floor(100*n)+'%';
const days=(n:number)=>n<.99?Math.ceil(n*24)+' game hours':n.toFixed(1)+' days';
const names=(a:string[])=>a.map(x=>title(x).toLowerCase()).join(', ');
const hybrid=(id:CropId,cross?:CropId)=>CROPS[id].name+(cross?' × '+CROPS[cross].name:'');

function payoff(g:Session,n:number,id:string){
  if(n>0){g.say('+'+n+' '+itemName(id));g.close();}
}

function cropName(g:Session,m:Bed){
  const v=g.sim.farm.bed(m);
  return v.crop?hybrid(v.crop as CropId,v.cross as CropId|undefined):m.type==='soil'?'Farm soil':'Planter';
}

function harvest(g:Session,m:Bed) {
  const result=g.sim.farm.harvest(m);
  if(!result)return;
  g.say(['food','biomass','seeds'].flatMap(k=>{
    const n=result[k as keyof typeof result];
    return n?['+'+n+' '+itemName(k)]:[];
  }).join('    '));
  g.close();
}

function gardenBed(g:Session,m:Bed){
  const f=g.sim.farm;
  g.page(()=>{
    const st=f.bed(m),lk=f.look(m);
    const rows:Row[]=[];
    const dry=f.thirst(m),fed=f.fertilised(m);
    const note=dry==='none'?'Dry soil. Bring a pipe close, or wait for rain.':dry?'The water nearby is too low.':'Watered';
    if(lk.crop){
      const d=CROPS[lk.crop];
      const hard=d.needs.filter(id=>!f.likeMet(m,id));
      const advice=lk.ripe?'This crop is ready.':lk.wilting?note:lk.resting?'Waiting for '+names(hard)+'.':
        'About '+days((1-lk.progress)*d.days/lk.rate)+' at this rate.';
      if(lk.ripe)rows.push(button('Harvest',costs(d.harvest),()=>harvest(g,m)));
      rows.push(line(lk.ripe?'Ripe':lk.wilting?'Wilting':lk.resting?'Resting':'Growing',advice,{bar:lk.progress,badge:progress(lk.progress)}));
      if(lk.unmet.length)rows.push(line('Faster with',names(lk.unmet)));
      if(lk.met.length)rows.push(line('Happy with',names(lk.met)));
    }
    const boosts=[fed?'Fertile':undefined,f.pollinated(m)?'Pollinated':undefined,g.sim.farmExtras.pondFeeds(m)?'Fed by fish':undefined].filter(Boolean);
    if(boosts.length)rows.push(line('Helping this bed',boosts.join('    ·    ')));
    if(!lk.crop) {
      rows.push(button('Choose seeds',PLANTER.seedCost+' Seed to plant. Check which crops suit the spot.',()=>varieties(g,m),undefined,{badge:String(f.known().length+f.crosses().length)}));
    }
    if(dry)rows.push(button('Trace the nearest pipe','Look for a red gap in the line.',()=>{g.close();g.signal('network',{type:'water'});}));
    rows.push(section('Tend this bed'));
    const pay={fertiliser:PLANTER.feedCost};
    if(!st.fed)rows.push(button('Feed the soil',g.describe(pay),()=>{
      if(f.feed(m))g.say('Fertilised until the next harvest.');
    },g.sim.inventory.canPay(pay)?undefined:'Needs Fertiliser'));
    for(const kind of ['trellis','flooded'] as const) {
      const name=kind==='trellis'?'A trellis for climbing crops':'A flooded bed for rice';
      const cost=PLANTER.extras[kind];
      if(st[kind])rows.push(line(name,'In place'));
      else rows.push(button(name,g.describe(cost),()=>{
        if(f.addExtra(m,kind))g.say('In place.');
      },g.sim.inventory.canPay(cost)?undefined:'Needs '+costs(cost)));
    }
    return {id:'grow:'+m.id,name:cropName(g,m),info:note,rows};
  });
}

function varieties(g:Session,m:Bed){
  const f=g.sim.farm;
  const rows:Row[]=[];
  function seed(crop:CropId,cross?:CropId) {
    const c=CROPS[crop];
    const hard=c.needs.filter(l=>!f.likeMet(m,l));
    const likes=c.likes.filter(l=>!f.likeMet(m,l));
    const suit=hard.length?'Needs '+names(hard):likes.length?'Likes '+names(likes):f.isWatered(m)?'A good spot':'Needs water';
    return button(hybrid(crop,cross),c.use+'    ·    '+suit,()=>{
      if(f.plant(m,crop,cross)){
        g.say(hybrid(crop,cross)+' planted.');
        g.close();
      }
    },f.plantProblem(m,crop,cross),{badge:days(c.days)});
  }
  for(const id of f.known())rows.push(seed(id));
  if(f.crosses().length)rows.push(section('Crossbreeds'));
  for(const [a,b] of f.crosses())rows.push(seed(a,b));
  g.show({id:'seeds:'+m.id,name:'Choose seeds',info:g.describe({seeds:PLANTER.seedCost})+'   ·   Times assume ideal conditions.',rows});
}

function compost(g:Session,m:MachineData) {
  const c=g.sim.compost,inv=g.sim.inventory;
  g.page(()=>{
    const s=c.bin(m);
    const rows:Row[]=[];
    const load=s.feed??0;
    rows.push(line('Breaking down',fmt(load)+' / '+COMPOST.feedCapacity+' scraps    ·    '+fmt(c.speed(m))+'× speed',
      {bar:Math.min(1,(s.work??0)/COMPOST.compostDays)}));
    for(const key of ['biomass','food','fruit'] as const) {
      const n=key==='fruit'?FRUIT_IDS.reduce((a,f)=>a+inv.count(f),0):inv.count(key);
      const worth=key==='biomass'?1:COMPOST.foodWorth;
      const add=Math.min(n,Math.floor(c.room(m)/worth+1e-9));
      rows.push(button('Add '+(key==='fruit'?'fruit':itemName(key)),n+' in pack',()=>{
        const amount=c.fill(m,key);
        if(amount)g.say(amount+' added to the bin.');
      },!n?'None in your pack':!add?'The bin is full':undefined,{badge:'+'+fmt(add*worth)}));
    }
    rows.push(section('Let compost mature into fertiliser'));
    for(const item of ['compost','fertiliser'] as const) {
      const count=Math.floor(s[item]??0);
      rows.push(button('Take '+itemName(item),count+' ready',()=>{
        const n=c.take(m,item);
        if(n)g.say('+'+n+' '+itemName(item));
      },!count?'Still working':!inv.room(item)?'No room in your pack':undefined,
      {bar:item==='compost'&&count?Math.min(1,(s.ripen??0)/COMPOST.matureDays):undefined}));
    }
    rows.push(button('Return compost','Let it mature here.',()=>{
      const n=c.returnCompost(m);
      g.say(n?n+' returned to the bin.':'The bin is full.');
    },inv.count('compost')?undefined:'No Compost in your pack'));
    return {id:'bin:'+m.id,name:'Compost bin',info:'Three scraps make one Compost. Food and fruit break down richer.',rows};
  });
}
const fmt=(n:number)=>String(Math.round(10*n)/10);
export function digesterRows(g:Session,m:MachineData){
  const c=g.sim.compost;
  const n=c.fuel(m);
  return [
    line(title(c.mood(m)),fmt(n)+' / '+DIGESTER.capacity+' Greens    ·    '+fmt(c.supplying(m))+' W supplied',{bar:n/DIGESTER.capacity}),
    button('Feed Greens','Add up to '+Math.max(0,Math.floor(DIGESTER.capacity-n))+' from your pack.',()=>{
      const count=c.feed(m);
      if(count)g.say('Added '+count+' Greens.');
    },n>=DIGESTER.capacity?'Already full':!g.sim.inventory.count('biomass')?'No Greens in your pack':undefined),
  ];
}

function houseWild(g:Session,m:MachineData){
  const x=g.sim.farmExtras;
  g.page(()=>{
    const st=x.st(m),ready=Math.floor(st.ready??0);
    const rows:Row[]=[];
    switch(m.type){
      case 'beehive': {
        const count=x.flowersNear(m,BEEHIVE.reach);
        rows.push(line(x.hiveSettled(m)?'The hive is humming.':'Grow flowers close by.',
          count+' of '+BEEHIVE.minFlowers+' flower patches nearby.',{bar:Math.min(1,count/BEEHIVE.minFlowers)}));
        rows.push(button('Collect honey',ready+' of '+BEEHIVE.honeyCapacity+' combs ready.',()=>payoff(g,x.takeHoney(m),'honey'),ready?undefined:'No honey yet.'));
        break;
      }
      case 'orchard': {
        const name=FRUITS[x.fruitOf(m)].name;
        const season=x.seasonRule(m);
        const time=x.daysToRipe(m);
        rows.push(line(name+'    ·    '+title(x.fruitPhase(m)),x.fruitReady(m)?x.fruitYield(m)+' ready.':season.ripens&&isFinite(time)?'About '+days(time)+' to ripen.':'Waiting for the season to turn.',
          {bar:x.fruitPhase(m)==='young'?x.treeGrowth(m):x.ripeness(m)}));
        rows.push(button('Prune','Trimming the branches brings back a full crop and gives Timber.',()=>payoff(g,x.prune(m),'timber'),
          x.overgrown(m)?undefined:'The branches are healthy.'));
        break;
      }
      case 'mushroomLog':
        rows.push(line(x.logShaded(m)?'In the shade':'Move a tree or a shelter close by.',(st.flushes??0)+' more crops before this log needs compost.'));
        rows.push(button('Add compost',g.describe({compost:MUSHROOM_LOG.compost}),()=>{if(x.inoculate(m))g.say('The first pins will appear in shade.');},
          st.flushes?'Already fed':undefined));
        rows.push(button('Gather mushrooms',ready+' crops ready.',()=>payoff(g,x.pickMushrooms(m),'food'),ready?undefined:'Nothing to gather yet.'));
        break;
      case 'wormBin':
        rows.push(line('Worms',st.fed?'Enough food for '+days(st.fed)+'.':'Feed the worms to speed up neighbouring bins.',{bar:(st.fed??0)/WORM_BIN.maxDays}));
        rows.push(button('Feed worms',g.describe({biomass:WORM_BIN.feedCost}),()=>{if(x.feedWorms(m))g.say('The worms are working.');}));
        break;
      case 'fishPond':
        rows.push(line(x.pondFilled(m)?'Full of life':'Needs water','Fish enrich the soil in beds nearby. A pipe can connect more beds.',{bar:x.pondLevel(m)}));
        rows.push(button('Water lines','Trace a pipe from the pond.',()=>{g.close();g.signal('network',{type:'water'});}));
        break;
      default:
        if(isHome(m.type)){
          const home=HOMES[m.type];
          rows.push(line(home.creature+'    ·    '+(x.occupied(m)?x.creatureOut(m)?'Visiting':'Settled':'Waiting'),home.wants));
          for(const need of home.needs)rows.push(line(title(need),undefined,{badge:x.habitat(m,need)?'Ready':'Missing'}));
        }
    }
    return {id:'garden:'+m.id,name:machineName(m),rows};
  });
}

function plotMenu(g:Session,p:PlotSpot) {
  const cozy=g.cozy;
  const list=cozy.choices(p);
  const now=cozy.choice(p.id);
  const rows=list.map(({option:o,hint,fresh})=>button(o.name,o.blurb,()=>{
    const problem=cozy.choose(p.id,o.id);
    if(problem)g.say(problem);
    else {g.close();g.refreshWorld=true;g.walker.settle(g.p);}
  },hint,{badge:now?.id===o.id?'Here':fresh?'New':undefined}));
  if(now)rows.push(button('Leave open','Clear this plot and keep the ground green.',()=>{
    const why=cozy.choose(p.id,undefined);
    if(why)g.say(why);
    else {g.close();g.refreshWorld=true;}
  }));
  cozy.seen(list.map(o=>o.option.id));
  const next=g.sim.plotWork.regrowsAt(p);
  g.show({id:'plot:'+p.id,name:now?.name??'A patch of your own',info:next?'Ready to gather in '+days((next-g.sim.time)/DAY_SECONDS):'Choose what grows here.',rows});
}

export function farmOffers(g:Session,add:Offer,m:MachineData|undefined){
  const {farm:f,farmExtras:x,plotWork:w}=g.sim;
  const {x:cx,z}=g.front;
  const bed=m?.type==='planter'?m:!m?f.soilBed(cx,z):undefined;
  if(bed){
    const a=f.look(bed);
    add('machine','planter:'+bed.id,a.ripe?'Harvest':a.crop?'Tend':'Plant in',cropName(g,bed),
      ()=>a.ripe?harvest(g,bed):gardenBed(g,bed),{hint:a.crop?progress(a.progress):undefined});
    return true;
  }
  if(m?.type==='compostBin'){
    add('machine','bin:'+m.id,'Open','the compost bin',()=>compost(g,m));
    return true;
  }
  if(m&&isExtra(m.type)){
    if(m.type==='orchard'&&x.fruitReady(m)){
      const fruit=x.fruitOf(m);
      add('machine','fruit:'+m.id,'Pick','ripe '+FRUITS[fruit].plural,()=>payoff(g,x.pick(m),fruit),{hold:ORCHARD.holdSeconds,refused:x.pickProblem(m)});
    }else add('machine','garden:'+m.id,(x.st(m).ready??0)>0?'Gather':'Tend',machineName(m),()=>houseWild(g,m));
    return true;
  }
  if(m)return false;
  const p=g.cozy.spotAt(g.layer,cx,z);
  if(!p||!g.cozy.ready(p))return false;
  const job=w.workOf(p);
  if(job&&w.regrowsAt(p)===undefined){
    add('salvage','plotwork:'+p.id,job.verb==='prune'?'Prune':'Gather',job.what,()=>{
      const got=w.work(p);
      if(got)g.say('+'+got+' Greens');
    },{hold:PLOT_WORK_TUNING.holdSeconds[job.verb],refused:w.problem(p)});
  }else add('plot','plot:'+p.id,'Choose plants for','this plot',()=>plotMenu(g,p));
  return true;
}

// Sample crop clocks in simulation time. The renderer interpolates between
// readings, and can reconstruct any bed (including a hybrid) after a reload.
export function horticulture(g:Session){
  const {farm:f,farmExtras:x,plotWork:w}=g.sim;
  const beds=f.beds().filter(m=>m.roofId===g.layer).map(m=>{
    const lk=f.look(m),s=f.bed(m);
    const parents=[lk.crop,s.cross].flatMap(id=>{
      const def=CROPS[id as CropId];
      return def?[{id,leaf:def.leaf,fruit:def.fruit}]:[];
    });
    return {id:m.id,roofId:m.roofId,x:m.x,z:m.z,type:m.type,size:m.size,
      parents,progress:lk.progress,resting:lk.resting,ripe:lk.ripe,wilt:lk.wilting,water:f.isWatered(m),
      fed:f.fertilised(m),trellis:!!s.trellis,flooded:!!s.flooded};
  });
  const habitats=g.s.machines.filter(m=>m.roofId===g.layer&&isExtra(m.type)).map(m=>{
    const st=x.st(m);
    const common={id:m.id,x:m.x,z:m.z,size:m.size,type:m.type,ready:st.ready??0};
    switch(m.type) {
      case 'orchard':return {...common,phase:x.fruitPhase(m),fruit:x.fruitOf(m),show:x.fruitShown(m)??0,growth:x.treeGrowth(m),bushy:x.overgrown(m)};
      case 'fishPond':return {...common,filled:x.pondFilled(m),level:x.pondLevel(m)};
      case 'beehive':return {...common,humming:x.hiveSettled(m)};
      case 'mushroomLog':return {...common,growing:st.growing??0,active:x.logGrowing(m),fed:!!st.flushes};
      case 'wormBin':return {...common,fed:!!st.fed};
    }
    return {...common,occupied:x.occupied(m),out:x.creatureOut(m)};
  });
  const plots=g.layer==='g'?Object.keys(g.s.cozy?.plots??{}).flatMap(id=>{
    const p=g.cozy.spot(id);
    const option=p?g.cozy.shown(p):undefined;
    return p&&option?[{id,x:p.x,z:p.z,size:p.size,type:option.id,progress:w.growth(p)}]:[];
  }):[];
  return {beds,habitats,plots};
}

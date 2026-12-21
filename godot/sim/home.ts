import { HOUSE_GROWTH, HOUSE_GARDEN, HOUSE_INSIDE, KEEPSAKES, PARK_SET, REGIONS, houseRugs, houseWallLamps, windowSpots, type HouseFurniture } from '../../src/data/oldcity';
import { houseFloor, floorLookAt } from '../../src/data/houseInside';
import { WEATHER_WORDS } from '../../src/data/weather';
import { RECIPES, type MealId } from '../../src/data/cooking';
import { slotPoint } from '../../src/core/WallDecor';
import { spotY } from '../../src/data/wallDecor';
import type { Tool } from '../../src/ui/Hud';
import { GROUND } from '../../src/core/GameState';
import { Session, type Row, button, line, section, itemName } from './session';
import { notebook, page, storage, eat } from './garden';
import { equip } from './workshop';
import type { Offer } from './interact';

const keepsakes=(g:Session)=>{
  const found=new Set([...(g.s.cozy?.decorUnlocked??[]),...(g.sv.items??[]),...(g.sv.caches??[])]);
  return KEEPSAKES.filter(item=>found.has(item.id));
};

export function homeView(g:Session){
  const h=g.sim.house;
  const inside=h.isInside(g.layer);
  const outside={level:h.level,shed:PARK_SET.shed,garden:HOUSE_GARDEN};
  if(!inside)return outside;
  const room=h.room(),furniture=h.furniture(),walls=h.walls();
  const hung=g.cozy.wallPieces().filter(p=>p.roofId===h.layerId);
  const boards=houseFloor(h.level);
  const floor={id:boards.id,scale:boards.scale,bump:boards.bump,
    looks:Array.from({length:room*room},(_,i)=>floorLookAt(boards,i%room,Math.floor(i/room)))};
  return {...outside,inside:true,floor,room,rooms:h.rooms(),furniture,walls,door:h.doorInside(),y:HOUSE_INSIDE.origin[1],height:HOUSE_INSIDE.wall,
    lamps:houseWallLamps(h.rooms()),souvenirs:keepsakes(g),rugs:houseRugs(h.level,furniture),windows:windowSpots({level:h.level,room,walls,furniture}),
    hung:hung.map(p=>({...p,at:slotPoint(p),y:spotY(p.high)}))};
}

function breakfast(g:Session,id:MealId){
  const r=RECIPES[id];
  g.page(()=>{
    const stove=g.sim.cooking;
    const need=stove.needs(id);
    const problem=stove.problem(id);
    const rows:Row[]=[];
    for(const source of ['basket','pack'] as const){
      const list=need.filter(n=>n.from===source);
      if(!list.length)continue;
      rows.push(section(source==='basket'?'From the harvest basket':'From the backpack'));
      for(const n of list) {
        const note=n.name==='Any fruit'&&n.have?'Use a '+itemName(n.id).toLowerCase()+' and keep the sweeter fruit.':
          source==='basket'&&!n.have?'Set aside automatically at harvest.':undefined;
        rows.push(line(n.name,note,{badge:n.have+' / '+n.need,bar:Math.min(1,n.have/n.need)}));
      }
    }
    const blocked=!problem?undefined:problem.kind==='short'?'Missing '+(problem.need.need-problem.need.have)+' '+problem.need.name.toLowerCase():
      problem.kind==='full'?'Make room in your pack.':'Visit the stove.';
    rows.push(button('Cook '+r.name.toLowerCase(),'Makes one. Each serving restores '+r.charge+' charge.',()=>{
      if(stove.cook(id))g.say('Packed '+r.name.toLowerCase()+'.');
    },blocked));
    const n=g.sim.inventory.count(id);
    if(n)rows.push(button('Eat a serving',n+' in your pack.',()=>{g.close();eat(g,id);}));
    return {id:'cook:'+id,name:r.name,info:r.blurb,rows};
  });
}

export function kitchen(g:Session) {
  g.page(()=>{
    const c=g.sim.cooking;
    const rows=c.recipes().map(id=>{
      const r=RECIPES[id];
      const need=c.needs(id);
      const missing=need.filter(n=>n.have<n.need).map(n=>(n.need-n.have)+' '+n.name.toLowerCase());
      const info=missing.length?'Still need '+missing.join(', ')+'.':r.blurb;
      return button(r.name,info,()=>breakfast(g,id),undefined,{badge:'+'+r.charge,bar:need.reduce((a,n)=>a+Math.min(1,n.have/n.need),0)/need.length});
    });
    return {id:'kitchen',name:'At the stove',info:'Harvests fill the basket. Honey, food and fruit travel in your pack.',rows};
  });
}

function forecast(g:Session){
  const w=g.sim.weather;
  const tomorrow=w.forecast();
  const day=g.sim.clock.gameDay();
  g.bus.fifo.push({kind:'house.radio',body:{tomorrow}});
  g.show({id:'weather',name:'The garden radio',info:'Day '+day+'   ·   '+g.sim.seasons.label(),rows:[
    line('Today',w.label()),
    line('Tomorrow',WEATHER_WORDS[tomorrow].forecast.replace(/^Tomorrow: (.)/,(_,c)=>c.toUpperCase()),{badge:WEATHER_WORDS[tomorrow].name}),
    button('Listen again','Tune the little brass dial.',()=>g.bus.fifo.push({kind:'house.radio',body:{tomorrow}}))
  ]});
}

function sleep(g:Session){
  if(!g.sim.clock.canSleep()){g.say('Come back at dusk.');return;}
  if(g.sim.clock.sleep()) {
    g.close();
    g.refreshWorld=true;
    g.signal('morning',{real:g.sim.clock.real});
  }
}
function shelf(g:Session){
  const found=keepsakes(g);
  const rows:Row[]=found.map(k=>line(k.name,REGIONS.find(a=>a.id===k.region)?.name));
  if(!rows.length)rows.push(line('Room for ten little things','The Keepers have a few things they would like to give you.'));
  g.show({id:'keepsakes',name:'The keepsake shelf',info:found.length+' of '+KEEPSAKES.length+' gifts',rows});
}

function settle(g:Session){
  const count=g.cozy.settleHouse().length;
  if(count)g.say('The new room needed space. '+count+(count===1?' piece is':' pieces are')+' back in the build menu.',5.3);
}
function arrival(g:Session,inside:boolean){
  const h=g.sim.house;
  if(!h.hasInside()||g.resting)return;
  g.build=undefined;
  if(inside){
    const [x,z]=h.doorInside();
    settle(g);
    g.changeLayer(h.layerId,x+.5,z-.5,Math.PI);
  }else{
    const [x,z]=PARK_SET.shed.door;
    g.changeLayer(GROUND,x+.5,z+.6,0);
  }
  g.signal('door',{inside});
}

export function growHouse(g:Session){
  const h=g.sim.house;
  g.page(()=>{
    const next=h.next();
    const rows:Row[]=[];
    const inv=g.sim.inventory;
    if(h.hasInside())rows.push(button('Go inside','Through the garden door.',()=>arrival(g,true)));
    else {
      rows.push(button('Listen to the radio','The forecast for tomorrow.',()=>forecast(g)));
      if(g.sim.clock.canSleep())rows.push(button('Sleep until morning','Refill your battery.',()=>sleep(g)));
    }
    if(next){
      const before=h.level;
      const wants=h.wants();
      const short=wants.filter(n=>n.given<n.need);
      const total=short.reduce((sum,w)=>sum+Math.min(inv.available(w.id),w.need-w.given),0);
      const deliver=(how:()=>number)=>{
        const n=how();
        if(h.level>before){
          g.say('The '+h.current()!.name.toLowerCase()+' is ready. Come in and look around.',4.);
          settle(g);
          g.refreshWorld=true;
          g.close();
        }else if(n)g.say(n+' delivered.');
      };
      rows.push(section('Next up    ·    '+next.name));
      rows.push(button('Bring what I have',next.gives.join('    ·    '),()=>deliver(()=>h.giveAll()),h.problem(),{badge:'+'+total}));
      for(const w of wants) {
        const n=Math.min(w.need-w.given,inv.available(w.id));
        const label=w.given===w.need?'Delivered':n?'Bring '+n+' now':(w.need-w.given)+' left to find';
        rows.push(button(itemName(w.id),label,()=>deliver(()=>h.deliver(w.id,n)),
          !h.open()?'Wake the fountain first.':!n?label:undefined,{bar:w.given/w.need,badge:w.given+' / '+w.need}));
      }
    }
    if(inv.nearStore())rows.push(button('Storage','Move supplies into your backpack.',()=>storage(g)));
    return {id:'house',name:h.current()?.name??'The old potting shed',info:h.hasInside()?h.room()+' × '+h.room()+' squares    ·    Room for '+h.decorMax()+' decorations':'Leave supplies here a few at a time.',rows};
  });
}

export function travelHome(g:Session):Row[] {
  const h=g.sim.house;
  if(h.level<HOUSE_GROWTH.goHomeLevel||h.isInside(g.layer)||g.resting)return [];
  return [button('Go home','Return to the front step in Fountain Park.',()=>arrival(g,false))];
}

export function homeOffers(g:Session,add:Offer){
  const s=g.sim,h=s.house;
  const {x,z}=g.front;
  if(h.isInside(g.layer)) {
    const [dx,dz]=h.doorInside();
    if(x===dx&&(z===dz||z===dz+1))add('door','house:exit','Go outside','',()=>arrival(g,false));
    const piece=h.connected(g.here.x,g.here.z,x,z)?h.furnitureAt(x,z):undefined;
    if(piece) {
      const use=(action:()=>void,id:string=piece.id)=>add('door','house:'+id,piece.verb??'Look at',piece.name,action);
      switch(piece.id){
        case 'radio':use(()=>forecast(g));break;
        case 'bed':add('door','house:sleep','Sleep','until morning',()=>sleep(g),{refused:s.clock.canSleep()?undefined:'Come back at dusk.'});break;
        case 'shelf':use(()=>shelf(g));break;
        case 'chest':use(()=>storage(g));break;
        case 'desk':case 'nook':use(()=>notebook(g));break;
        case 'stove':use(()=>kitchen(g));break;
        case 'fireplace':add('bench','house:fire','Sit by','the fire',()=>s.rest.sitByFire());break;
        default:if(h.movable(piece))add('machine','furniture:'+piece.id,'Move',piece.name,()=>move(g,piece));
      }
    }
    return true;
  }
  if(!g.ground)return false;
  const sh=PARK_SET.shed;
  const wall=x>=sh.x&&x<sh.x+sh.size&&z>=sh.z&&z<sh.z+sh.size;
  const door=x===sh.door[0]&&(z===sh.door[1]||z===sh.door[1]-1);
  if(!wall&&!door)return false;
  if(!h.hasInside()&&!s.journal.noteFound('shed'))
    add('door','note:shed','Read','the note on the shed door',()=>page(g,'shed',true));
  else if(h.hasInside()&&door)
    add('door','house:enter','Go inside','the '+h.current()!.name.toLowerCase(),()=>arrival(g,true));
  else if(h.next()&&(!door||wall))
    add('door','house:grow',h.hasInside()?'Grow':'Mend',h.hasInside()?'the '+h.current()!.name.toLowerCase():'the potting shed',()=>growHouse(g));
  else if(!h.hasInside()&&s.clock.canSleep())
    add('door','house:sleep','Sleep','until morning',()=>sleep(g));
  else if(!h.hasInside())
    add('door','house:radio','Listen to','the radio',()=>forecast(g));
  return false;
}
function move(g:Session,piece:HouseFurniture){ equip(g,('furniture:'+piece.id) as Tool,piece.rot); }
export function handleRoomPulse(g:Session,x:number,z:number){
  const h=g.sim.house;
  if(!h.isInside(g.layer)) return false;
  const piece=h.furnitureAt(x,z);
  if(piece&&h.connected(g.here.x,g.here.z,x,z)){
    if(h.movable(piece))move(g,piece);
    else g.say('That belongs against this wall.');
  }else if(g.cozy.decorOf(g.tile({x,z})?.occupantId))equip(g,'remove');
  else g.say('Open Build to decorate the room.');
  return true;
}

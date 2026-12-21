import { Session, button, line, section, itemName, costs, type Row } from './session';
import type { ItemId, MaterialId } from '../../src/core/types';
import { ITEM_IDS } from '../../src/data/items';
import { JOURNAL, PAGES, JOURNAL_STAGES } from '../../src/data/journal';
import { NOTE_IDS, PARK_NOTES, makerClips, pageVoice, type ParkNoteId } from '../../src/data/makerVoice';
import { CHARGE } from '../../src/data/charge';
import { PULSE_LOADS } from '../../src/data/pulse';
import { TIERS } from '../../src/data/salvage';
import { ITEMS, REGIONS } from '../../src/data/oldcity';

function repairNotes(t:typeof TIERS[number]){
  return (t.items?.length?['The old road rises out of the bay','The maker’s last page']:t.gives).join('  ·  ');
}

export function page(g:Session,id:string,note=false) {
  const def=note? PARK_NOTES[id as ParkNoteId]:PAGES[id];
  if(!def) return;
  if(note) g.sim.journal.readNote(id as ParkNoteId);
  else {
    const first=!g.sim.journal.found(id);
    g.sim.journal.read(id);
    if(first&&g.sim.storyLog.pending().some(q=>g.story.runner.def(q.id)?.trigger.on==='page.read'))return;
  }
  const voice=note?PARK_NOTES[id as ParkNoteId].voice:pageVoice(id);
  g.signal('letter',{id,name:def.title,text:def.text,reading:voice?makerClips(voice):undefined,
    picture:note?undefined:PAGES[id]?.picture});
}

export function notebook(g:Session) {
  const journal=g.sim.journal;
  const rows:Row[]=[];
  for(const stage of JOURNAL_STAGES) {
    rows.push(section(({arrival:'Saltwind Beach',ring1:'The old city',ring2:'When the fog came',ring3:'Across the causeway',bloom:'The Great Bloom'})[stage]));
    for (const p of JOURNAL.filter(p=>p.stage===stage)) {
      if(!journal.found(p.id)) continue;
      rows.push(button(p.title,p.text.slice(0,74)+'…',()=>page(g,p.id),undefined,{badge:p.picture?'Drawing':'Read'}));
    }
    if(rows.at(-1)?.section) rows.pop();
  }
  if(NOTE_IDS.some(id=>journal.noteFound(id))) {
    rows.push(section('Tags and drawings'));
    for (const id of NOTE_IDS) if(journal.noteFound(id))
      rows.push(button(PARK_NOTES[id].title,'Read it again',()=>page(g,id,true)));
  }
  rows.push(button('Island memories','Watch a conversation again.',()=>g.story.library()));
  rows.push(button('The crossing','Watch the boat arrive again',()=>{g.close();g.signal('replay');}));
  const count=journal.count();
  g.show({id:'journal',name:'The maker’s pages',info:count.found+' of '+count.total+' pages tucked away',rows});
}

export function fountain(g:Session,replace=false) {
  const f=g.sim.fountain;
  const t=f.next();
  const close=!!f.near();
  const rows:Row[]=[];
  if(t) {
    const goal=f.condition(t);
    rows.push(line(goal.label,goal.done?'Ready':(goal.need-goal.have)+' to go',{bar:goal.have/goal.need,badge:goal.have+' / '+goal.need}));
    rows.push(section('For the fountain'));
    if(close) rows.push(button('Hand over what I have',f.wantedInPack().map(id=>itemName(id)+' × '+Math.min(g.sim.inventory.count(id),f.remaining(id))).join('  ·  '),()=>{
      const before=f.tier;
      const count=f.giveAll();
      if(f.tier!==before) g.close();
      else {g.say(count+' delivered');fountain(g,true);}
    },f.canGive()?undefined:f.nothingToGive()??'Nothing more to carry here.'));
    for(const [key,total] of Object.entries(t.delivery)) {
      const m=key as MaterialId;
      const inBag=g.sim.inventory.count(m);
      const left=f.remaining(m);
      const text=inBag+' in your pack'+(left?'  ·  '+left+' wanted':'  ·  Delivered');
      const info={badge:f.given(m)+' / '+total,bar:f.given(m)/total};
      if(close && left>0 && inBag>0) rows.push(button('Give '+itemName(m),text,()=>{
        const before=f.tier;
        f.deliver(m);
        if(f.tier!==before) g.close(); else fountain(g,true);
      },undefined,info));
      else rows.push(line(itemName(m),text,info));
    }
    if(t.items)for(const key of t.items){
      const item=ITEMS[key];
      const owner=REGIONS.find(r=>r.id===item.from)!;
      const here=g.sv.items?.includes(key);
      rows.push(line(item.name,here?'Safe in Bloombot’s pack':owner.landmark.name+'  ·  '+owner.name,{badge:here?'Ready':'Find'}));
    }
    rows.push(section('What this will mend'),line(t.name,repairNotes(t)));
  } else rows.push(line('Every pipe is singing.','The water has reached the island again.'));
  if(close) {
    const id=f.tier?'fountainAwake':'fountain';
    rows.push(button('Read the maker’s tag',PARK_NOTES[id].title,()=>page(g,id,true)));
    rows.push(button('Open storage',storageLine(g),()=>storage(g)));
  }
  rows.push(button('The work so far',f.tier+' of '+TIERS.length+' repairs',()=>g.show({id:'tiers',name:'The park fountain',rows:TIERS.filter(v=>v.tier<=f.tier+1).map(v=>line(v.name,repairNotes(v),{badge:v.tier<=f.tier?'Mended':'Next'}))})));
  g.show({id:'fountain',name:t?.name??'The Great Bloom',info:close?'Supplies for this repair come from your backpack.':'Bring the supplies to the basin in Fountain Park.',rows},replace);
}

const ingredient=(key:ItemId)=>CHARGE.edibles.find(it=>it.id===key);
export function eat(g:Session,id?:ItemId) {
  const food=id?ingredient(id):undefined;
  if(id&&!food) return;
  const result=g.sim.charge.eat(food?.id);
  if(typeof result==='string') g.say(result==='full'?'Your battery is full.':result==='busy'?'One bite at a time.':'Gather something to eat first.');
  else { g.say('Eating '+result.name+'   +'+Math.round(result.charge)+' charge');g.close(); }
}

export function storageLine(g:Session){
  return ITEM_IDS.reduce((sum,id)=>sum+g.sim.inventory.stored(id),0)+' things put away';
}

export function storage(g:Session,replace=false){
  const i=g.sim.inventory;
  if(!i.nearStore()) {g.say('Move closer to the store.');return;}
  const rows:Row[]=[];
  rows.push(button('Stow everything','Put all backpack stacks in the store',()=>{
    const count=i.depositAll(); g.say(count+' put away');storage(g,true);
  },ITEM_IDS.some(key=>i.count(key)>0)?undefined:'Your backpack is empty.'));
  for(const key of ITEM_IDS){
    const pack=i.count(key),store=i.stored(key);
    if(pack+store===0) continue;
    rows.push(button(itemName(key),pack+' carried  ·  '+store+' in storage',()=>{
      const choose=(n:number,toStore:boolean)=>{
        if(!i.nearStore()) return;
        if(toStore) i.deposit(key,n); else i.withdraw(key,n);
        g.back();storage(g,true);
      };
      const actions:Row[]=[];
      for(const to of [false,true]){
        const n=to?pack:Math.min(store,i.room(key));
        if(n<=0) continue;
        for(const k of new Set([1,Math.ceil(n/2),n]))
          actions.push(button((to?'Put away ':'Take ')+k,itemName(key),()=>choose(k,to)));
      }
      g.show({id:'stack',name:itemName(key),info:pack+' carried  ·  '+store+' in storage',rows:actions});
    },undefined,{bar:pack/i.stackLimit()}));
  }
  g.show({id:'storage',name:'Storage',info:storageLine(g)+'  ·  up to '+i.stackLimit()+' per backpack stack',rows},replace);
}

export function wheel(g:Session){
  const load=g.sim.pulseLoad;
  const rows=PULSE_LOADS.map(def=>{
    const n=load.carried(def);
    const extra=(def.biomass>1?'  ·  '+def.biomass+'× biomass':'')+(def.extraReach?'  ·  +'+def.extraReach+' reach':'');
    const help=({none:'Soft grass and moss',seeds:'A meadow for bees and hoverflies',rare:'Night flowers for hawk-moths',fertiliser:'A little grove takes root'})[def.id];
    return button(def.item?def.name:'Plain pulse',help+extra,()=>{load.choose(def.id);g.close();},
      def.item&&!n?'None in your backpack':undefined,{badge:def.id===load.choice?'Loaded':def.item?String(n):'Free'});
  });
  load.introduced();
  g.show({id:'load',name:'Load a pulse',info:'A chain carries the planting along with it.',rows});
}

export function pack(g:Session){
  const sim=g.sim;
  const i=sim.inventory;
  const rows:Row[]=[];
  rows.push(button('Load a pulse',sim.pulseLoad.def.name,()=>wheel(g)));
  if(i.nearStore()) rows.push(button('Storage',storageLine(g),()=>storage(g)));
  rows.push(button('What the fountain needs',costs(sim.fountain.next()?.delivery)||'All done',()=>fountain(g)));
  rows.push(section('Carried'));
  for(const key of ITEM_IDS){
    const n=i.count(key),store=i.stored(key);
    if(n+store===0) continue;
    const food=ingredient(key);
    const text=(store?store+' in storage  ·  ':'')+(food?'Eat to gain '+food.charge+' charge':'');
    const info={badge:n+' / '+i.stackLimit(),bar:n/i.stackLimit()};
    rows.push(food&&n?button(itemName(key),text,()=>eat(g,key),undefined,info):line(itemName(key),text,info));
  }
  if(rows.at(-1)?.section) rows.push(line('Plenty of room','You can keep what you dig out of the glinting piles.'));
  g.show({id:'pack',name:'Backpack',info:i.nearStore()?'The store is within reach.':'Stow things by the fountain or in a chest.',rows});
}

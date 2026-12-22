import { FRIENDSHIP } from '../../src/data/keepers';
import { WAKE_GIFT, giftLabel } from '../../src/gameplay/KeeperSystem';
import type { MaterialId } from '../../src/core/types';
import { MATERIALS, TRADE } from '../../src/data/salvage';
import { pinRequest } from '../../src/ui/BackpackModel';
import { button, line, section, secs, costs, type Session, type Row } from './session';

function trade(g:Session,give?:MaterialId){
  const sim=g.sim,hall=sim.landmarks,inv=sim.inventory;
  if(!hall.canTrade())return;
  g.page(()=>{
    const choices:Row[]=[];
    if(!give){
      for(const kind of hall.tradable()){
        const m=MATERIALS[kind];
        choices.push(button(m.name,'Give '+TRADE.give+' of the '+inv.available(kind)+' within reach.',()=>trade(g,kind),
          undefined,{badge:'Choose',icon:kind}));
      }
      if(!choices.length)choices.push(line('Come back with three of the same material.','Tally leaves the cooking to you.'));
    }else{
      const n=inv.available(give);
      for(const kind of hall.tradeTargets()){
        if(kind===give)continue;
        const m=MATERIALS[kind];
        const have=inv.count(kind),room=inv.room(kind);
        const reason=room<TRADE.get?'Your backpack is full':n<TRADE.give?'Bring '+TRADE.give+' '+MATERIALS[give].name:undefined;
        choices.push(button(m.name,'In the pack   '+have+'  →  '+(have+TRADE.get),()=>{
          if(hall.trade(give,kind)){
            g.say('Traded '+TRADE.give+' '+MATERIALS[give].name+' for '+TRADE.get+' '+m.name+'.');
            g.bus.fifo.push({kind:'tally.trade',body:{item:kind}});
          }
        },reason,{badge:'+'+TRADE.get,icon:kind}));
      }
    }
    const info=give?'You have '+inv.available(give)+' '+MATERIALS[give].name+' within reach. Choose what to take home.':'Pick a material from your pack or a nearby store.';
    return {id:'trade',name:give?'Trade '+TRADE.give+' '+MATERIALS[give].name:'At Tally’s counter',info,rows:choices};
  });
}

export function visit(g:Session,id:string){
  const k=g.sim.keepers,state=k.state(id);
  if(state.step==='asleep'){
    k.interact(id);
    return;
  }
  g.page(()=>{
    const d=k.def(id),r=k.region(id),st=k.state(id);
    const gift=k.giftFor(id);
    const about:Row[]=[];
    const leave=(doSomething:()=>unknown)=>()=>{g.close();doSomething();g.sinceAdvice=30;};
    const rows:Row[]=[button('Chat','Stay a little while.',leave(()=>st.step==='settled'?k.chat(id):
      g.bus.emit('keeper.said',{keeperId:id,lines:st.step==='request1'?d.say.request1:st.step==='request2'?d.say.request2:d.say.landmark})))];
    if(st.step==='request1'){
      const wants=k.wants(id)!;
      const supply=Object.entries(wants).some(([m])=>g.sim.inventory.available(m as MaterialId)>0);
      rows.push(button('Bring what I have',g.describe(wants),leave(()=>k.interact(id)),supply?undefined:'Still looking for these supplies'));
    }
    if(id==='tally'&&g.sim.landmarks.canTrade())rows.push(button('Trade with Tally','Three of one material for one of another.',()=>trade(g)));
    if(id==='tide'){
      if(g.s.tidePhoto?.introPending)rows.push(button('Take our first picture','There is space for two in this one.',leave(()=>g.signal('lesson'))));
      rows.push(button('Show me your sketches','Turn to a drawing from Tide’s walks.',()=>g.signal('study')));
      rows.push(button('Our pictures','Leaf through the drawings we’ve kept.',()=>g.signal('sketchbook')));
    }
    if(st.step==='settled'){
      if(!k.isFriend(id)){
        const time=Math.max(0,(st.giftedAt??-Infinity)+FRIENDSHIP.giftEverySeconds-g.sim.time);
        if(gift){
          rows.push(button('Give '+d.name+' 1 '+giftLabel(gift).name,k.carrying(gift)+' on hand',leave(()=>k.interact(id)),undefined,{icon:gift}));
        }
        const loved=k.likes(id).slice(0,3).map(m=>giftLabel(m).name).join('  ·  ');
        about.push(line('Things '+d.name+' likes',loved+(time>0?'   ·   Next gift in '+secs(time):'   ·   A home-cooked meal')));
      }
      about.push(line(k.isFriend(id)?'Friends':'Getting to know each other',r.name,{bar:k.hearts(id)/FRIENDSHIP.giftsToFriend,badge:k.hearts(id)+' / '+FRIENDSHIP.giftsToFriend}));
    }else{
      if(st.step==='request2'){
        const p=k.patch(id);
        about.push(line(r.patch.name,p.restored+' of '+p.total+' patches are green.',{bar:p.restored/Math.max(1,p.total)}));
      }
      if(st.step==='landmark')about.push(line(r.landmark.name,costs(k.wants(id)),{focus:{x:r.landmark.x,z:r.landmark.z}}));
      const pinned=k.pinned()?.id===id;
      rows.push(button(pinned?'Unpin this request':'Pin this request',k.hint(id),()=>{pinRequest(g.sim,id);g.sinceAdvice=30;}));
    }
    rows.push(section(r.name),...about);
    return {id:'keeper',name:d.name,info:k.hint(id),rows};
  });
}

export function prompt(g:Session,id:string){
  const k=g.sim.keepers;
  if(k.step(id)!=='asleep')return {verb:'Talk to',name:k.def(id).name,hint:k.hint(id)};
  const gift=k.state(id).pulsed&&k.giftMaterial();
  if(gift)return {verb:'Wake',name:'the sleeping robot',hint:WAKE_GIFT+' '+MATERIALS[gift].name};
  return {verb:'Look at',name:'the sleeping robot',hint:k.state(id).pulsed?k.hint(id):'Stand close and press {pulse} to stir them.'};
}

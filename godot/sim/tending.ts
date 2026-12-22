import { shareTomato } from './avenues';
import { DAY_SECONDS } from '../../src/data/time';
import { REGIONS } from '../../src/data/oldcity';
import { GROUND } from '../../src/core/GameState';
import { TUNING } from '../../src/data/tuning';
import type { TileData } from '../../src/core/types';
import type { Session } from './session';

// Watering still follows rain, ponds, live pipes, pulses and condensers.
// A dry spell now lasts one whole island day, with two visible warnings.
// After a Keeper settles, they look after the patch you mended together.
const gardens=new Map<number,string>();
for(const {keeper,patch:p} of REGIONS){
  for(let z=p.z;z<p.z+p.d;z++)for(let x=p.x;x<p.x+p.w;x++)gardens.set(z*1024+x,keeper);
}
export function tending(g:Session){
  const s=g.sim;
  s.decay.pace={thirsty:DAY_SECONDS*.25,wilt:DAY_SECONDS*.75,death:DAY_SECONDS};
  s.decay.caretaker=t=>{
    if(t.roofId!==GROUND)return false;
    const id=gardens.get(t.z*1024+t.x);
    return !!id&&s.keepers.step(id)==='settled';
  };
  g.bus.on('tile.decayChanged',({tile})=>g.changes.set(tile.id,tile));
}

// Clippings from seed heads go through the same backpack, hold action
// and regrowth clock as Greens. A newly opened flower needs time to seed.
export function seedHeads(t:TileData){
  return Math.max(0,t.bloom-TUNING.restore.fullBloom+1);
}
export function clip(g:Session,t:TileData){
  const sim=g.sim;
  const tomato=shareTomato(sim,t);
  const greens=sim.gather.gather(t);
  if(!greens)return;
  if(tomato){
    const basket=g.sv.basket??={};
    basket.tomato=(basket.tomato??0)+1;
    g.bus.fifo.push({kind:'tomato.picked',body:{x:t.x,z:t.z}});
  }
  const count=seedHeads(t);
  const seeds=count?count-sim.inventory.add('seeds',count):0;
  if(seeds)g.bus.fifo.push({kind:'heads.saved',body:{x:t.x,z:t.z,seeds}});
  g.changes.set(t.id,t);
  g.say('+'+greens+' Greens'+(seeds?'   +'+seeds+(seeds===1?' Seed':' Seeds'):'')+(tomato?'   +1 Tomato in the basket':''));
}

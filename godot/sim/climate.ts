import type { Session } from './session';
import { GROUND } from '../../src/core/GameState';
import { HOME } from '../../src/gameplay/ProgressionSystem';
import { onJetty, seaCell, ISLAND_GEN } from '../../src/core/OldCityLayout';
import { bedLevels, birdRate, moodFor, sampleArea, surfaceOf } from '../../src/audio/AudioMath';
import { SHOWERS } from '../../src/data/weather';
import { DAY, DAY_SECONDS } from '../../src/data/time';
import { PARK } from '../../src/core/Areas';

// An optional visit from the title screen. It uses the same calendar, snow
// cover and ground as a saved garden and never takes a player's save slot.
export function snowyVisit(g:Session){
  const s=g.sim;
  g.intro();
  s.areas.clear(PARK,true);
  g.s.stats.pulses=84;
  g.sv.tier=1;
  for(const t of s.areas.tiles(PARK)){
    if(t.feature==='water'||!t.blocked){t.ground='restored';t.bloom=3;s.grid.touch(t);}
  }
  Object.assign(g.pose,{x:6.5,z:10.5,facing:Math.PI});
  g.refreshRegion();
  g.s.clock={offset:0};
  for(let day=1;day<=300;day++){
    g.s.time=DAY_SECONDS*(day-1+.36);
    if(s.weather.kind()==='snow'&&s.seasons.snowCover()>.75) return;
  }
  throw Error('No deep snow in this calendar.');
}

export function sky(g:Session){
  const {weather:w,clock:c,seasons:s}=g.sim;
  const shower=w.shower();
  const effects=w.effects();
  return {kind:w.kind(),wind:w.wind(),solar:w.solar(),rain:w.rain(),cloud:effects.overcast,view:effects.view,
    daylight:c.daylight(),sunHeight:c.sunHeight(),dayShare:DAY.dayShare,solarFactor:c.solarFactor(),
    season:s.season(),seasonDay:s.dayOfSeason(),progress:s.progress(),
    stream:shower&&SHOWERS[shower.id]?.stream.island};
}

// Use the listener's neighbourhood. A full park cannot bring the sound of
// birds or leaves into the dead ground on the far side of the island.
export function listen(g:Session){
  const {sim:s}=g;
  const inside=s.house.isInside(g.layer);
  const cx=inside?3.5:g.p.x,cz=inside?3.5:g.p.z;
  const roof=inside?GROUND:g.layer;
  let brook=15,shore=16;
  let near:number[]|undefined;
  const area=sampleArea((x,z)=>{
    const t=s.grid.get(roof,x,z);
    if(!t)return;
    if(t.feature==='water'){
      const d=Math.hypot(cx-x-.5,cz-z-.5);
      if(roof===GROUND&&seaCell(x,z,ISLAND_GEN))shore=Math.min(d,shore);
      else if(t.ground==='restored'&&d<brook){
        const water=s.water.bodyAt(t);
        if(!water||s.water.levelOf(water.id)>.05){brook=d;near=[x+.5,z+.5];}
      }
      return {ground:t.ground,bloom:0,water:t.ground==='restored'};
    }
    if(t.feature==='building'||(t.blocked&&!t.unblocked))return {ground:t.ground,bloom:0,solid:true};
    return {ground:t.ground,bloom:t.bloom,tree:t.plant?s.trees.stage(t)??0:0};
  },cx,cz);
  if(roof===GROUND&&s.fountain.tier&&Math.hypot(cx-8,cz-8)<brook){
    brook=Math.hypot(cx-8,cz-8);near=[8,8];
  }
  const sense={area,daylight:s.clock.daylight(),wind:s.weather.wind(),rain:s.weather.rain(),world:Math.min(1,s.progression.restoredCount(HOME)/48)};
  const mood=moodFor(sense,(s.state.stats.pulses??0)>0);
  return {life:area.life,levels:bedLevels(sense),rate:birdRate(sense),mood:mood??'',world:sense.world,
    brook:Math.max(0,1-brook/10),shore:Math.max(0,1-shore/14),near};
}

export function steps(g:Session){
  if(g.sim.house.isInside(g.layer))return 'wood';
  const {x,z}=g.here,t=g.tile({x,z});
  return surfaceOf(t?.feature,t?.ground,{bridge:g.ground&&onJetty(x,z),wading:g.walker.wading(g.p)});
}

import { tideDrawsPhoto } from '../../src/app/TidePhotoStory';
import { PHOTO_WEATHERS, PHOTO_WEATHER_NAMES, PHOTO_FILTERS, PHOTO_FRAMES, PHOTO_LENS, PHOTO_GRIDS, PHOTO_FACES, PHOTO_POSES, GOLDEN_HOUR, PHOTO_MAX_SIDE } from '../../src/data/photo';
import { daylightAt, sunHeightAt, clockHours } from '../../src/gameplay/Clock';
import { WEATHER, type WeatherKind } from '../../src/data/weather';
import { DAY } from '../../src/data/time';
import type { Session, Input } from './session';
import { sky } from './climate';

const names=(r:Record<string,{name:string}>)=>Object.values(r).map(v=>v.name);
export function camera(g:Session) {
  return {lens:PHOTO_LENS,sizes:PHOTO_MAX_SIDE,weather:PHOTO_WEATHERS.map(w=>PHOTO_WEATHER_NAMES[w]),
    ratios:Object.values(PHOTO_FRAMES).map(row=>row.ratio),frame:names(PHOTO_FRAMES),grid:Object.values(PHOTO_GRIDS),
    pose:Object.values(PHOTO_POSES),face:Object.values(PHOTO_FACES),filter:names(PHOTO_FILTERS),
    current:g.sim.clock.hour(),tide:g.sim.keepers.step('tide')!=='asleep',lesson:!!g.s.tidePhoto?.introPending};
}

// Draw a hypothetical sky without touching game time, crops, solar output,
// the forecast or the deterministic sequence of wildlife visits.
export function pictureLight(g:Session,input:Input) {
  const source=sky(g);
  const name=PHOTO_WEATHERS[input.row??0]??'now';
  const hour=name==='golden'?GOLDEN_HOUR:input.face;
  const f=hour==null||hour<0?g.sim.clock.dayFraction():((hour+24-DAY.dawnHour)%24)/24;
  const kind:WeatherKind=name==='golden'?'sunny':name==='now'?source.kind:name;
  const w=WEATHER[kind];
  return {fraction:f,sun:daylightAt(f),hour:clockHours(f),weather:{...source,kind,cloud:w.overcast,view:w.view,wind:w.wind,rain:w.rain,
    daylight:daylightAt(f),sunHeight:sunHeightAt(f)}};
}

export function shutter(g:Session,full:boolean,roll=Math.random()){
  if(g.sim.keepers.step('tide')==='asleep'||g.developing)return {draw:false};
  const story=g.s.tidePhoto??={introPending:false,misses:0};
  const first=story.introPending;
  const draw=!full&&tideDrawsPhoto(story.misses,first,roll);
  if(draw) g.developing=true;
  else story.misses=Math.min(4,story.misses+1);
  return {draw,first,misses:story.misses};
}

export function filed(g:Session,ok:boolean) {
  const story=g.s.tidePhoto;
  if(!story||!g.developing)return {committed:false};
  g.developing=false;
  story.misses=ok?0:4;
  if(ok)story.introPending=false;
  return {committed:ok};
}

export function hang(g:Session,r:Input) {
  const slot=g.mount;
  g.mount=undefined;
  if(!slot||!r.id||!r.value)return;
  if(!/^[a-z0-9_-]{1,66}$/i.test(r.id)||g.layer!==slot.roofId||g.build?.tool!=='decor:photoframe'){
    g.say('Choose a wall inside your house.');return;
  }
  const why=g.cozy.hang('photoframe',slot,{id:r.id,data:r.value});
  if(why){g.say(why);return;}
  g.refreshWorld=true;
  g.gifts.placed(g.build.tool);
  g.bus.fifo.push({kind:'bot.built',body:{tool:g.build.tool,points:[slot]}});
  g.say('There it is. You can take it down and move it whenever you like.');
}

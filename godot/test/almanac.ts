import { assert, garden, Client } from './support';
import { DAY_SECONDS } from '../../src/data/time';
import { PARK } from '../../src/core/Areas';
import { WEATHER, WEATHER_KINDS } from '../../src/data/weather';
import { listen } from '../sim/climate';

export function almanac(){
  const g=garden(),c=new Client(),s=g.sim;
  const silent=listen(g);
  assert.equal(silent.mood,'');
  s.areas.clear(PARK,true);
  Object.assign(g.pose,{x:6.5,z:10.5,facing:Math.PI});
  g.refreshRegion();
  g.s.stats.pulses=84;
  g.sv.tier=1;
  for(const t of s.areas.tiles(PARK)){
    if(t.feature==='water'||!t.blocked){t.ground='restored'; t.bloom=3;s.grid.touch(t);}
  }
  const fine=listen(g);
  assert(fine.life>silent.life);
  assert(fine.rate>silent.rate);
  assert(fine.levels.wind<silent.levels.wind);
  assert(fine.mood==='garden'||fine.mood==='water');
  const found=new Set<string>();
  for(let day=1;day<=350;day++){
    const kind=s.weather.kindOn(day);
    if(found.has(kind))continue;
    found.add(kind);
    g.s.time=DAY_SECONDS*(day-1+.406);
    g.s.clock={offset:0};
    const r=c.load(g,'weather-'+kind);
    assert.equal(r.info.day,day);
    assert.equal(r.info.weather.kind,kind);
    assert.equal(r.info.weather.cloud,WEATHER[kind].overcast);
    assert.equal(r.info.weather.solar,WEATHER[kind].solar);
    assert.equal(r.info.forecast,s.weather.kindOn(day+1));
    assert.equal(r.info.weather.wind,WEATHER[kind].wind);
    assert.equal(r.info.weather.rain,WEATHER[kind].rain);
    if(found.size===WEATHER_KINDS.length)break;
  }
  assert.equal(found.size,WEATHER_KINDS.length);
  for(const [name,fraction] of Object.entries({sunrise:.031,noon:.333,sunset:.615,stars:.845})){
    g.s.time=fraction*DAY_SECONDS;
    const r=c.load(g,'weather-'+name);
    assert.equal(r.info.night,name==='stars');
    if(name==='stars'){
      assert.equal(r.info.weather.solarFactor,0);
      assert.equal(r.island.sounds.mood,'night');
      assert(r.island.sounds.levels.night>.0);
    }
  }
  // Visit the second and third days of a real three-day blizzard.
  // The simulation must make these drifts from its own forecast history.
  let bestDay=0;
  for(let d=1;d<300;d++){
    g.s.time=DAY_SECONDS*(d-1+.36);
    if(s.weather.kind()==='snow'&&s.seasons.snowCover()>.75){bestDay=d;break;}
  }
  assert(bestDay);
  const depth=s.seasons.snowCover();
  const deep=c.load(g,'deep-winter');
  assert.equal(deep.info.snow,depth);
  g.s.time-=DAY_SECONDS*2;
  const earlier=c.load(g,'first-drifts');
  assert(earlier.info.snow<deep.info.snow);
  g.s.time+=DAY_SECONDS*4;
  assert.equal(c.load(g,'thaw').info.snow,0);
  // The spillway's first shower overrides the forecast only during its scene.
  g.s.time=.21*DAY_SECONDS;
  assert(s.weather.showerFor('sluice'));
  assert(!s.weather.showerFor('sluice'));
  assert.equal(s.weather.rain(),1);
  assert.equal(c.load(g,'shower').info.weather.stream.length,6);
  g.s.time+=301;
  assert.equal(s.weather.rain(),0);
  assert(!c.load(g).info.weather.stream);
  console.log('Weather • all seven forecasts, storm and winter effects, local ambience, daylight, night music and spillway shower passed');
}

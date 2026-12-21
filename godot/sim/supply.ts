import type { PowerNetwork } from '../../src/gameplay/PowerGrid';
import type { Session } from './session';

const watts=(n:number)=>String(Math.round(n*10)/10)+' W';

// A switched-off 19 W load can be just one watt shy. The amount switched
// off is not the deficit. Ask the actual connected sources about a change
// in the sky so elevation, research and district bonuses all still apply.
export function supplyHint(g:Session,net?:PowerNetwork){
  if(!net||!net.sources.length){
    if(net?.batteries.length)return 'The battery needs charging. Connect a panel or a turbine.';
    return 'Connect a panel or turbine. A power pole can reach across a gap.';
  }
  const grid=g.sim.power,sky=grid.sky();
  const sun={...sky,solar:1,sun:1,cloudy:false};
  const wind={...sky,wind:1};
  const day=net.sources.reduce((n,m)=>n+grid.output(m,sun),0);
  const gust=net.sources.reduce((n,m)=>n+grid.output(m,wind),0);
  if(day>=net.demand&&sky.solar<.999&&day>net.supply+.01){
    const reason=sky.sun<.02?'The sun has set.':sky.cloudy?'Clouds are shading the panels.':'The sun is low.';
    return reason+' In full sun this line can supply '+watts(day)+'.';
  }
  if(gust>=net.demand&&gust>net.supply+.01)return 'The turbines need a stronger wind. A battery can cover a lull.';
  if(net.supply>=net.demand)return 'Check the breaker or the charge in the batteries.';
  return 'Connect another source. This line needs '+watts(net.demand-net.supply)+' more at the moment.';
}

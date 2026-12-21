import { GROUND_STYLES } from '../../src/data/ground';
import { hedgeFirst } from '../../src/ui/GuideLines';
import type { GameState } from '../../src/core/types';
import type { Tool } from '../../src/ui/Hud';
import type { Session } from './session';

// Opened plans live with the garden. On a shared device the second
// gardener may find the same pieces in a completely different order.
type Plan = { tool:Tool; from:string; note:string; fresh:boolean };
type Keepsakes = NonNullable<GameState['cozy']> & { presents?:Plan[] };
const homes=['the potting shed','the cottage','the house','your last renovation'];
const notes:Record<string,string>={
  clock:'I left the chime off. I know how you like to listen to the rain.',
  patternrug:'I started counting the stitches and lost my place. It turned out quite pretty.',
  pottedtree:'It likes the morning sun. Give it a turn every so often.',
  armchair:'The cushion still has a little hollow in the middle.',
  roundrug:'Just the right size for a pair of muddy boots.',
  floorlamp:'The shade is paper thin. Even the seam lights up.',
  bigrug:'There’s room for a few more pairs of feet now.',
};

export class Gifts {
  private next=0;
  private readonly opened=new Set<string>();
  constructor(private readonly g:Session){
    for(const style of GROUND_STYLES)if(g.sim.paths.isOpen(style.id))this.opened.add(style.id);
  }
  get plans():Plan[]{return (this.g.s.cozy as Keepsakes|undefined)?.presents??[];}
  fresh(tool:Tool){
    return tool.startsWith('ground:')?this.g.s.groundNew?.includes(tool.slice(7)):
      this.plans.some(p=>p.fresh&&p.tool===tool);
  }
  placed(tool:Tool){
    const s=this.g.s;
    if(tool.startsWith('ground:')&&s.groundNew){
      const left=s.groundNew.filter(id=>id!==tool.slice(7));
      if(left.length)s.groundNew=left;
      else delete s.groundNew;
    }
    for(const p of this.plans)if(p.tool===tool)p.fresh=false;
  }
  check(force=false){
    const g=this.g;
    if(!force&&g.local<this.next)return;
    this.next=g.local+1;
    const plots=g.cozy.checkUnlocks();
    const wrapped:{tool:Tool;name:string;from:string;note:string}[]=[];
    const first=hedgeFirst(g.sim)?undefined:g.cozy.giveFirstDecor();
    if(first)wrapped.push({tool:`decor:${first.id}`,name:first.name,from:'the fountain',
      note:'Tucked under the rim, just above the water line.'});
    for(const gift of g.cozy.giveEarnedDecor()){
      const {option,keeper,level}=gift;
      wrapped.push({tool:`decor:${option.id}`,name:option.name,from:keeper??homes[(level??1)-1],note:notes[option.id]??option.blurb});
    }
    if(wrapped.length){
      const saved:Keepsakes=g.s.cozy??={};
      for(const {tool,from,note} of wrapped)
        (saved.presents??=[]).push({tool,from,note,fresh:true});
      g.bus.fifo.push({kind:'garden.present',body:{pieces:wrapped}});
    }
    const decor=g.cozy.checkDecorUnlocks();
    for(const style of GROUND_STYLES){
      if(this.opened.has(style.id)||!g.sim.paths.isOpen(style.id))continue;
      this.opened.add(style.id);
      if(!g.s.groundNew?.includes(style.id))(g.s.groundNew??=[]).push(style.id);
    }
    if(!wrapped.length&&!g.message&&g.local>1&&!g.book&&!g.resting){
      if(plots.length)g.say('You can grow '+plots[0].name+' in an empty garden plot now.',4.6);
      else if(decor.length)g.say('You can place '+decor[0].name+' from {build} Build now.',3.9);
    }
  }
}

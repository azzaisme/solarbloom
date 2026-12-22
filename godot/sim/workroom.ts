import { CRAFT, type ComponentRecipe, type ItemCost } from '../../src/data/crafting';
import { DECOR_OPTION } from '../../src/data/cozy';
import { BRANCHES, PROJECTS, RESEARCH } from '../../src/data/research';
import { Session, button, line, section, costs, title, itemName, secs, type Row, type Book } from './session';

function remaining(g:Session) {
  return g.sim.crafting.queue().reduce((total,row)=>total+row.left+(row.n-1)*(g.sim.crafting.component(row.id)?.seconds??0),0);
}
const multiply=(cost:ItemCost,n:number)=>Object.fromEntries(Object.entries(cost).map(([id,amount])=>[id,amount*n]));
function header(g:Session,id:string,name:string,rows:Row[],info?:string):Book {
  const work=g.sim.crafting;
  const n=work.queued();
  return {id,name,rows,working:n>0,info:[info,n?'At work  •  '+n+' left  •  '+secs(remaining(g)):''].filter(Boolean).join('     ')};
}

// One practical thread through the early research tree. This follows
// actual discoveries, projects and power, so it also works after a reload.
export function wider(g:Session){
  const r=g.sim.research;
  if(!r.on||r.level('pulseRadius'))return;
  const project=['rb-cells','rb-efficiency','rb-pulse'].map(id=>r.project(id)!).find(p=>!r.done(p.id));
  if(!project)return 'Ripples is ready. Fit Wider pulse under Tune Bloombot.';
  if(!r.isOpen(project))return r.found({material:'copper'})?
    'Study Copper under Research. That opens Spare cells, the first step towards a wider pulse.':
    'Find copper near the Signal Mast. Study it at the workbench to start widening your pulse.';
  if(r.running(project.id))return r.powered()?project.name+' is under way. You can go out while the bench works.':
    'Work has paused. Put a solar panel beside the workbench or connect a power line.';
  return 'Choose Bloombot under Research and start '+project.name+'. A wider pulse can tend several squares at once.';
}
export function table(g:Session) {
  const {crafting:c,research:r}=g.sim;
  g.page(()=>{
    const rows=[
      button('Make supplies','Wire, glass, boards and pipe',()=>supplies(g)),
      button('At the vice',c.queued()?'Stop a job to get its parts back':'The bench is clear.',()=>orders(g),undefined,
        {bar:c.progress(),badge:c.queued()+' / '+CRAFT.queue}),
      button('Make decorations','Make a design once, then place as many copies as you like.',()=>furniture(g)),
      button('Machine plans','Look up which parts to take to a building site.',()=>plans(g)),
      button('Tune Bloombot','Permanent upgrades to Bloombot and the machines.',()=>tune(g),undefined,{badge:String(r.upgrades().length)}),
      button('Research','Study your finds, then try a new idea.',()=>science(g),r.on?undefined:'Wake your first Keeper.',{badge:r.on?r.finds().length+' finds':undefined}),
    ];
    const hint=wider(g);
    if(hint)rows.push(button('Reach more ground',hint,()=>{
      if(r.done('rb-pulse'))tune(g);else science(g);
    }));
    return header(g,'table','The workbench',rows,g.sim.inventory.nearStore()?'Using pack and storage':'Using your pack');
  });
}

function supplies(g:Session){
  const c=g.sim.crafting;
  g.page(()=>header(g,'supplies','Make supplies',c.itemRecipes().map(r=>button(
    itemName(r.id)+'  × '+r.makes, g.describe(r.cost)+'   ·   '+secs(r.seconds),
    ()=>batch(g,r),c.unlocked(r.unlock)?undefined:c.unlockLabel(r.unlock),
    {badge:g.sim.inventory.available(r.id)+' on hand'}
  )),'Choose how many to make.'));
}

function batch(g:Session,r:ComponentRecipe) {
  const c=g.sim.crafting;
  g.page(()=>{
    const quantity=CRAFT.queue-c.queued();
    let max=quantity;
    while(max>0&&!g.sim.inventory.canPay(multiply(r.cost,max)))max--;
    const rows:Row[]=[];
    for(const n of new Set([1,Math.min(5,max),max])){
      if(!n)continue;
      const willStore=Math.max(0,r.makes*n-g.sim.inventory.room(r.id));
      const eta=remaining(g)+r.seconds*n;
      const who=willStore?'  ·  '+willStore+' to storage':'';
      rows.push(button('Make '+n*r.makes+' '+itemName(r.id),g.describe(multiply(r.cost,n))+who,()=>{
        const done=c.craft(r.id,n);
        g.say(done?'Making '+done*r.makes+' '+itemName(r.id):c.problem(r.id)??'The bench is busy.');
      },c.problem(r.id),{badge:secs(eta)}));
    }
    rows.push(button('At the vice','See what’s left or cancel a job',()=>orders(g),undefined,{bar:c.progress()}));
    return header(g,'supply:'+r.id,itemName(r.id),rows,'You have '+g.sim.inventory.available(r.id));
  });
}

function orders(g:Session) {
  const c=g.sim.crafting;
  g.page(()=>header(g,'orders','At the vice',c.queued()?c.queue().map((j,i)=>{
    const r=c.component(j.id)!;
    return button('Stop making '+itemName(j.id)+'  × '+j.n*r.makes,
      'Returns '+costs(multiply(r.cost,j.n)),()=>{
        if(c.cancel(i))g.say('Parts returned.');
      },undefined,{badge:secs(j.left+(j.n-1)*r.seconds),bar:i?undefined:c.progress()});
  }):[line('All done.','New pieces go to your pack. Anything that won’t fit goes into storage.')]));
}

function plans(g:Session){
  const c=g.sim.crafting;
  g.page(()=>header(g,'plans','Machine plans',c.machines().map(m=>line(m.name,g.describe(m.cost),
    {badge:c.unlocked(m.unlock)?g.sim.inventory.canPay(m.cost)?'Ready':'Gather parts':undefined,
    why:c.unlocked(m.unlock)?undefined:c.unlockLabel(m.unlock)})),'Use Build out on the island.'));
}

function furniture(g:Session){
  const c=g.sim.crafting;
  g.page(()=>header(g,'furniture','Make decorations',c.decorations().map(d=>{
    const name=DECOR_OPTION[d.id]?.name??title(d.id);
    return c.decorMade(d.id)?line(name,'Place in Build.',{badge:'Made'}):button(name,g.describe(d.cost),()=>{
      if(c.makeDecor(d.id))g.say(name+' is now in Build.');
    },c.decorProblem(d.id));
  })));
}

function tune(g:Session) {
  const r=g.sim.research;
  g.page(()=>{
    const rows:Row[]=[];
    for(const u of r.upgrades()){
      const level=r.level(u.id);
      const cost=u.levels[level]?.cost;
      rows.push(button(u.name,u.each+(cost?'   ·   '+g.describe(cost):''),()=>{
        const made=r.upgrade(u.id);
        if(made)g.say(u.name+' reached level '+made+'.');
      },r.upgradeProblem(u.id),{badge:level+' / '+u.levels.length,bar:level/u.levels.length}));
    }
    if(!rows.length)rows.push(line('No adjustments yet.','Study a find to learn a new design.'));
    return header(g,'tune','Tune Bloombot',rows);
  });
}

function science(g:Session) {
  const r=g.sim.research;
  g.page(()=>{
    const rows:Row[]=[];
    const running=r.bench();
    if(running.length)rows.push(section('On the bench'));
    for(const {project:p,progress} of running)rows.push(button(p.name,'Stop and return '+costs(p.cost),()=>{
      if(r.stop(p.id))g.say('Parts returned.');
    },undefined,{bar:progress,badge:Math.floor(progress*100)+'%'}));
    const found=r.finds();
    if(found.length)rows.push(section('Take a closer look'));
    for(const f of found)rows.push(button(r.findName(f),'Study this find',()=>{
      const before=r.open();
      if(!r.analyse(f))return;
      const now=r.open().filter(p=>!before.includes(p)).map(p=>p.name);
      g.say(now.length?'New ideas  ·  '+now.join(', '):'Added to your research notes.',5);
    }));
    rows.push(section('Ideas'));
    for(const b of BRANCHES) {
      const projects=PROJECTS.filter(p=>p.branch===b.id);
      if(!projects.length) continue;
      const open=projects.filter(p=>r.isOpen(p)&&!r.running(p.id)&&!r.done(p.id));
      rows.push(button(b.name,open.map(p=>p.name).join('  ·  ')||'See what to find next.',()=>branch(g,b.id,b.name),
        undefined,{badge:projects.filter(p=>r.done(p.id)).length+' / '+projects.length}));
    }
    const watts=r.powered()?'Powered':'Research paused. Connect the workbench to power.';
    return header(g,'science','Research',rows,r.stations()+(r.stations()===1?' work space   ·   ':' work spaces   ·   ')+RESEARCH.draw+' W   ·   '+watts);
  });
}
function branch(g:Session,id:string,name:string){
  const r=g.sim.research;
  g.page(()=>{
    const rows:Row[]=[];
    for(const p of PROJECTS.filter(p=>p.branch===id)){
      if(r.done(p.id))rows.push(line(p.name,p.about,{badge:'Done'}));
      else if(r.running(p.id))rows.push(line(p.name,p.about,{badge:'Under way'}));
      else rows.push(button(p.name,p.about+'   ·   '+g.describe(p.cost),()=>{
        if(r.start(p.id)){g.say('Working on '+p.name+'.');g.back();}
      },r.problem(p.id),{badge:p.days+' '+(p.days===1?'day':'days')}));
    }
    return header(g,'science:'+id,name,rows,'Choose an idea to start work.');
  });
}

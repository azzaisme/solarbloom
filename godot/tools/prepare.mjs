// Reuse the checked-out Solarbloom art and TypeScript. Vite and PlayCanvas are not needed at runtime.
import { openWindows } from './glazing.mjs';
import { foley } from './weather.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
// Vite's three thumbnail glob calls don't exist in an embedded engine.
// Only data helpers are imported. Godot loads the actual images as resources.
const sim = await build({absWorkingDir:process.cwd(),loader:{'.css':'empty'},define:{'import.meta.glob':'godotArtIndex'},banner:{js:'function godotArtIndex(){return {}}'},entryPoints:['sim/main.ts'], bundle:true, format:'iife', platform:'neutral', target:'es2022',
  outfile:'sim/island.txt', legalComments:'none', metafile:true, minifyWhitespace:true});
if(Object.keys(sim.metafile.inputs).some(x=>x.includes('node_modules/playcanvas'))) throw Error('Unexpected browser dependency');
if(process.argv.includes('--sim')) process.exit(0);
const bake = await build({absWorkingDir:process.cwd(),entryPoints:['tools/atlas.ts'], bundle:true, platform:'node', format:'esm', target:'es2022', write:false});
const task = spawnSync(process.execPath,['--input-type=module'],{input:bake.outputFiles[0].contents, stdio:['pipe','inherit','inherit']});
if(task.status!==0) throw Error('Island bake failed');
const art='art/island';
mkdirSync(art,{recursive:true});
foley();
function copy(src,id){
  const dst=art+'/'+id;
  if(id==='great-greenhouse.glb'){
    const glass=openWindows(readFileSync(src),JSON.parse(readFileSync('sim/atlas.json','utf8')).vents);
    if(!existsSync(dst)||!readFileSync(dst).equals(glass))writeFileSync(dst,glass);
    return;
  }
  if(!existsSync(dst)||!readFileSync(dst).equals(readFileSync(src))) copyFileSync(src,dst);
}
// The distant tower drops the dial hands and the distant lock drops its
// hinged leaves. Keep their original pivots and the cast detail at eye level.
const landmarks=new Set(['signal-mast','market-hall','lock-gate','mother-tree-collar','old-cistern',
  'clock-tower','rooftop-core','great-greenhouse','sky-observatory','solar-spire','tower-lift',
  'bridge-repaired','bridge-broken','lift-bridge','causeway-span','causeway-broken','sea-lock-light']);
for(const folder of ['final','visitors','fauna','ruins']){
  const dir='../assets/raw/models/'+folder;
  for(const name of readdirSync(dir)){
    if(!name.endsWith('.glb')||name.endsWith('.lod1.glb')) continue;
    if(!landmarks.has(name.slice(0,-4))&&['art','art/visitors','art/intro'].some(p=>existsSync(p+'/'+name))) continue;
    const lod=name.replace('.glb','.lod1.glb');
    // Keep facial detail on the characters. Repeated small props use their authored LODs.
    const small=folder==='final'&&!landmarks.has(name.slice(0,-4))&&name!=='lucky-cat.glb'&&!name.startsWith('keeper-')&&!name.startsWith('house-')&&existsSync(dir+'/'+lod);
    copy(dir+'/'+(small?lod:name),name);
  }
}
copy('../assets/raw/drone/drone-base.glb','drone.glb');
for(const file of readdirSync('../assets/raw/drone/parts')){
  if(file.endsWith('.fit.glb'))copy('../assets/raw/drone/parts/'+file,file.replace('.fit.glb','.glb'));
}
for(const file of readdirSync('../assets/raw/drone/eyes')){
  if(file.endsWith('.png'))copy('../assets/raw/drone/eyes/'+file,file);
}
// Ground patterns are small. Copy their colour variants, preserving the game's
// deterministic tile choice while leaving source height maps out of the build.
const ground='../assets/raw/textures/ground';
for(const kind of readdirSync(ground,{withFileTypes:true})){
  if(!kind.isDirectory())continue;
  for(const look of readdirSync(ground+'/'+kind.name)){
    if(/^\d+\.png$/.test(look))copy(ground+'/'+kind.name+'/'+look,'lay-'+kind.name+'-'+look);
  }
}
const house='../assets/raw/textures/house';
for(const finish of ['planks','boards','oak']){
  const folder=house+'/floor/floor-'+finish;
  for(const name of readdirSync(folder)){
    if(/^([0-4]|normal)\.png$/.test(name))copy(folder+'/'+name,'floor-'+finish+'-'+name);
  }
}
for(const id of ['plaster','plaster-normal','linen','weave','hearth','hearth-normal','cloth'])copy(house+'/'+id+'.png','room-'+id+'.png');
// Pictures that come out of a model are packed for the graphics chip (see
// importer_defaults in project.godot), which reads them without unpacking.
// These flat ones are drawn on pages and small floors, where every pixel shows.
for(const name of readdirSync(art)){
  if(name.endsWith('.png')&&!existsSync(art+'/'+name.replace(/_.*/,'')+'.glb')&&!existsSync(art+'/'+name+'.import'))
    writeFileSync(art+'/'+name+'.import','[remap]\n\nimporter="texture"\n\n[params]\n\ncompress/mode=0\nmipmaps/generate=false\n');
}
// Already staged recordings in the park and crossing have the same names.
for(const group of ['music','voice/maker','voice/bloombot','sfx/events',
  'sfx/player','sfx/restoration','ambience/restored','ambience/wildlife']){
  const folder='../assets/audio/'+group;
  for(const name of readdirSync(folder)){
    if(name.endsWith('.ogg')&&!existsSync('art/intro/'+name)&&!existsSync('art/sound/'+name))copy(folder+'/'+name,name);
  }
}

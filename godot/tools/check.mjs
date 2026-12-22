// Scenarios run outside the shipped engine. They build save files through
// the same Sim and SaveService used by the application, then drive only the
// public JSON commands. No special inventory or movement commands in release.
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const {outputFiles}=await build({absWorkingDir:process.cwd(),
  loader:{'.css':'empty'},entryPoints:['test/scenarios.ts'],define:{'import.meta.glob':'godotArtIndex'},
  banner:{js:'function godotArtIndex(){return {}}'},bundle:true,platform:'node',
  write:false,format:'esm',target:'es2022',sourcemap:'inline'
});
const result=spawnSync(process.execPath,['--enable-source-maps','--input-type=module','-',...process.argv.slice(2)],{
  input:outputFiles[0].contents,stdio:['pipe','inherit','inherit']
});
process.exitCode=result.status??1;

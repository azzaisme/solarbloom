// Run against a locally served export with Chromium and WebGL 2.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [url, path] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM, headless: !process.env.DISPLAY,
  args: ['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--disk-cache-size=1024','--disable-gpu-shader-disk-cache']
});
const page = await browser.newPage({viewport:{ width:864,height:486 }});
const start = Date.now();
const log = (...parts)=>console.log(Math.round((Date.now()-start)/1000),...parts);
const issues = new Set();
page.on('console', msg=>{
  const s=msg.text();
  if (/ERROR:|SCRIPT ERROR|SHADER ERROR|Aborted|RuntimeError/.test(s)) issues.add(s);
  if (issues.size<16 && s.length<1500) log(msg.type(),s.slice(0,450));
});
page.on('pageerror',e=>{issues.add(e.message);log('page error',e.message)});
page.on('crash',()=>log('renderer crashed'));
page.setDefaultTimeout(1200000);
try {
  await page.goto(url+'?benchmark',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.SolarIsland?.complete,null,{polling:500});
  const result=await page.evaluate(()=> {
    const gl=document.getElementById('canvas').getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {samples:window.SolarIsland.samples,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
  });
  log('WebGL',result.renderer,result.size);
  if(result.samples.length!==4||result.samples.some(s=>!(s.fps>0))) throw Error('Missing frames');
  writeFileSync(path+'.json',JSON.stringify(result,null,2));
  await page.screenshot({path:path+'.jpg',quality:94});
  if(issues.size)throw Error([...issues].slice(0,6).join('\n'));
} finally { await browser.close(); }

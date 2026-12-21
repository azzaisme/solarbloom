// Build one file from an unthreaded Godot 4.7.2 web export. The engine's
// program data, pack, fonts and both optional worklets are local to the file.
import {gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const base=fileURLToPath(new URL('..',import.meta.url))
const [input,output]=process.argv.slice(2)
if(!input||!output)throw Error('Supply the directory with index.html and the output filename')
const asset=(path)=>readFileSync(join(base,path)).toString('base64')
const read=(suffix)=>readFileSync(join(input,'index.'+suffix))
const contents = Object.fromEntries(['wasm','pck','audio.worklet.js','audio.position.worklet.js'].map(ext=>['index.'+ext,read(ext)]))
const sizes=Object.fromEntries(Object.entries(contents).map(([name,data])=>[name,data.byteLength]))
const data=Object.entries(contents).map(([name,buffer])=>{
 const encoded=gzipSync(buffer,{level:9,mtime:0}).toString('base64')
 return '<script type="application/octet-stream" data-resource="'+name+'">'+encoded+'</script>'
}).join('\n')

// Bind just the three resource lookups in the stock Godot loader to the
// local archive. No service worker, browser flags, storage or HTTP required.
let loader=read('js').toString()
for(const [stock,local] of [
 ['return fetch(file).then(function (response)', 'return fetch(archive.get(file)).then(function (response)'],
 ['return `${loadPath}.audio.worklet.js`;','return archive.get(loadPath+".audio.worklet.js");'],
 ['return `${loadPath}.audio.position.worklet.js`;','return archive.get(loadPath+".audio.position.worklet.js");'],
]){
 assert.equal(loader.split(stock).length,2,'Unexpected web template. Check the Godot version.')
 loader=loader.replace(stock,()=>local)
}
assert(!loader.includes('</script>'))
const html=`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Solarbloom · Fountain Garden</title>
<link rel="icon" href="data:image/svg+xml;base64,${asset('ui/mark.svg')}">
<style>
@font-face{font-family:Fredoka;src:url(data:font/ttf;base64,${asset('ui/fonts/fredoka.ttf')})}
@font-face{font-family:Nunito;src:url(data:font/ttf;base64,${asset('ui/fonts/nunito.ttf')})}
*{box-sizing:border-box} body,html{height:100%;margin:0;overflow:hidden;background:#183731;color:#fff2cb;font:18px Nunito,system-ui}
canvas{display:block;outline:0;width:100%;height:100%;touch-action:none}
#status{display:grid;place-content:center;text-align:center;justify-items:center;position:absolute;inset:0;background:#183731}
img{width:min(152px,26vh);display:block}
h1{font:600 clamp(34px,6vh,46px) Fredoka,system-ui;margin:14px 0 0}
p{margin:14px auto 26px;max-width:min(80vw,600px);color:#d2e4b6;font-size:20px}
progress{appearance:none;height:5px;width:256px;border:none;background:#476957;accent-color:#ffcd72}
progress::-webkit-progress-bar{background:#476957}progress::-webkit-progress-value{background:#ffcd72}
progress::-moz-progress-bar{background:#ffcd72}
</style></head>
<body>
<canvas id="canvas" tabindex="0" aria-label="Fountain Garden. Use WASD to walk, Space to pulse and F1 for controls."></canvas>
<section id="status" aria-live="polite"><img alt="" src="data:image/svg+xml;base64,${asset('ui/mark.svg')}">
<h1>Fountain Garden</h1><p id="message">Unpacking the garden</p>
<progress id="progress" value="1" max="100" aria-label="Preparing the garden"></progress>
<noscript>Enable JavaScript to play the Godot prototype.</noscript>
</section>
${data}
<script>
const archive=new Map(), sizes=${JSON.stringify(sizes)}
${loader}
</script>
<script>
const panel=document.getElementById('status')
const message=document.getElementById('message')
const progress=document.getElementById('progress')
const canvas=document.getElementById('canvas')
canvas.addEventListener('contextmenu',e=>e.preventDefault())
function fail(error){
 console.error(error)
 progress.hidden=true
 message.textContent=error.message||String(error)
}
async function play(){
 if(!window.DecompressionStream)throw Error('This copy needs a browser with gzip support. Try a current desktop browser or the desktop app.')
 const missing=Engine.getMissingFeatures({threads:false})
 if(missing.length)throw Error('This browser needs '+missing.join(', ')+'. Try enabling hardware acceleration or use the desktop app.')
 let bytes=0
 for(const el of document.querySelectorAll('[data-resource]')){
  const name=el.dataset.resource
  const src=el.textContent
  el.remove()
  const packed=Uint8Array.fromBase64?Uint8Array.fromBase64(src):Uint8Array.from(atob(src),c=>c.charCodeAt(0))
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))
  const bin=await new Response(stream).arrayBuffer()
  if(bin.byteLength!==sizes[name])throw Error('The game file is incomplete. Save a fresh copy before playing.')
  const type=name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':'application/octet-stream'
  archive.set(name,URL.createObjectURL(new Blob([bin],{type})))
  progress.value=(bytes+=bin.byteLength)*60/Object.values(sizes).reduce((a,b)=>a+b,0)
 }
 message.textContent='Warming up Bloombot'
 const engine=new Engine({canvas,executable:'index',fileSizes:sizes,canvasResizePolicy:2,persistentPaths:[],focusCanvas:true,
  onProgress:(n,t)=>{if(t>0)progress.value=60+38*n/t}})
 await engine.startGame()
 for(const name of ['index.wasm','index.pck'])URL.revokeObjectURL(archive.get(name))
 panel.remove()
 canvas.focus()
}
play().catch(fail)
</script>
</body></html>`
const bytes=Buffer.byteLength(html)
console.log({output,bytes,sizes})
assert(bytes<40000000,'The single file would exceed the 40 MB preview limit')
writeFileSync(output,html)

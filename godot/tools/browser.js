// Included after the simulation by web.sh. No URL or saved values become code.
const url = new URL(location.href);
const benchmark = url.searchParams.has('benchmark');
const samples = [];
function navigate(testing) {
  if (testing) url.searchParams.set('benchmark', '1');
  else url.searchParams.delete('benchmark');
  location.replace(url.href);
}

let panel;
function element(tag, parent, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function panelForRun() {
  const node = element('section', document.body, '');
  node.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);box-sizing:border-box;max-width:94vw;max-height:90vh;overflow:auto;background:#fff9e9;color:#18392e;border:1px solid #b58c4d;border-radius:18px;padding:14px 20px;font:600 15px/1.5 system-ui;z-index:100;box-shadow:0 8px 32px #18392e40';
  node.setAttribute('aria-live','polite');
  return node;
}
function finish() {
  panel.replaceChildren();
  panel.style.width='440px';
  const canvas = document.getElementById('canvas');
  element('strong', panel, 'Saltwind Beach').style.fontSize='21px';
  element('div', panel, canvas.width+' × '+canvas.height+' · '+(window.SolarIsland.software?'Software rendering':'WebGL 2'));
  const table=element('table',panel,'');
  table.style.cssText='width:100%;margin:14px 0;text-align:left;font-variant-numeric:tabular-nums';
  const row=element('tr',table,'');
  for (const title of ['Graphics','FPS','Median frame']) element('th',row,title);
  for (const s of samples) {
    const sorted=[...s.ms].sort((a,b)=>a-b);
    const mid=Math.floor(sorted.length/2);
    const tr=element('tr',table,'');
    element('td',tr,s.preset);
    element('td',tr,s.fps.toFixed(1));
    element('td',tr,((sorted[mid-1]+sorted[mid])/2).toFixed(1)+' ms');
  }
  element('p',panel,'Choose a setting under Options → Picture. Gardens with lots of flowers and moving water can run more slowly.').style.fontWeight='400';
  const done=element('button',panel,'Back to title');
  done.style.cssText='color:white;background:#245742;border:0;border-radius:25px;padding:10px 20px;font:inherit;cursor:pointer';
  done.onclick=()=>navigate(false);
  done.focus();
  window.SolarIsland.complete=true;
}
window.SolarIsland = {
  request: globalThis.solarRequest, benchmark, samples,
  run_test() { navigate(true); },
  get software() {
    const gl=document.getElementById('canvas').getContext('webgl2');
    const ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return !!ext && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  },
  start_level(name) {
    panel ??= panelForRun();
    panel.textContent='Testing '+name+' · '+(samples.length+1)+' of 4';
  },
  record(text) { samples.push(JSON.parse(text)); },
  finish
};

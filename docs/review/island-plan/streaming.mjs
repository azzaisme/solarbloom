// Run from a disposable browser context. No player profiles or saved games are opened.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { host:'127.0.0.1', hmr:false, watch:null }, logLevel:'silent' });
await server.listen();
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',
  args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info','--disable-dev-shm-usage']});
try {
  for (const tier of ['low','high']) for (const gen of [6,5]) {
    const p = await browser.newPage({viewport:{width:720,height:432}});
    p.on('pageerror',e=>console.error(e.message));
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/docs/review/island-plan/streaming.html?tier='+tier+(gen===5?'&legacy':''));
    await p.waitForFunction(()=>!!window.visit);
    for (const [id,x,z] of [['falls',-4,22],['market',25,11],['summit',57,-63]]) {
      const result = await p.evaluate(([x,z])=>window.visit(x,z),[x,z]);
      console.log(JSON.stringify({id,...result}));
    }
    await p.close();
  }
} finally {await browser.close();await server.close()}

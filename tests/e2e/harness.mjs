// Shared browser-test harness: static server over dist/, system-Chrome launch, input helpers.
// Software WebGL (SwiftShader) is the default so CI works without a GPU; set RIFT_GPU=1 to use
// the machine's real GPU. Every result records which renderer actually ran.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';

const MIME={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp','.txt':'text/plain','.mp4':'video/mp4','.wasm':'application/wasm'};
export const DIST=resolve(import.meta.dirname,'../../dist');

export function findChrome(){
 const candidates=[process.env.CHROMIUM,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].filter(Boolean);
 const found=candidates.find(p=>existsSync(p));
 if(!found)throw new Error('No Chrome/Chromium found. Install one or set CHROMIUM=/path/to/chrome. Tried: '+candidates.join(', '));
 return found;
}

export async function startServer(root=DIST){
 if(!existsSync(resolve(root,'play.html')))throw new Error('dist/play.html is missing. Run "npm run build" first.');
 const missing=[];
 const server=createServer(async(req,res)=>{
  try{
   const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));
   if(!p.startsWith(root))throw new Error('outside root');
   const body=await readFile(p);
   res.writeHead(200,{'content-type':MIME[extname(p)]??'application/octet-stream','cache-control':'no-store'}).end(body);
  }catch{missing.push(req.url);res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {origin:'http://127.0.0.1:'+server.address().port,missing,close:()=>new Promise(r=>server.close(r))};
}

export async function launch(){
 const gpu=process.env.RIFT_GPU==='1';
 const args=gpu?['--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'];
 return chromium.launch({executablePath:findChrome(),headless:process.env.RIFT_HEADED!=='1',args});
}

// Opens a page with error capture. errors[] collects page errors, console errors and failed requests.
export async function openPage(browser,url,{viewport={width:640,height:360}}={}){
 const context=await browser.newContext({viewport,serviceWorkers:'block'});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
 page.on('requestfailed',r=>errors.push('requestfailed: '+r.url()+' '+(r.failure()?.errorText??'')));
 page.on('response',r=>{if(r.status()>=400)errors.push('http '+r.status()+': '+r.url());});
 await page.goto(url);
 return {context,page,errors};
}

export const readGame=page=>page.evaluate(()=>{
 const d=document.querySelector('#game').dataset,num=s=>s.split(',').map(Number);
 const text=id=>document.getElementById(id)?.textContent??'';
 return {state:d.state,map:d.playedMap,tick:+d.tick,pos:num(d.position),look:num(d.look),motion:d.motion,alive:d.alive==='true',hp:+d.hp,lookMode:d.lookMode,
  ammo:+text('ammo'),reserve:text('reserve'),gearName:text('gearName'),gearState:text('gearState'),frameMedian:+d.frameMedian};
});

export async function startMatch(page,{map='metro',mode='ffa',bots=1,difficulty='easy'}={}){
 await page.selectOption('#mapSelect',map);
 await page.selectOption('#mode',mode);
 await page.selectOption('#difficulty',difficulty);
 if(mode==='ffa')await page.fill('#bots',String(bots));
 await page.click('#deploy');
 await page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.state==='match'&&+d.tick>2;},{},{timeout:120000,polling:100});
}

export const waitTicks=(page,n,timeout=90000)=>readGame(page).then(g=>page.waitForFunction(t=>+document.querySelector('#game').dataset.tick>=t,g.tick+n,{timeout,polling:100}));
export const waitAlive=page=>page.waitForFunction(()=>{const d=document.querySelector('#game').dataset;return d.state==='match'&&d.alive==='true';},{},{timeout:60000,polling:100});

export async function rendererInfo(page){
 return page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2');if(!gl)return 'no-webgl2';const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown';});
}
export const isSoftwareRenderer=r=>/swiftshader|llvmpipe|software/i.test(r);

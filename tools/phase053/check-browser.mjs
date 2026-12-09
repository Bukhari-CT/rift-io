import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const dist=resolve(process.argv[2]??'dist'), out=resolve(process.argv[3]??'metro-browser-evidence');
await mkdir(out,{recursive:true});
const type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try {
  const p=resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  assert(p.startsWith(dist+'/'));
  const bytes=await readFile(p);res.writeHead(200,{'content-type':type[extname(p)]??'application/octet-stream','cache-control':'no-store'}).end(bytes);
 } catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:process.env.RIFT_SOFTWARE_WEBGL==='1'?['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']:[]});
const results=[],errors=[],external=[];
try{
 for(const mode of (process.env.RIFT_BROWSER_MODES??'ffa,tdm').split(',')){
  const context=await browser.newContext({viewport:{width:1170,height:680},deviceScaleFactor:1,serviceWorkers:'block',...(process.env.RIFT_BROWSER_CLIP==='1'?{recordVideo:{dir:out,size:{width:900,height:524}}}:{})});
  await context.route('**/*',r=>{const u=r.request().url();if(u.startsWith(origin)||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();external.push(u);return r.abort();});
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin))errors.push(r.status()+' '+new URL(r.url()).pathname);});
  const begin=Date.now();
  try{
   await page.goto(origin+'/play.html');
   const e=id=>page.locator('#'+id);
   await e('mapSelect').selectOption('station');await page.waitForFunction(()=>document.querySelector('#game').dataset.map==='station');
   await e('mapSelect').selectOption('dust');await page.waitForFunction(()=>document.querySelector('#game').dataset.map==='dust');
   await e('mapSelect').selectOption('metro');await page.waitForFunction(()=>document.querySelector('#game').dataset.map==='metro');
   await e('mode').selectOption(mode);
   await e('difficulty').selectOption(mode==='ffa'?'easy':'intermediate');
   if(mode==='ffa')await e('bots').fill('2');else{await e('blue').fill('1');await e('red').fill('1');}
   await e('duration').selectOption('60');await e('limit').selectOption('3');
   await e('menuSettings').click();await e('meter').check();await e('resume').click();
   const launch=Date.now();await e('deploy').click();
   await page.waitForFunction(()=>{const {state,playedMap,tick}=document.querySelector('#game').dataset;return state==='match'&&playedMap==='metro'&&+tick>2;},{},{timeout:85000,polling:100});
   const loadedMs=Date.now()-launch;
   const capture=async()=>page.evaluate(()=>{const d=document.querySelector('#game').dataset;let gl=document.createElement('canvas').getContext('webgl2');let ext=gl?.getExtension('WEBGL_debug_renderer_info');return {x:d.position,mode:document.querySelector('#modeLabel').textContent,tick:+d.tick,median:+d.frameMedian,p95:+d.frameP95,n:+d.frameSamples,draw:d.drawMs,activeMeshes:+d.activeMeshes,activeIndices:+d.activeIndices,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};});
   const before=await capture();
   await page.screenshot({path:join(out,mode+'-street.jpg'),quality:92});
   await page.keyboard.down('KeyW');
   try{await page.waitForFunction(p=>Math.abs(Number(document.querySelector('#game').dataset.position.split(',')[2])-Number(p.split(',')[2]))>1,before.x,{timeout:22000,polling:100});}finally{await page.keyboard.up('KeyW');}
   const walked=await capture();
   await page.keyboard.press('KeyP');await e('settings').waitFor({state:'visible'});
   await e('resume').click();await e('settings').waitFor({state:'hidden'});
   await page.waitForFunction(t=>+document.querySelector('#game').dataset.tick>t,walked.tick,{timeout:16000,polling:100});
   await page.screenshot({path:join(out,mode+'-walk.jpg'),quality:92});
   if(process.env.RIFT_BROWSER_CLIP==='1'){
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2300);await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyD');await page.waitForTimeout(1500);await page.keyboard.up('KeyD');
    await page.mouse.move(730,315);await page.mouse.move(810,328,{steps:5});
    await page.waitForTimeout(1350);
   }
   let matchResult=null;
   if(process.env.RIFT_BROWSER_COMPLETE==='1'){
     await e('results').waitFor({state:'visible',timeout:140000});
     matchResult=await e('resultScore').innerText();
     await page.screenshot({path:join(out,mode+'-results.jpg'),quality:88});
   }
   results.push({mode,loadedMs,elapsed:Date.now()-begin,before,walked,matchResult});
   await writeFile(join(out,'browser.json'),JSON.stringify({results,errors,external},null,2));
  } catch(err){await page.screenshot({path:join(out,mode+'-failure.jpg'),timeout:12000}).catch(()=>{});throw err;}
  finally{await context.close();if(process.env.RIFT_BROWSER_CLIP==='1')await page.video()?.saveAs(join(out,mode+'-gameplay.webm'));}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({results,errors,external},null,2));
}finally{await browser.close();server.close();}

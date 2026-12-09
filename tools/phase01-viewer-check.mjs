// Browser QA against the built review lab, not an authentication session.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';
import {mountCandidates, validateManifest} from '../src/lab/candidates.ts';
assert.deepEqual(validateManifest({version:1,candidates:[]}),{version:1,candidates:[]});
assert.throws(()=>validateManifest({version:2,candidates:[]}));
assert.throws(()=>validateManifest({version:1,candidates:[{id:'invalid',glb:'https://invalid.example/no.glb'}]}));
assert.throws(()=>validateManifest({version:1,candidates:Array(13).fill(null)}));
const actualFetch=globalThis.fetch;
globalThis.location=new URL('http://localhost/rift/');
const text={textContent:''}, empty={append(){assert.fail('unexpected candidate card');}}, controls={hidden:true};
const mockRoot={querySelector:x=>({'[data-candidate-status]':text,'[data-candidate-list]':empty,'[data-candidate-angles]':controls})[x]};
for(const [response,expected] of [[new Response(null,{status:404}),/Acquisition pending/],[Response.json({version:1,candidates:[]}),/Acquisition pending/],[Response.json({version:1,candidates:[{id:'invalid'}]}),/No candidate evidence loaded/],[new Response(null,{status:503}),/No candidate evidence loaded/]]){
 globalThis.fetch=async request=>{assert.equal(request.pathname,'/rift/lab/phase01/candidates.json');return response;};
 await mountCandidates(mockRoot,'/rift/');assert.match(text.textContent,expected);assert.equal(controls.hidden,true);
}
globalThis.fetch=actualFetch;delete globalThis.location;
console.log('Phase 0.1 manifest and empty/rejected evidence status contract passed.');
if(process.argv.includes('--contract-only'))process.exit(0);

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright-core');
const root=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/$/,'/index.html'));
  if(!path.startsWith(root+sep))throw Error();
  const data=await readFile(path);res.writeHead(200,{'content-type':types[extname(path)]??'application/octet-stream'}).end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--enable-gpu','--ignore-gpu-blocklist']});
 const url='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:1440,height:950}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.getByRole('link',{name:'Phase 0.1 comparison'}).click();
 const status=page.locator('[data-candidate-status]');
 if(process.argv.includes('--populated')){
  await status.getByText(/3 candidates with packaged review evidence/).waitFor();
  const cards=page.locator('.candidate-card');
  assert.equal(await cards.count(),3);
  await page.getByRole('group',{name:'Candidate camera angle'}).getByRole('button',{name:'Rear',exact:true}).click();
  assert.equal(await cards.locator('img[alt*="Blender render · Rear"]').count(),3);
  await page.getByRole('group',{name:'Render source'}).getByRole('button',{name:'Babylon.js captures',exact:true}).click();
  assert.equal(await cards.locator('img[alt*="Babylon.js render · Rear"]').count(),3);
  for(const pic of await cards.locator('img').all()){
   await pic.scrollIntoViewIfNeeded();
   await pic.evaluate(el=>el.decode());
   assert(await pic.evaluate(el=>el.naturalWidth>0));
  }
  const first=cards.first();
  await first.getByRole('button',{name:'Open live 3D',exact:true}).click();
  await first.getByText(/Live Babylon.js preview/).waitFor({timeout:90000});
  assert(await first.locator('canvas').isVisible());
  await first.getByRole('button',{name:'Close live 3D',exact:true}).click();
  assert(await first.locator('img').isVisible());
 }else{
  await status.getByText(/Acquisition pending/).waitFor();
  assert.equal(await page.locator('.candidate-card').count(),0);
  assert(!(await page.locator('[data-candidate-angles]').isVisible()));
 }
 for(const mode of ['recon','viewmodel','station']){
  await page.locator('[data-mode='+mode+']').click();await page.locator('#loading').waitFor({state:'hidden',timeout:30000});
  assert(await page.locator('#view').isVisible());
  assert(await page.locator('#download').isVisible());
 }
 // Browser-only route interception: validates rejection without packaging any demo record.
 await page.route('**/lab/phase01/candidates.json',r=>r.fulfill({json:{version:1,candidates:[{id:'invalid',glb:'https://example.invalid/no.glb'}]}}));
 await page.reload();
 await status.getByText(/No candidate evidence loaded/).waitFor();
 assert.equal(await page.locator('.candidate-card').count(),0);
 await page.setViewportSize({width:390,height:844});
 assert(await page.locator('#candidateTitle').isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log('Phase 0.1 browser QA passed for '+(process.argv.includes('--populated')?'all three real candidates, matched camera angles, both render sources, live Babylon preview, ':'empty state, ' )+'all three original scenes, invalid manifest rejection, narrow layout, and zero page errors.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}

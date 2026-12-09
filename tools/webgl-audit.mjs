// Isolated local renderer regression fixture, not a logged-in/native browser session.
import {createServer} from 'node:http';import {createReadStream,statSync} from 'node:fs';import {mkdir,writeFile} from 'node:fs/promises';import {join,extname,normalize,resolve,sep} from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const m=process.env.PLAYWRIGHT_MODULE??'playwright-core';
const {chromium}=await import(m);
const root=resolve('dist');const type={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.mp4':'video/mp4'};
const web=createServer((req,res)=>{
 let path=normalize(join(root,decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)));
 if(!path.startsWith(root+sep)&&path!==root){res.writeHead(404).end();return;}
 try{if(statSync(path).isDirectory())path=join(path,'index.html');res.writeHead(200,{'content-type':type[extname(path)]??'application/octet-stream'});createReadStream(path).pipe(res);}catch{res.writeHead(404).end();}
});
await new Promise(r=>web.listen(0,'127.0.0.1',r));
const rootURL='http://127.0.0.1:'+web.address().port+'/';
const dev=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--enable-gpu','--ignore-gpu-blocklist']});
const p=await dev.newPage({viewport:{width:1440,height:950},deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const proof=[];
const asset=p.locator('#view');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function ready(index){
 await p.locator('[data-mode='+index+']').click();
 await p.locator('#modeBadge').getByText('BABYLON.JS / LIVE 3D',{exact:true}).waitFor({timeout:30000});
 await p.locator('#loading').waitFor({state:'hidden',timeout:30000});
 assert(await asset.isVisible());
}
await mkdir('evidence',{recursive:true});
try{
 await p.goto(rootURL,{waitUntil:'load'});await p.locator('#quality').selectOption('standard');
 await ready('recon');await p.locator('#fps').getByText(/FPS median/).waitFor({timeout:18000});
 const clips=await p.locator('#motion option').allTextContents();assert(clips.length>=15,clips.join(', '));
 await p.locator('#motion').selectOption('Idle');
 const pause=p.locator('#toggle');if((await pause.textContent())==='Pause')await pause.click();
 const neutral=hash(await asset.screenshot());
 await p.locator('[data-team=blue]').click();const blue=hash(await asset.screenshot());assert.notEqual(neutral,blue);
 await p.locator('[data-team=red]').click();const red=hash(await asset.screenshot());assert.notEqual(blue,red);
 await p.locator('[data-kit=recon_pack]').uncheck();const noPack=hash(await asset.screenshot());assert.notEqual(red,noPack);
 await p.locator('[data-kit=recon_pack]').check();await p.locator('[data-team=neutral]').click();
 await p.locator('[data-angle=side]').click();const side=hash(await asset.screenshot());assert.notEqual(neutral,side);
 await p.locator('[data-angle=three]').click();await p.locator('#motion').selectOption('Walk');
 await p.locator('#scrub').press('Home');const wf=hash(await asset.screenshot());
 await p.locator('#scrub').press('End');await p.locator('#scrub').press('ArrowLeft');await p.locator('#scrub').press('ArrowLeft');const wf2=hash(await asset.screenshot());assert.notEqual(wf,wf2);
 await asset.screenshot({path:'evidence/recon-babylon.png'});
 proof.push({mode:'recon',performance:await p.locator('#fps').innerText(),clips,teamPixelDifferences:true,kitPixelDifference:true,scrubPixelDifference:true});
 await ready('viewmodel');
 const first=await p.locator('#motion option').allTextContents();assert(first.length>=6);
 await p.locator('#motion').selectOption('Charge');const before=hash(await asset.screenshot());
 await p.locator('#zoomIn').click();const zoom=hash(await asset.screenshot());assert.notEqual(before,zoom);
 await p.locator('#reset').click();await asset.screenshot({path:'evidence/viewmodel-babylon.png'});
 proof.push({mode:'viewmodel',performance:await p.locator('#fps').innerText(),clips:first,zoomPixelDifference:true});
 await ready('station');
 await p.locator('#fps').getByText(/FPS median/).waitFor({timeout:18000});
 await asset.screenshot({path:'evidence/station-babylon.png'});
 proof.push({mode:'station',performance:await p.locator('#fps').innerText()});
 assert.equal(errors.length,0,errors.join('\n'));
 await writeFile('evidence/webgl-audit.json',JSON.stringify({engine:'Chromium via software SwiftShader; 1440x950 page at DPR 1, standard',proof,errors},null,2)+'\n');
 console.log(JSON.stringify(proof,null,2));
}finally{await dev.close();web.close();}

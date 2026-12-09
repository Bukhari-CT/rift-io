// Local production-app QA against dist. No hosted changes and no outside requests.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve,sep,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const sibling='/workspace/scratch/3f328491ae00/qissa-lab/english/lemo';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??pathToFileURL(sibling+'/toolkit/node_modules/playwright-core/index.mjs').href);
const bin=process.env.CHROMIUM??await (await import(pathToFileURL(sibling+'/runtime/node_modules/@sparticuz/chromium/build/index.js').href)).default.executablePath();
const root=resolve(process.env.PHASE02_DIST??'dist'), dest=resolve(process.env.PHASE02_EVIDENCE??'../rift-phase02-work/evidence/babylon');
const pending=process.argv.includes('--pending'), fallbackOnly=process.argv.includes('--fallback-only'), motionOnly=process.argv.includes('--motion-only'),quick=process.argv.includes('--quick');
const types={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg','.mp4':'video/mp4'};
const server=createServer((req,res)=>{
 try{
  let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));
  if(!path.startsWith(root+sep)&&path!==root)throw Error();
  if(statSync(path).isDirectory())path=join(path,'index.html');
  res.writeHead(200,{'content-type':types[extname(path)]??'application/octet-stream'});createReadStream(path).pipe(res);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const manifest=await fetch(origin+'/lab/phase02/review.json').then(r=>r.ok?r.json():undefined);
if(!pending){assert(manifest?.modified,'Requires built Phase 0.2 manifest and GLBs');await mkdir(dest,{recursive:true});}
const args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding'];
const strong=['--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--enable-gpu','--ignore-gpu-blocklist'];
const shots=[], errors=[], requests=[], warnings=[];
const angles=['front','side','rear','three'], teams=['neutral','blue','red'], lighting=['neutral','gameplay'];
const digest=x=>createHash('sha256').update(x).digest('hex');
let browser;
try{
 if(!fallbackOnly){
  browser=await chromium.launch({executablePath:bin,headless:true,args:[...args,...strong]});
  const p=await browser.newPage({viewport:{width:1320,height:980},deviceScaleFactor:1});
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('console',m=>{if(m.type()==='warning')warnings.push(m.text());});
  await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin||u.protocol==='data:'?r.continue():r.abort();});
  await p.goto(origin);
  const section=p.locator('#phase02Review'), canvas=p.locator('#p2View');
  const ready=async name=>{
   await p.waitForFunction(expected=>{const state=document.querySelector('#phase02Review').dataset.phase02State;return state===expected||expected==='live'&&['fallback','unavailable'].includes(state);},name,{timeout:45000});
   assert.equal(await section.getAttribute('data-phase02-state'),name);
  };
  await ready('ready');
  await p.getByRole('link',{name:/Production candidate/}).click();
  await p.locator('#p2Open').click();
  if(pending){await ready('unavailable');assert(await canvas.isHidden());console.log('No candidate packaged; production pane honestly reports unavailable.');}
  else if(motionOnly){
   await ready('live');
   const take=p.locator('#p2Motion');const options=await take.locator('option').allTextContents();
   assert(options.length>=9);assert(options.every(x=>!x.includes('P02_CAL')&&!x.includes('_')));
   const before=await canvas.screenshot({path:join(dest,'animated-rest.png')});
   const walk=await take.locator('option').evaluateAll(opts=>opts.find(o=>o.textContent.toLowerCase()==='walk')?.value);
   assert(walk,'Walk take missing');await take.selectOption(walk);await p.waitForTimeout(500);
   const after=await canvas.screenshot({path:join(dest,'animated-walk.png')});
   assert.notEqual(digest(before),digest(after),'Actual RECON rest and Walk differ');
   await take.selectOption('');
   const restored=await canvas.screenshot({path:join(dest,'animated-rest-restored.png')});
   assert.equal(digest(before),digest(restored),'Original bind pose restored after playback');
   await writeFile(join(dest,'take-report.json'),JSON.stringify({options,rest:digest(before),walk:digest(after),restored:digest(restored),errors,warnings},null,2)+'\n');
   assert.deepEqual(errors,[]);console.log('Actual WebGL animated candidate: '+(options.length-1)+' imported takes; Walk pixels differ and Rest reproduces original frame.');
  }
  else if(quick){
   await ready('live');
   const btn=(type,v)=>p.locator('[data-p2-'+type+'][value='+v+']');
   const shot=async name=>digest(await canvas.screenshot({path:join(dest,name+'.png')}));
   await btn('lighting','gameplay').click();await btn('angle','three').click();
   const palette={};
   for(const t of teams){await btn('team',t).click();palette[t]=await shot('final-modified-gameplay-'+t+'-three');}
   assert.equal(new Set(Object.values(palette)).size,3,'All three team finishes visibly distinct under gameplay lighting');
   await btn('team','neutral').click();
   const controls=await p.locator('#p2Gear label').allTextContents();
   const pack=controls.findIndex(c=>/pack/i.test(c));assert(pack>=0);
   const toggle=p.locator('#p2Gear input').nth(pack);
   await btn('angle','rear').click();const packOn=await shot('final-gear-pack-on');
   await toggle.uncheck();const packOff=await shot('final-gear-pack-off');
   assert.notEqual(packOn,packOff);
   await toggle.check();
   assert.deepEqual(errors,[]);
   await writeFile(join(dest,'quick-report.json'),JSON.stringify({model:manifest.modified.file,measured:await p.locator('#p2Stats').innerText(),palette,packOn,packOff,controls,errors,warnings},null,2)+'\n');
   console.log('Final interactive browser: gameplay neutral/blue/red ¾ and verified backpack toggle produced distinct visuals.');
  }
  else {
   try{await ready('live');}catch(e){console.error(await p.locator('#p2Status').innerText(),warnings,errors);throw e;}
   const btn=(type,v)=>p.locator('[data-p2-'+type+'][value='+v+']');
   const shot=async(file)=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const png=await canvas.screenshot({path:join(dest,file+'.png'),timeout:30000});
    const data={file:file+'.png',sha256:digest(png),bytes:png.length};
    shots.push(data);return data.sha256;
   };
   const modifiedStats=await p.locator('#p2Stats').innerText();
   const modifiedStatus=await p.locator('#p2Status').innerText();
   assert.match(await p.locator('#p2StatsNote').innerText(),/Measured/);
   assert(await p.locator('#p2TeamPanel').isVisible(),'No verified team materials on modified source');
   for(const l of lighting){
    await btn('lighting',l).click();
    for(const t of teams){
     await btn('team',t).click();
     const group=[];
     for(const a of angles){await btn('angle',a).click();group.push(await shot('modified-'+(l==='neutral'?'studio':l)+'-'+t+'-'+a));}
     assert.equal(new Set(group).size,4,'All camera angles must be visually different');
    }
   }
   for(const l of ['studio','gameplay'])for(const a of angles){
    assert.equal(new Set(teams.map(t=>shots.find(x=>x.file==='modified-'+l+'-'+t+'-'+a+'.png').sha256)).size,3,'Distinct team finishes');
   }
   for(const t of teams)for(const a of angles){
    assert.notEqual(shots.find(x=>x.file==='modified-studio-'+t+'-'+a+'.png').sha256,shots.find(x=>x.file==='modified-gameplay-'+t+'-'+a+'.png').sha256,'Distinct lighting treatments');
   }
   await btn('lighting','neutral').click();await btn('team','neutral').click();await btn('angle','three').click();
   const baseline=await shot('modified-gear-baseline');
   const gear=p.locator('#p2Gear input');const labels=await p.locator('#p2Gear label').allTextContents();
   for(let i=0;i<labels.length;i++){
    const view=/pack|rear/i.test(labels[i])?'rear':/pouch|side|utility/i.test(labels[i])?'side':'three';
    await btn('angle',view).click();
    await gear.nth(i).uncheck();const changed=await shot('gear-'+String(i+1).padStart(2,'0')+'-off');
    await gear.nth(i).check();const restored=await shot('gear-'+String(i+1).padStart(2,'0')+'-on');
    assert.notEqual(changed,restored,'Gear toggle should visibly change the model: '+labels[i]);

   }
   await btn('angle','three').click();
   await p.locator('#p2ZoomIn').click();assert.notEqual(await shot('modified-zoom-check'),baseline);
   await p.locator('#p2Reset').click();
   await p.locator('#p2Orbit').click();await p.waitForTimeout(400);await p.locator('#p2Orbit').click();
   assert.notEqual(await shot('modified-orbit-check'),baseline);
   const clips=await p.locator('#p2Motion option').allTextContents();
   if(clips.length>1){await p.locator('#p2Motion').selectOption({index:1});await p.waitForTimeout(350);await shot('modified-take-01');await p.locator('#p2Motion').selectOption('');}
   let originalStats;
   if(manifest.original){
    await btn('variant','original').click();await ready('live');
    originalStats=await p.locator('#p2Stats').innerText();
    const group=[];for(const a of angles){await btn('angle',a).click();group.push(await shot('original-studio-neutral-'+a));}
    assert.equal(new Set(group).size,4,'Original angles must produce distinct pixels');
    assert.notEqual(group[0],shots.find(x=>x.file==='modified-studio-neutral-front.png').sha256,'Original differs from modified');
    await btn('variant','modified').click();await ready('live');
    await btn('angle','front').click();
    assert.equal(await shot('modified-studio-neutral-return'),shots.find(x=>x.file==='modified-studio-neutral-front.png').sha256,'Neutral authored color preserved after switching asset and palettes');
   }
   const metadata=await p.evaluate(()=>{
    const test=document.createElement('canvas'),g=test.getContext('webgl2');const ext=g?.getExtension('WEBGL_debug_renderer_info');
    return {renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,userAgent:navigator.userAgent,dpr:devicePixelRatio};
   });
   assert.deepEqual(errors,[]);
   const external=requests.filter(x=>{const u=new URL(x);return u.origin!==origin&&u.protocol!=='data:';});
   assert.deepEqual(external,[]);
   await writeFile(join(dest,'webgl-report.json'),JSON.stringify({metadata,modifiedStats,modifiedStatus,originalStats,gear:labels,clips,shots,errors,warnings},null,2)+'\n');
   console.log('Phase 0.2 production app:',shots.length,'actual rendered PNGs,',labels.length,'individual equipment switches;',clips.slice(1).length,'animation takes.');
  }
  await browser.close();browser=undefined;
 }
 if(!pending&&!motionOnly&&!quick&&!process.argv.includes('--live-only')){
  browser=await chromium.launch({executablePath:bin,headless:true,args:[...args,'--disable-webgl','--disable-webgl2']});
  const p=await browser.newPage({viewport:{width:390,height:850},deviceScaleFactor:1});
  await p.goto(origin);
  const section=p.locator('#phase02Review');
  await p.locator('#p2Open').click();
  await section.locator('xpath=self::*[@data-phase02-state="fallback"]').waitFor({timeout:35000});
  const still=p.locator('#p2Still');
  const seen=[];
  for(const side of ['modified','original']){
   const asset=manifest[side];if(!asset)continue;
   if(side==='original'){await p.locator('[data-p2-variant][value=original]').click();await section.locator('xpath=self::*[@data-phase02-state="fallback"]').waitFor();}
   for(const [team,sets] of Object.entries(asset.fallbackVariants??{}))for(const [light,angles] of Object.entries(sets)){
    if(await p.locator('[data-p2-team][value='+team+']').isVisible())await p.locator('[data-p2-team][value='+team+']').click();
    if(await p.locator('[data-p2-lighting][value='+(light==='studio'?'neutral':light)+']').isVisible())await p.locator('[data-p2-lighting][value='+(light==='studio'?'neutral':light)+']').click();
    for(const [angle,path] of Object.entries(angles)){
     await p.locator('[data-p2-angle][value='+angle+']').click();
     await p.waitForFunction(relative=>{const img=document.querySelector('#p2Still');return img.src.endsWith(relative)&&img.complete&&img.naturalWidth>0;},path);
     seen.push({side,team,light,angle,path});
    }
   }
  }
  assert(await still.isVisible());assert(await p.locator('#p2View').isHidden());assert(await p.locator('#p2GearPanel').isHidden());assert(await p.locator('#p2MotionPanel').isHidden());
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await writeFile(join(dest,'fallback-report.json'),JSON.stringify({viewer:'Chromium WebGL disabled',viewport:[390,850],seen,controls:'Gear and motion hidden; no live canvas'},null,2)+'\n');
  console.log('Phase 0.2 disabled-WebGL proof:',seen.length,'packaged stills loaded on 390px viewport.');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}

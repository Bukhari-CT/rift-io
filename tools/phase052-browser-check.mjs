// Isolated production smoke. Run npm run build first.
// PLAYWRIGHT_MODULE may point at any installed playwright/playwright-core entry.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,extname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=resolve(process.env.RIFT_DIST??join(root,'dist'));
const out=resolve(process.env.RIFT_QA_OUT??join(root,'phase052-browser-evidence'));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const bin=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:undefined;
const selected=process.argv[2]??'all';
const width=864,height=486;await mkdir(out,{recursive:true});
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4'};
const server=createServer(async(q,s)=>{try{const p=resolve(dist,'.'+new URL(q.url,'http://127.0.0.1').pathname);if(!p.startsWith(dist+'/'))throw Error();const data=await readFile(p);s.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});s.end(data);}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??await bin?.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling']});
const records=[],warnings=[],errors=[],contexts=[],matches=[];
const save=async(name,data)=>{records.push({name,...data});console.log(name,JSON.stringify(data));await writeFile(join(out,'partial.json'),JSON.stringify({records,matches,errors,warnings},null,2));};
let activePage;
async function setup(label,{denied=false,full=false,video=false}={}){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,...(video?{recordVideo:{dir:join(out,'raw'),size:{width,height}}}:{})});
 contexts.push(context);
 const page=activePage=await context.newPage();
 const began=Date.now();
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error'){warnings.push(m.text().slice(0,1600));console.log('WARN',m.text().slice(0,200));}});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e);});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin))errors.push(r.status()+' '+r.url().replace(origin,''));});
 await page.addInitScript(({denied,full})=>{
  localStorage.setItem('rift05-settings',JSON.stringify({quality:full?'full':'fast',meter:true,volume:'52',fov:'86'}));
  // Reproducible browser fixture; never shipped as game defaults.
  window.riftInputQA=[]; for(const t of ['mousedown','mouseup','pointerlockchange','pointerlockerror','pointercancel'])document.addEventListener(t,e=>{window.riftInputQA.push([t,e.target?.id,e.button,e.buttons]);},true);
  Math.random=(()=>{let seed=506087;return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);})();
  if(denied)Object.defineProperty(HTMLCanvasElement.prototype,'requestPointerLock',{configurable:true,value:()=>Promise.reject(new DOMException('Denied by regression fixture','NotAllowedError'))});
 },{denied,full});
 const loc=id=>page.locator('#'+id);
 const snapshot=()=>page.evaluate(()=>{const d=document.querySelector('#game').dataset,g=id=>document.getElementById(id)?.textContent;return {state:d.state,view:d.lookMode,position:d.position?.split(',').map(Number),look:d.look?.split(',').map(Number),motion:d.motion,anim:d.animation,alive:d.alive==='true',aim:d.aim==='true',tick:+d.tick,ammo:+g('ammo'),hp:+g('hp'),gear:g('gearName'),tally:d.tally,fps:g('fps'),frame50:+d.frameMedian,frame95:+d.frameP95,draw:+d.drawMs,action:+d.actionMs,lookDelay:+d.lookMs,samples:+d.frameSamples,gearShown:d.equippedBots,botVisual:d.botVisual,playerName:d.playerName,operator:d.operator,teamIndicator:d.teamIndicator,map:d.playedMap,equipmentReady:d.equipmentReady,drawCalls:+d.drawCalls,activeMeshes:+d.activeMeshes,activeIndices:+d.activeIndices,renderSize:d.renderSize,score:g('matchTop'),feed:g('feed'),result:g('resultScore')};});
 const shot=async n=>page.screenshot({path:join(out,label+'-'+n+'.jpg'),quality:90});
 const until=(fn,arg,ms=16000)=>page.waitForFunction(fn,arg,{timeout:ms,polling:100});
 const start=async(mode='tdm',difficulty='easy',blue='0',red='1',limit='25')=>{
  await loc('mode').selectOption(mode);await loc('difficulty').selectOption(difficulty);await loc('duration').selectOption('60');await loc('limit').selectOption(limit);
  if(mode==='tdm'){await loc('blue').fill(blue);await loc('red').fill(red);}else await loc('bots').fill(red);
  await loc('deploy').click();
  await until(()=>document.querySelector('#game').dataset.state==='match' && +document.querySelector('#game').dataset.tick>4,null,55000);
 };
 await page.goto(origin+'/play.html');
 await page.locator('#mapSelect').selectOption(process.env.RIFT_QA_MAP??'station');
 const gl=await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g?.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):null;});assert(gl);
 return {context,page,loc,snapshot,shot,until,start,began,gl};
}
const delta=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
async function checkHangar(){
 const {context,page,loc,shot,start,until,snapshot}=await setup('hangar');
 await shot('operations');await loc('profileOpen').click();await loc('username').fill('A<bad>');
 await loc('nameForm').locator('button[type=submit]').click();assert((await loc('nameStatus').innerText()).includes('Use only'));
 await loc('username').fill('Orbit Pilot');await loc('nameForm').locator('button[type=submit]').click();
 await until(()=>document.getElementById('heroUsername').textContent==='Orbit Pilot');await shot('profile');
 await loc('hangarClose').click();await loc('operatorOpen').click();
 await until(()=>document.getElementById('opLoad').textContent.startsWith('Drag'),null,48000);
 for(const skin of ['recon','phantom','sandstorm','ghostline','titan','rogue']){
  await page.locator('#operatorOptions [data-skin='+skin+']').click();await page.waitForTimeout(220);await shot('skin-'+skin);
 }
 await page.locator('#operatorOptions [data-skin=ghostline]').click();
 await page.locator('#operatorPanel [data-team=red]').click();await shot('operator-red');
 await page.locator('#operatorPanel [data-team=blue]').click();await shot('operator-blue');
 await loc('equipOperator').click();await until(()=>document.getElementById('heroOperator').textContent==='GHOSTLINE');
 await loc('hangarClose').click();await loc('loadoutOpen').click();
 await until(()=>!document.querySelector('#equipItem').disabled,null,48000);await shot('primary');
 await loc('equipItem').click();
 await page.locator('#equipmentOptions [data-item=phantom-p9]').click();
 await until(()=>!document.querySelector('#equipItem').disabled,null,48000);
 await shot('secondary');await loc('equipItem').click();
 assert((await loc('kitStatus').innerText()).includes('Phantom P9'));
 await loc('hangarClose').click();
 await page.reload();await page.locator('#mapSelect').selectOption(process.env.RIFT_QA_MAP??'station');
 await until(()=>document.getElementById('heroUsername').textContent==='Orbit Pilot'&&document.getElementById('heroOperator').textContent==='GHOSTLINE');
 await start('ffa','easy','0','2','15');
 const player=await snapshot(),roster=JSON.parse(player.botVisual);
 assert.equal(player.operator,'ghostline');assert.equal(player.playerName,'Orbit Pilot');assert.equal(player.teamIndicator,'neutral');assert.equal(player.equipmentReady,'true');
 assert(roster.every(a=>a.teamIndicator===null&&a.wristBound));assert(new Set(roster.map(a=>a.operator)).size>1);
 await shot('profile-in-ffa');
 await page.keyboard.down('Tab');await until(()=>!document.getElementById('board').hidden);
 assert((await loc('boardRows').innerText()).includes('Orbit Pilot'));await shot('scoreboard');await page.keyboard.up('Tab');
 assert(player.gear.includes('Phantom P9'));
 await page.keyboard.press('KeyQ');
 await until(()=>document.getElementById('gearName').textContent.includes('RIFT AR-01'));
 await shot('swapped-in-match');
 await save('hangar-profile-skins-actual-equipment-and-ffa',{player,after:await snapshot(),roster,persisted:true});
 await context.close();
}
async function controls(denied){
 const label=denied?'window':'locked';
 const {context,page,loc,snapshot,shot,until,start,gl}=await setup(label,{denied});
 await start(denied?'tdm':'ffa');
 const first=await snapshot();
 const marker=await page.evaluate(()=>{
  const e=document.querySelector('#reticle'),{x,y,width,height}=e.getBoundingClientRect(),s=getComputedStyle(e),ink=getComputedStyle(e.querySelector('.ink')),outer=getComputedStyle(e.querySelector('.outline'));
  return {width,height,errX:x+width/2-innerWidth/2,errY:y+height/2-innerHeight/2,visibility:s.visibility,stroke:ink.stroke,darkOutline:outer.stroke};
 });
 assert(marker.width>=25&&Math.abs(marker.errX)<=.5&&Math.abs(marker.errY)<=.5&&marker.visibility==='visible');
 await save(label+'-first-frame-reticle',marker);
 await shot('first-frame');
 const roster=JSON.parse(first.botVisual??'[]');assert(roster.length>0&&roster.every(a=>a.wristBound&&a.triangles>0));
 await page.mouse.move(width/2,height/2);await page.keyboard.down('KeyW');await page.mouse.down({button:'left'});
 try{await until(mode=>document.querySelector('#game').dataset.lookMode===mode,denied?'fallback':'locked',5500);}
 catch(e){console.log('CAPTURE DIAGNOSTIC',await page.evaluate(()=>({center:document.elementFromPoint(innerWidth/2,innerHeight/2)?.id,mode:document.querySelector('#game').dataset.lookMode,pointer:document.pointerLockElement?.id,events:window.riftInputQA,fn:String(document.querySelector('canvas')?.requestPointerLock).slice(0,160)})));throw e;}
 // Real browser movement via CDP; while locked, dispatch a relative event using the browser event path.
 // This supplies movementX/Y explicitly because headless CDP mouse movement may send absolute warp values.
 if(denied)await page.mouse.move(width/2+39,height/2+9,{steps:4});
 else await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:39,movementY:9,bubbles:true})));
 await until(([ammo,z])=>{const d=document.querySelector('#game').dataset;return +document.querySelector('#ammo').textContent<ammo-1&&+d.position.split(',')[2]>z+.43;},[first.ammo,first.position[2]]);
 const chord=await snapshot();
 assert(Math.abs(chord.look[0]-first.look[0])>.044);
 await page.mouse.up({button:'left'});await page.keyboard.up('KeyW');await save(label+'-move-hold-fire-look',{first,chord,gl});await shot('fire');
 const preAim=await snapshot();
 await page.keyboard.down('KeyA');await page.mouse.down({button:'right'});
 await until(pos=>{const d=document.querySelector('#game').dataset,p=d.position.split(',').map(Number);return d.aim==='true'&&Math.hypot(pos[0]-p[0],pos[2]-p[2])>.14;},preAim.position);
 const aimed=await snapshot();assert(aimed.aim);
 // While RMB is held, left fire must still reach the authority.
 await page.mouse.down({button:'left'});
 await until(ammo=>+document.querySelector('#ammo').textContent<ammo,aimed.ammo);
 await page.mouse.up({button:'left'});await page.mouse.up({button:'right'});await page.keyboard.up('KeyA');
 await save(label+'-aim-strafe-and-chord',{aimed,after:await snapshot()});await shot('aim');
 const preBack=await snapshot();await page.keyboard.down('KeyS');await until(([p,a])=>{const d=document.querySelector('#game').dataset,q=d.position.split(',').map(Number);return d.motion==='Walk'&&-(q[0]-p[0])*Math.sin(a)-(q[2]-p[2])*Math.cos(a)>.23;},[preBack.position,preBack.look[0]]);await page.keyboard.up('KeyS');const back=await snapshot();assert(delta(back.position,preBack.position)>.22);
 await page.keyboard.down('KeyD');await until(([p,a])=>{const d=document.querySelector('#game').dataset,q=d.position.split(',').map(Number);return d.motion==='Walk'&&(q[0]-p[0])*Math.cos(a)-(q[2]-p[2])*Math.sin(a)>.18;},[back.position,back.look[0]]);await page.keyboard.up('KeyD');const right=await snapshot();assert(delta(right.position,back.position)>.17);
 await save(label+'-backward-right',{preBack,back,right});
 await page.keyboard.press('KeyP');await loc('settings').waitFor({state:'visible'});const paused=await snapshot();await page.waitForTimeout(650);const still=await snapshot();assert.equal(still.tick,paused.tick);
 await loc('reticleSize').fill('42');await loc('reticleOpacity').fill('77');await loc('markerDot').uncheck();await shot('reticle-preview');
 await loc('resume').click();await loc('settings').waitFor({state:'hidden'});await until(t=>+document.querySelector('#game').dataset.tick>t,paused.tick);
 const adjusted=await page.evaluate(()=>{const e=document.querySelector('#reticle'),s=getComputedStyle(e);return [parseFloat(s.width),parseFloat(s.opacity),getComputedStyle(e.querySelector('.dot')).opacity];});assert(adjusted[0]===42&&adjusted[1]===.77&&adjusted[2]==='0');
 await save(label+'-pause-resume-reticle',{pausedTick:paused.tick,pausedForMs:650,resumed:await snapshot(),adjusted});
 await page.mouse.move(width/2,height/2);await page.keyboard.down('KeyW');await page.mouse.down({button:'left'});await page.waitForTimeout(280);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));const interrupted=await snapshot();
 await page.waitForTimeout(550);const released=await snapshot();assert.equal(released.ammo,interrupted.ammo);assert(delta(interrupted.position,released.position)<.6);
 await page.keyboard.up('KeyW');await page.mouse.up({button:'left'});
 await save(label+'-blur-no-stuck-actions',{interrupted,released});
 if(!denied){
  await page.mouse.move(width/2,height/2);await page.mouse.click(width/2,height/2);await until(()=>document.pointerLockElement===document.querySelector('#field'));
  await page.evaluate(()=>document.exitPointerLock());await until(()=>document.querySelector('#game').dataset.lookMode==='free');
  assert(await loc('settings').isHidden());await save('lock-release-match-continues',{view:await snapshot()});
 }
 await context.close();
}
async function repeatMatches(){
 const {context,page,loc,snapshot,shot,until,start,began}=await setup('match',{video:Boolean(process.env.RIFT_RECORD)});
 const variants=[['tdm','easy','1','2'],['ffa','intermediate','0','4'],['tdm','hard','1','3']];
 for(const [index,[mode,difficulty,blue,red]] of variants.entries()){
  await start(mode,difficulty,blue,red,'3');const init=await snapshot();const roster=JSON.parse(init.botVisual??'[]');assert(roster.length>0&&roster.every(a=>a.wristBound&&a.triangles>0));assert.equal(init.equipmentReady,'true');assert(roster.every(a=>mode==='ffa'?a.teamIndicator===null:['blue','red'].includes(a.teamIndicator)));
  await page.keyboard.down('KeyW');await page.keyboard.down('KeyF');await page.waitForTimeout(900);await page.keyboard.up('KeyF');await page.keyboard.up('KeyW');
  const history=[];let dead=false,redeployed=false,marked=false;
  const end=Date.now()+120000;
  while(Date.now()<end){
   const h=await snapshot();if(h.state==='results')break;
   history.push(h);
   if(!marked&&history.length>=4){marked=true;await shot(difficulty+'-live');}
   if(!h.alive&&!dead){dead=true;await shot(difficulty+'-down');}
   if(h.alive&&dead&&!redeployed){
    redeployed=true;await shot(difficulty+'-redeployed');await page.keyboard.down('KeyA');
    try{await until(pos=>{const d=document.querySelector('#game').dataset,p=d.position.split(',').map(Number);return d.alive==='true'&&d.motion==='Walk'&&Math.hypot(pos[0]-p[0],pos[2]-p[2])>.17;},h.position,4000);
     await save(difficulty+'-redeploy-movement',{alive:h.alive,before:h.position,after:(await snapshot()).position});}
    catch(e){await save(difficulty+'-redeploy-movement-not-observed',{position:h.position});}
    finally{await page.keyboard.up('KeyA');}
   }
   await page.waitForTimeout(470);
  }
  await loc('results').waitFor({state:'visible',timeout:8000});
  const result={mode,difficulty,init,text:await loc('resultScore').innerText(),rows:await loc('resultRows').innerText(),dead,redeployed,history,seconds:(Date.now()-began)/1000};
  matches.push(result);await shot(difficulty+'-result');await save('completed-match-'+(index+1),{mode,difficulty,dead,redeployed,outcome:result.text});
  if(index===2){await loc('rematch').click();await until(()=>document.querySelector('#game').dataset.state==='match'&&+document.querySelector('#game').dataset.tick>=2);const fresh=await snapshot();assert(fresh.tick<110&&fresh.tally==='0:0');await save('same-configuration-rematch-cleared-state',{fresh});await page.keyboard.press('KeyP');await loc('quit').click();}
  else await loc('leave').click();
 }
 await context.close();const path=await page.video()?.path();if(path)console.log('VIDEO',path);
}
async function redeploy(){
 const {context,page,snapshot,shot,until,start}=await setup('redeploy');
 await start('tdm','hard','0','1','25');
 await page.keyboard.down('KeyW');
 try{await until(()=>+document.querySelector('#game').dataset.position.split(',')[2]>-5,null,18000);}finally{await page.keyboard.up('KeyW');}
 await until(()=>document.querySelector('#game').dataset.alive==='false',null,35000);
 const dead=await snapshot();await page.keyboard.down('KeyA');await shot('down');
 try{
  await until(()=>{const d=document.querySelector('#game').dataset;return d.alive==='true'&&d.motion==='Walk';},null,16000);
  const fresh=await snapshot();assert(fresh.hp>0&&+fresh.tally.split(':')[1]>=+dead.tally.split(':')[1]);
  await until(pos=>{const d=document.querySelector('#game').dataset,q=d.position.split(',').map(Number);return d.alive==='true'&&d.motion==='Walk'&&Math.hypot(pos[0]-q[0],pos[2]-q[2])>.22;},fresh.position);
  const moving=await snapshot();await shot('moving');await save('held-move-across-respawn',{dead,fresh,moving});
 }finally{await page.keyboard.up('KeyA');}
 await context.close();
}
async function sampleQuality(full){
 const name=full?'quality':'performance', {context,snapshot,start,shot,page,gl}=await setup(name,{full});
 await start('tdm','easy','1','2','25');await page.waitForTimeout(2600);
 const history=[];for(let i=0;i<12;i++){history.push(await snapshot());await page.waitForTimeout(280);}
 await shot('arena');await save(name+'-frame-samples',{gl,viewport:[width,height],telemetry:history.filter(x=>x.samples>=6)});
 await context.close();
}
let failure;
try{
 if(['all','hangar'].includes(selected))await checkHangar();
 if(['all','fallback'].includes(selected))await controls(true);
 if(['all','lock'].includes(selected))await controls(false);
 if(['all','matches'].includes(selected))await repeatMatches();
 if(['all','redeploy'].includes(selected))await redeploy();
 if(['all','perf'].includes(selected)){await sampleQuality(false);await sampleQuality(true);}
 assert.equal(errors.length,0);
}catch(e){failure=e.stack;process.exitCode=1;console.log('FAIL',e.stack);try{await activePage?.screenshot({path:join(out,'failure.jpg')});}catch{}}
finally{
 await browser.close();server.close();await writeFile(join(out,'report.json'),JSON.stringify({records,matches,errors,warnings,failure},null,2));
}

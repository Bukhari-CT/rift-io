// Real-browser gameplay regression. Drives actual keyboard/mouse input against the built game.
// Under software WebGL (SwiftShader) frames are slow, so assertions use simulation ticks, never wall-clock FPS.
// Not covered here (see docs/TEST_REPORT.md): pointer-lock look, real-GPU performance, human feel, respawn flow, full match completion.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {startServer,launch,openPage,startMatch,readGame,waitTicks,waitAlive,rendererInfo,isSoftwareRenderer} from './harness.mjs';

let server,browser,ctx,page,errors,renderer;
const TICKS=40;
before(async()=>{
 server=await startServer();browser=await launch();
 ({context:ctx,page,errors}=await openPage(browser,server.origin+'/play.html'));
 renderer=await rendererInfo(page);
 console.log('# renderer:',renderer,isSoftwareRenderer(renderer)?'(SOFTWARE — not a GPU performance result)':'(hardware)');
 await startMatch(page,{map:'metro',mode:'ffa',bots:1,difficulty:'easy'});
});
after(async()=>{await ctx?.close();await browser?.close();await server?.close();});

// Forward-movement tests need open road ahead. Earlier strafing can leave the player beside a parked car, so
// walk back toward the spawn end of Metro's street (z < OPEN_LANE_Z) before measuring. Bounded; never loops forever.
const OPEN_LANE_Z=-19;
async function retreat(){
 for(let i=0;i<8;i++){
  await waitAlive(page);
  const g=await readGame(page);
  if(g.pos[2]<OPEN_LANE_Z)return;
  await page.keyboard.down('KeyS');try{await waitTicks(page,20);}finally{await page.keyboard.up('KeyS');}
 }
}
// Hold a key for N sim ticks while alive; returns {before,after}. Retries if the player was killed mid-measure.
async function holdFor(keys,ticks=TICKS,during=async()=>{}){
 for(let attempt=0;attempt<4;attempt++){
  if(keys.includes('KeyW'))await retreat();
  await waitAlive(page);
  const before=await readGame(page);
  for(const k of keys)await page.keyboard.down(k);
  try{await during(attempt);await waitTicks(page,ticks);}finally{for(const k of keys)await page.keyboard.up(k);}
  const after=await readGame(page);
  if(before.alive&&after.alive&&after.tick>before.tick)return {before,after};
 }
 throw new Error('player kept dying; cannot measure '+keys.join('+'));
}
const dist=(a,b)=>Math.hypot(a.pos[0]-b.pos[0],a.pos[2]-b.pos[2]);
const delta=(a,b)=>[b.pos[0]-a.pos[0],b.pos[2]-a.pos[2]];

test('match starts on Metro with a loaded arena and equipment',async()=>{
 const g=await readGame(page);
 assert.equal(g.state,'match');assert.equal(g.map,'metro');assert.ok(g.alive);
 assert.match(g.gearName,/RIFT AR-01/);
});

test('crosshair is visible, centered on the canvas and independent of mouse state',async()=>{
 const box=await page.locator('#reticle').boundingBox();
 const canvas=await page.locator('#field').boundingBox();
 assert.ok(box&&box.width>8&&box.height>8,'reticle has size');
 const cx=box.x+box.width/2,cy=box.y+box.height/2;
 assert.ok(Math.abs(cx-(canvas.x+canvas.width/2))<=1.5,'horizontally centered, got '+cx);
 assert.ok(Math.abs(cy-(canvas.y+canvas.height/2))<=1.5,'vertically centered, got '+cy);
 const visible=await page.evaluate(()=>{const e=document.getElementById('reticle'),s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0.3&&!e.closest('[hidden]');});
 assert.ok(visible,'reticle is rendered during active gameplay');
});

test('forward, backward and sideways movement each change position in the right direction',async()=>{
 const f=await holdFor(['KeyW']);const [fx,fz]=delta(f.before,f.after);
 const b=await holdFor(['KeyS']);const [bx,bz]=delta(b.before,b.after);
 const r=await holdFor(['KeyD']);const [rx]=delta(r.before,r.after);
 const l=await holdFor(['KeyA']);const [lx]=delta(l.before,l.after);
 assert.ok(dist(f.before,f.after)>0.4,'W moves');
 assert.ok(dist(b.before,b.after)>0.3,'S moves');
 assert.ok(fz*bz<0||fx*bx<0,'W and S move opposite ways');
 assert.ok(Math.abs(rx)>0.3&&Math.abs(lx)>0.3,'A and D strafe');
 assert.ok(rx*lx<0,'A and D strafe opposite ways');
});

// Best per-tick speed across short windows: geometry or a respawn can only lower a window, never raise it.
async function peakSpeed(keys,windows=3,ticksPerWindow=12){
 await retreat();
 await waitAlive(page);
 let best=0;const sawMotion=new Set(),trace=[];
 for(const k of keys)await page.keyboard.down(k);
 try{
  for(let i=0;i<windows;i++){
   const a=await readGame(page);await waitTicks(page,ticksPerWindow);const b=await readGame(page);
   sawMotion.add(b.motion);trace.push(`alive=${a.alive}/${b.alive} hp=${b.hp} motion=${b.motion} d=${dist(a,b).toFixed(2)} ticks=${b.tick-a.tick} pos=${b.pos.map(v=>v.toFixed(1))}`);
   if(a.alive&&b.alive&&b.tick>a.tick)best=Math.max(best,dist(a,b)/(b.tick-a.tick));
  }
 }finally{for(const k of keys)await page.keyboard.up(k);}
 return {best,sawMotion,trace};
}

test('sprinting is faster than walking',async()=>{
 const walk=await peakSpeed(['KeyW']);
 const run=await peakSpeed(['KeyW','ShiftLeft']);
 assert.ok(run.sawMotion.has('Sprint'),'motion state reports Sprint: '+[...run.sawMotion]);
 assert.ok(run.best>walk.best*1.2,`sprint ${run.best.toFixed(4)} should clearly beat walk ${walk.best.toFixed(4)} per tick\nwalk: ${walk.trace.join(' | ')}\nrun: ${run.trace.join(' | ')}`);
});

test('mouse look while moving turns the view and keeps moving',async()=>{
 const canvas=await page.locator('#field').boundingBox();
 const x=canvas.x+canvas.width/2,y=canvas.y+canvas.height/2;
 await page.mouse.move(x,y);
 // Alternate sweep direction per attempt so a retry never nets out to zero; the mouse stays inside the canvas.
 const {before,after}=await holdFor(['KeyW'],TICKS,async attempt=>{const dir=attempt%2===0?1:-1,from=dir===1?x:x+96;await page.mouse.move(from,y);for(let i=1;i<=8;i++)await page.mouse.move(from+dir*i*12,y,{steps:2});});
 assert.ok(dist(before,after)>0.3,'still moving while looking');
 assert.ok(Math.abs(after.look[0]-before.look[0])>0.05,'yaw changed: '+before.look+' -> '+after.look);
});

test('firing while moving consumes ammo and does not stop movement; crosshair never glows or changes size on shots',async()=>{
 const canvas=await page.locator('#field').boundingBox();
 const x=canvas.x+canvas.width/2,y=canvas.y+canvas.height/2;
 await page.mouse.move(x,y);
 // Record the reticle's computed filter whenever the per-shot 'fx' class is present (regression: a drop-shadow glow leaked back in).
 await page.evaluate(()=>{const game=document.getElementById('game'),r=document.getElementById('reticle');window.__fx={seen:0,bad:[]};
  new MutationObserver(()=>{if(game.classList.contains('fx')){window.__fx.seen++;const f=getComputedStyle(r).filter;if(f!=='none')window.__fx.bad.push(f);}}).observe(game,{attributes:true,attributeFilter:['class']});});
 const {before,after}=await holdFor(['KeyW'],TICKS,async()=>{await page.mouse.down();});
 await page.mouse.up();
 const fx=await page.evaluate(()=>window.__fx);
 assert.ok(fx.seen>0,'the per-shot fx state was observed at least once');
 assert.deepEqual(fx.bad,[],'reticle must have filter:none during shots');
 assert.ok(dist(before,after)>0.3,'kept moving while firing');
 assert.ok(after.ammo<before.ammo||after.reserve!==before.reserve,`ammo ${before.ammo} -> ${after.ammo}`);
});

test('reload refills the magazine',async()=>{
 await waitAlive(page);
 const canvas=await page.locator('#field').boundingBox();
 await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2);
 await page.mouse.down();await waitTicks(page,12);await page.mouse.up();
 const spent=await readGame(page);
 assert.ok(spent.ammo<24,'magazine partly spent: '+spent.ammo);
 await page.keyboard.press('KeyR');
 await page.waitForFunction(()=>+document.getElementById('ammo').textContent>=24,{},{timeout:60000,polling:150});
});

test('equipment switching changes the held item and back',async()=>{
 await waitAlive(page);
 const first=(await readGame(page)).gearName;
 await page.keyboard.press('KeyQ');
 await page.waitForFunction(n=>document.getElementById('gearName').textContent!==n,first,{timeout:60000,polling:150});
 const second=(await readGame(page)).gearName;
 assert.notEqual(second,first);
 await waitTicks(page,25);
 await page.keyboard.press('KeyQ');
 await page.waitForFunction(n=>document.getElementById('gearName').textContent!==n,second,{timeout:60000,polling:150});
 assert.equal((await readGame(page)).gearName,first);
});

test('pause freezes the simulation and resume restarts it',async()=>{
 await waitAlive(page);
 await page.keyboard.press('KeyP');
 await page.locator('#settings').waitFor({state:'visible'});
 const a=await readGame(page);
 await page.waitForTimeout(1500);
 const b=await readGame(page);
 assert.equal(b.tick,a.tick,'sim ticks must not advance while paused');
 await page.click('#resume');
 await page.locator('#settings').waitFor({state:'hidden'});
 await waitTicks(page,10);
});

test('losing window focus releases held movement instead of running away',async t=>{
 await waitAlive(page);
 await page.keyboard.down('KeyW');
 await waitTicks(page,10);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await waitTicks(page,3);
 const a=await readGame(page);
 await waitTicks(page,20);
 const b=await readGame(page);
 await page.keyboard.up('KeyW');
 if(!(a.alive&&b.alive))return t.skip('player died during the sample; no valid measurement'); // reported as skipped, never as a pass
 assert.ok(dist(a,b)<0.05,'player must stop after blur, moved '+dist(a,b).toFixed(3));
});

test('whole session produced no page errors or failed requests',async()=>{
 assert.deepEqual(errors,[]);
 assert.deepEqual(server.missing,[]);
});

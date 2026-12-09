// Crosshair settings in a real browser: live preview, persistence, HUD parity, animated spread.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {startServer,launch,openPage,startMatch,readGame,waitTicks,waitAlive} from './harness.mjs';

let server,browser,ctx,page,errors;
const CENTER=56; // CROSSHAIR_VIEW/2 in src/phase05/crosshair.ts
before(async()=>{server=await startServer();browser=await launch();({context:ctx,page,errors}=await openPage(browser,server.origin+'/play.html'));});
after(async()=>{await ctx?.close();await browser?.close();await server?.close();});

const part=(svg,id)=>page.evaluate(([s,i])=>{const e=document.querySelector(`${s} [data-part="${i}"]`);return e?{x:+e.getAttribute('x'),y:+e.getAttribute('y'),w:+e.getAttribute('width'),h:+e.getAttribute('height'),fill:e.getAttribute('fill'),hidden:e.getAttribute('display')==='none'}:null;},[svg,id]);
const openSettings=async()=>{await page.click('#menuSettings');await page.locator('#settings').waitFor({state:'visible'});};
const set=(id,v)=>page.locator('#'+id).fill(String(v));

test('preview is drawn from the default style, centered, with outline and dot',async()=>{
 await openSettings();
 const up=await part('#reticlePreview','i0'),down=await part('#reticlePreview','i1'),dot=await part('#reticlePreview','dotInk'),out=await part('#reticlePreview','o0');
 assert.equal(up.x+up.w/2,CENTER);assert.equal(CENTER-(up.y+up.h),down.y-CENTER,'symmetric');
 assert.equal(dot.x+dot.w/2,CENTER);assert.ok(out&&!out.hidden,'outline drawn');assert.notEqual(out.fill,up.fill,'outline contrasts with ink');
});

test('changing gap, length, thickness, color, outline and dot updates the preview live',async()=>{
 await set('xhGap',12);await set('xhLength',14);await set('xhThickness',4);
 await page.locator('#reticleColor').fill('#00ff88');
 await page.locator('#xhOutline').uncheck();await page.locator('#markerDot').uncheck();
 const up=await part('#reticlePreview','i0');
 assert.equal(CENTER-(up.y+up.h),12,'gap');assert.equal(up.h,14,'length');assert.equal(up.w,4,'thickness');assert.equal(up.fill,'#00ff88');
 assert.ok((await part('#reticlePreview','o0')).hidden,'outline hidden');
 assert.ok((await part('#reticlePreview','dotInk')).hidden,'dot hidden');
});

test('settings survive a reload',async()=>{
 await set('xhGap',10);await page.selectOption('#xhMode','animated');await page.locator('#xhOutline').check();
 await page.reload();await page.locator('#menuSettings').waitFor();await openSettings();
 assert.equal(await page.inputValue('#xhGap'),'10');assert.equal(await page.inputValue('#xhLength'),'14');
 assert.equal(await page.inputValue('#xhMode'),'animated');assert.equal(await page.inputValue('#reticleColor'),'#00ff88');
 assert.equal(await page.locator('#markerDot').isChecked(),false);assert.equal(await page.locator('#xhOutline').isChecked(),true);
 const up=await part('#reticlePreview','i0');assert.equal(CENTER-(up.y+up.h),10);
});

test('HUD crosshair matches the saved style during a match and is centered',async()=>{
 await page.click('#resume');
 await startMatch(page,{map:'metro',mode:'ffa',bots:1,difficulty:'easy'});
 await waitAlive(page);
 const up=await part('#reticle','i0');
 assert.ok(CENTER-(up.y+up.h)<=10+12,'gap within base..max spread');assert.equal(up.fill,'#00ff88');
 const box=await page.locator('#reticle').boundingBox(),canvas=await page.locator('#field').boundingBox();
 assert.ok(Math.abs(box.x+box.width/2-(canvas.x+canvas.width/2))<=1.5);assert.ok(Math.abs(box.y+box.height/2-(canvas.y+canvas.height/2))<=1.5);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.getElementById('reticle')).pointerEvents),'none','must not intercept input');
});

test('animated mode spreads while sprinting and settles back when still',async()=>{
 assert.equal(await page.locator('#reduced').isChecked(),false,'precondition: reduced motion off');
 const gapOf=async()=>{const u=await part('#reticle','i0');return CENTER-(u.y+u.h);};
 await waitAlive(page);await waitTicks(page,30);
 const idle=await gapOf();
 await page.keyboard.down('KeyW');await page.keyboard.down('ShiftLeft');
 let moving=idle;try{for(let i=0;i<8;i++){await waitTicks(page,10);moving=Math.max(moving,await gapOf());}}finally{await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyW');}
 assert.ok(moving>idle+1,`gap should widen while sprinting: idle ${idle} moving ${moving}`);
 await waitTicks(page,60);
 assert.ok(await gapOf()<moving-0.5,'gap settles back after stopping');
});

test('reset restores the default crosshair',async()=>{
 await page.keyboard.press('KeyP');await page.locator('#settings').waitFor({state:'visible'});
 await page.click('#xhReset');
 assert.equal(await page.inputValue('#xhGap'),'5');assert.equal(await page.inputValue('#xhMode'),'static');
 const up=await part('#reticlePreview','i0');assert.equal(up.fill,'#f5ffaa');
});

test('no page errors during crosshair work',()=>{assert.deepEqual(errors,[]);});

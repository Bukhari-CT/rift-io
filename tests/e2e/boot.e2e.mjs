import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {startServer,launch,openPage,DIST} from './harness.mjs';

let server,browser;
before(async()=>{server=await startServer();browser=await launch();});
after(async()=>{await browser?.close();await server?.close();});

test('main menu boots over http with no console errors, failed requests or boot-guard banner',async()=>{
 const {context,page,errors}=await openPage(browser,server.origin+'/play.html');
 try{
  await page.locator('#deploy').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.documentElement.dataset.riftBooted==='1',{},{timeout:20000});
  assert.equal(await page.locator('[role=alert]').count(),0,'boot guard banner must not appear on a healthy start');
  assert.deepEqual(errors,[]);
  assert.deepEqual(server.missing,[],'no missing files');
 }finally{await context.close();}
});

test('opening play.html from file:// shows an explanatory message instead of a dead menu',async()=>{
 const {context,page}=await openPage(browser,pathToFileURL(resolve(DIST,'play.html')).href);
 try{
  const banner=page.locator('[role=alert]');
  await banner.waitFor({state:'visible',timeout:10000});
  const text=await banner.innerText();
  assert.match(text,/file:\/\//);
  assert.match(text,/play-offline\.py/);
 }finally{await context.close();}
});

test('a game script that fails to load is reported, not silent',{timeout:40000},async()=>{
 const context=await browser.newContext({viewport:{width:640,height:360}});
 await context.route(/\/assets\/play-[^/]+\.js$/,r=>r.abort());
 const page=await context.newPage();
 try{
  await page.goto(server.origin+'/play.html');
  const banner=page.locator('[role=alert]');
  await banner.waitFor({state:'visible',timeout:25000});
  assert.match(await banner.innerText(),/failed to start/i);
 }finally{await context.close();}
});

// The legacy asset-review lab is no longer in the game package; it must still work from `vite build --mode full`.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {startServer,launch} from './harness.mjs';

const root=resolve(import.meta.dirname,'../..');
let out,server,browser;
before(async()=>{
 out=mkdtempSync(join(tmpdir(),'rift-lab-'));
 execFileSync('npx',['vite','build','--mode','full','--outDir',out,'--emptyOutDir'],{cwd:root,stdio:'pipe'});
 server=await startServer(out);browser=await launch();
});
after(async()=>{await browser?.close();await server?.close();if(out)rmSync(out,{recursive:true,force:true});});

test('game-only build ships no lab assets or lab page',async()=>{
 const dist=resolve(root,'dist');
 assert.ok(existsSync(join(dist,'play.html')),'run "npm run build" first');
 assert.ok(!existsSync(join(dist,'lab')),'dist/lab must not exist');
 assert.ok(!existsSync(join(dist,'index.html')),'dist/index.html (lab) must not exist');
});

test('full build lab page boots, loads its models and has no errors',async()=>{
 const ctx=await browser.newContext({viewport:{width:900,height:600}});
 const page=await ctx.newPage();const errors=[],ok=new Set();
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
 page.on('response',r=>{const p=new URL(r.url()).pathname;if(r.status()>=400)errors.push('http '+r.status()+' '+p);else ok.add(p);});
 try{
  await page.goto(server.origin+'/index.html');
  await page.waitForFunction(()=>document.documentElement.dataset.riftBooted==='1',{},{timeout:30000});
  await page.waitForFunction(()=>true);
  await page.waitForTimeout(6000); // let the default RECON model and inventory finish loading
  assert.deepEqual(errors,[]);
  assert.ok(ok.has('/lab/asset-inventory.json'),'lab inventory loaded');
  assert.ok([...ok].some(p=>p.startsWith('/lab/models/')&&p.endsWith('.glb')),'a lab model GLB loaded: '+[...ok].filter(p=>p.endsWith('.glb')).join(','));
 }finally{await ctx.close();}
});

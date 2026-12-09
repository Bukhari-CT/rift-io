import assert from 'node:assert/strict';import {test} from 'node:test';import fs from 'node:fs';
const dir=new URL('../../public/lab/models/',import.meta.url);
function model(name){let r=fs.readFileSync(new URL(name,dir));assert.equal(r.toString('ascii',0,4),'glTF');assert.equal(r.readUInt32LE(4),2);assert.equal(r.readUInt32LE(8),r.length);return JSON.parse(r.toString('utf8',20,20+r.readUInt32LE(12)));}
test('RECON is modular and carries a single bounded humanoid skin plus 19 named animated takes',()=>{
 const m=model('recon.glb');assert.equal(m.skins.length,1);assert.equal(m.skins[0].joints.length,20);assert.equal(m.animations.length,19);
 for(const key of ['recon_body','recon_goggles','recon_pack','recon_util']) assert(m.nodes.some(n=>n.name.startsWith(key)&&n.skin===0),key);
 assert(m.materials.some(x=>x.name==='recon_team_accent'));
 for(const a of m.animations)assert(a.channels.length>0&&a.samplers.length>0,a.name);
 for(const p of m.meshes.flatMap(x=>x.primitives))assert(p.attributes.POSITION!==undefined);
});
test('first-person rig is separate, skinned, and has seven authored takes',()=>{
 const m=model('viewmodel-rift.glb');assert.equal(m.skins.length,1);assert.equal(m.animations.length,7);
 for(const k of ['Idle','Walk','Sprint','Swap','Inspect','Charge','Aim'])assert(m.animations.some(a=>a.name===k),k);
 assert(model('viewmodel-pulse.glb').meshes.length);
});
test('station is self-contained, with four independently importable modules',()=>{
 for(const k of ['sector','reactor','gantry','lab','bulkhead']){
  const m=model('rift-station-'+k+'.glb');
  assert(m.meshes.length>0);
  for(const a of m.images??[])assert(a.bufferView!==undefined||a.uri?.startsWith('data:'));
  for(const b of m.buffers??[])assert(b.uri===undefined||b.uri.startsWith('data:'));
 }
});
test('inventory and actual production files agree on bytes and clip counts',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('../../public/lab/asset-inventory.json',import.meta.url)));
 for(const x of Object.values(m.models)){
   assert.equal(x.bytes,fs.statSync(new URL(x.file,dir)).size);assert.equal(x.animations.length,model(x.file).animations?.length??0);
 }
 for(const pics of Object.values(m.references))for(const p of pics)assert(fs.statSync(new URL('../../public/'+p.file,import.meta.url)).size>0);
});

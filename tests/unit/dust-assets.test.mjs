import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const path=f=>new URL('../../public/'+f,import.meta.url);
const glb=(f)=>{
 const buf=readFileSync(path(f));assert.equal(buf.toString('utf8',0,4),'glTF');
 assert.equal(buf.readUInt32LE(8),buf.length);return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
};
test('Dust Sector contains licensed-material geometry and matching playable scale',()=>{
 const a=glb('maps/dust/arena.glb');assert.equal(a.meshes.length,85);
 assert.equal(a.materials.length,16);
 assert(a.materials.filter(m=>m.normalTexture).length>=3);
 const s=JSON.parse(readFileSync(path('maps/dust/arena.json'),'utf8'));
 assert.deepEqual(s.spawn,[0,0,-14,0]);assert.equal(s.solid.length,62);
 for(const b of s.solid){assert.equal(b.length,6);assert(b.every(Number.isFinite));assert(b.slice(0,3).every((v,i)=>v<b.slice(3)[i]));}
 assert.deepEqual(s.survey.map(x=>x.label),['Archive recorder','Yard relay','Upper gantry']);
 assert.deepEqual([...new Set(s.sample.map(x=>x.range))],[5,10,20,30]);
 assert(s.stair_riser_max_m<=.19&&s.deck_elevation_m===1.62);
});
test('Phase 0.4 first-person GLB has a single deforming rig and ten real states',()=>{
 const a=glb('lab/phase04/viewmodel.glb');assert.equal(a.skins.length,1);
 assert.equal(a.skins[0].joints.length,50);
 assert.deepEqual(a.animations.map(x=>x.name).sort(),['Idle','Walk','Sprint','Aim','Reload','Switch','Inspect','Jump','Land','Slide'].sort());
 for(const t of a.animations)assert(t.channels.length>=50);
 assert(a.materials.some(m=>m.normalTexture));
});
test('Phase 0.3 published full quality model is unmodified',()=>{
 const sha=createHash('sha256').update(readFileSync(path('characters/recon.glb'))).digest('hex');
 assert.equal(sha,'da2e39534c75e85b8cb2c50f1651a5bf853cdd123a4b5bd4db9f7bc7993b2c6b');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const unpack=file=>{
 const raw=readFileSync(new URL('../../'+file,import.meta.url)), size=raw.readUInt32LE(12);
 assert.equal(raw.toString('utf8',0,4),'glTF');assert.equal(raw.readUInt32LE(8),raw.length);
 const data=JSON.parse(raw.subarray(20,20+size));return {data,bin:raw.subarray(28+size)};
};
const old=unpack('public/lab/phase02/recon.glb'),next=unpack('public/characters/recon.glb');
const take=(pack,access)=>{
 const a=pack.data.accessors[access],v=pack.data.bufferViews[a.bufferView],o=(v.byteOffset||0)+(a.byteOffset||0);
 return pack.bin.subarray(o,o+v.byteLength-(a.byteOffset||0));
};
test('v0.3 preserves 87-joint bind pose and 12 named motion takes',()=>{
 const sa=old.data.skins[0],sb=next.data.skins[0];
 assert.equal(next.data.skins.length,1);assert.equal(sb.joints.length,87);
 assert.deepEqual(take(old,sa.inverseBindMatrices),take(next,sb.inverseBindMatrices));
 const get=(pack,skin)=>skin.joints.map(i=>{const n=pack.data.nodes[i];return [n.name,n.rotation,n.translation,n.scale];});
 assert.deepEqual(get(old,sa),get(next,sb));
 assert.equal(next.data.animations.length,12);
 for(const [i,oa] of old.data.animations.entries()){
  const na=next.data.animations[i];assert.equal(na.name,oa.name);assert.equal(na.channels.length,53);
  for(const [k,ch] of oa.channels.entries()){
   const nc=na.channels[k],os=oa.samplers[ch.sampler],ns=na.samplers[nc.sampler];
   assert.equal(old.data.nodes[ch.target.node].name,next.data.nodes[nc.target.node].name);
   assert.equal(ch.target.path,nc.target.path);
   assert.deepEqual(take(old,os.input),take(next,ns.input));
   const before=take(old,os.output),after=take(next,ns.output);
   if(oa.name.endsWith('_Sprint')&&ch.target.path==='translation'){
    assert.notDeepEqual(after,before);assert.equal(after.length,before.length);
    for(let j=0;j<before.length;j+=12){
     assert.equal(after.readFloatLE(j),before.readFloatLE(j));
     assert.equal(after.readFloatLE(j+8),before.readFloatLE(j+8));
     assert(after.readFloatLE(j+4)-before.readFloatLE(j+4)>=0);
     assert(after.readFloatLE(j+4)-before.readFloatLE(j+4)<=.045);
    }
   }else assert.deepEqual(after,before);
  }
 }
});
test('one shared skin with two independent, neutral-hidden symbols and opaque head cover',()=>{
 const m=next.data.materials, n=next.data.nodes;
 assert.equal(m.find(x=>x.name==='rift_iff_porcelain').pbrMetallicRoughness.baseColorFactor[3],0);
 assert.equal(m.find(x=>x.name==='RECON_Surface_Balaclava').alphaMode??'OPAQUE','OPAQUE');
 assert(n.some(x=>x.name.startsWith('IFF_Symbol_Blue_')));assert(n.some(x=>x.name.startsWith('IFF_Symbol_Red_')));
 assert(m.some(x=>x.name==='rift_team_armor'));assert(m.some(x=>x.name==='rift_team_visor_rail'));
 assert(m.some(x=>x.name==='RECON_Surface_Softshell' && x.normalTexture));
});

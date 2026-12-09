import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const hooks=registerHooks({
 resolve(specifier,context,next){
  if(specifier==='../phase04/movement'&&context.parentURL?.includes('/phase05/sim.ts'))return next(specifier+'.ts',context);
  return next(specifier,context);
 },
 load(url,context,next){
  if(url.includes('/phase05/sim.ts')||url.includes('/phase04/movement.ts'))
   return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'})};
  return next(url,context);
 }
});
const {MatchSimulation,FIXED_STEP}=await import('../src/phase05/sim.ts');
hooks.deregister();
const map=JSON.parse(readFileSync(new URL('../public/phase053/metro/arena.json',import.meta.url),'utf8'));
test('Metro places legal spawns, has surface coverage and navigation on each side of the street',()=>{
 assert.equal(map.schema,'rift-metro/street-slice-v1');
 assert.equal(map.solid[0][4],0);
 for(const p of Object.values(map.spawns).flat()){
  assert(p[0]>map.bounds[0]&&p[0]<map.bounds[1]&&p[2]>map.bounds[2]&&p[2]<map.bounds[3]);
  assert(!map.solid.slice(1).some(b=>p[0]>b[0]-.23&&p[0]<b[3]+.23&&p[2]>b[2]-.23&&p[2]<b[5]+.23));
 }
 for(const sign of [-1,1])assert(map.nodes.filter(p=>sign*p[0]>6).length>20);
});
for(const mode of ['ffa','tdm'])for(const difficulty of ['easy','intermediate','hard']){
 test('Metro '+mode+' '+difficulty+' advances AI and reaches match results',()=>{
  const m=new MatchSimulation(map,{mode,difficulty,duration:60,scoreLimit:25,botCount:4,blueBots:2,redBots:3},567113);
  const bots=m.view().actors.filter(a=>a.bot);
  assert(bots.length>=4);
  const start=new Map(bots.map(a=>[a.id,a.position]));
  const changed=new Set();
  for(let step=0;step<65/FIXED_STEP&&!m.view().reason;step++){
   m.step(FIXED_STEP,{});
   if(step%30===0)for(const a of m.view().actors.filter(a=>a.bot)){
    const b=start.get(a.id);if(b&&Math.hypot(a.position[0]-b[0],a.position[2]-b[2])>1.5)changed.add(a.id);
   }
  }
  assert(changed.size>=bots.length-1);
  assert(m.view().reason,'Match did not reach a result');
  assert(m.view().actors.every(a=>a.position.every(Number.isFinite)));
 });
}

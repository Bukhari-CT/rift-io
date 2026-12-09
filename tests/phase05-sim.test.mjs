import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {registerHooks,stripTypeScriptTypes} from 'node:module';

const hooks=registerHooks({
 resolve(specifier,context,next){
  if(specifier==='../phase04/movement'&&context.parentURL?.includes('/phase05/sim.ts'))return next(specifier+'.ts',context);
  return next(specifier,context);
 },
 load(url,context,next){
  if(url.includes('/phase05/sim.ts')||url.includes('/phase04/movement.ts')){
   return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'})};
  }
  return next(url,context);
 }
});
const {MatchSimulation,EQUIPMENT,PLAYER_ID,BOT_PROFILES,normalizeMatchConfig}=await import('../src/phase05/sim.ts');
hooks.deregister();
const T=1/60;
const open=(solid=[])=>({
 spawn:[0,0,-4,0],bounds:[-8,8,-10,10],solid,
 spawns:{blue:[[0,0,-4]],red:[[0,0,4]]},
});
const config={mode:'ffa',botCount:1,duration:35,difficulty:'easy',scoreLimit:20};
const wall=[-8,0,-.25,8,3,.25];
function forTime(m,secs,action=()=>({}),inspect=()=>{}){
 for(let i=0;i<Math.round(secs*60);i++){m.step(T,action(m.view()));inspect(m.view());}
}
function tracks(v){
 const target=v.actors.find(x=>x.bot&&x.alive);
 if(!target)return {};
 const a=v.player,b=target.position;
 const x=b[0]-a.position[0],z=b[2]-a.position[2],ey=a.position[1]+a.height-.065,
   y=b[1]+target.height*.82-ey;
 return {aim:true,fire:true,yaw:Math.atan2(x,z),pitch:-Math.atan2(y,Math.hypot(x,z))};
}
test('fixed authority validates control, roster caps, and short tap latching',()=>{
 const c=normalizeMatchConfig({mode:'tdm',difficulty:'hard',blueBots:99,redBots:999,duration:2,scoreLimit:0,botCount:999});
 assert.deepEqual([c.blueBots,c.redBots,c.botCount,c.duration,c.scoreLimit],[7,1,8,10,1]);
 const m=new MatchSimulation(open(),config,5);
 assert.equal(m.submitInput('bot-1',{fire:true}),false);assert.equal(m.submitInput('bogus',{moveZ:4}),false);
 m.step(.004,{jump:true,yaw:NaN,moveX:Infinity});
 m.step(.013,{jump:false});
 const v=m.view();
 assert.equal(v.player.position[0],0);assert(v.player.position[1]>0);assert(v.events.some(x=>x.type==='jump'));
 assert.equal(v.player.id,PLAYER_ID);assert(v.actors[1].name.includes('[AI]'));
});
test('fictional fire cannot go through cover; reload consumes finite reserve and equipment swap is discrete',()=>{
 const m=new MatchSimulation(open([wall]),config,17);
 m.step(T,{aim:true,yaw:0,pitch:0});
 assert.equal(m.tracePlayer()?.targetId,undefined);assert(Math.abs(m.tracePlayer().position[2]+.25)<.001);
 forTime(m,1.4,()=>({aim:true,fire:true,yaw:0,pitch:0}));
 const shot=m.view();assert(shot.player.ammo<EQUIPMENT.primary.magazine);assert(shot.events.some(x=>x.type==='fire'));
 assert(!shot.events.some(x=>x.type==='hit'));assert.equal(shot.player.health,100);
 m.step(T,{reload:true});
 assert(m.view().player.reloadIn>1.0);
 forTime(m,1.5);
 const v=m.view();assert.equal(v.player.ammo,EQUIPMENT.primary.magazine);
 assert.equal(v.player.reserve,EQUIPMENT.primary.reserve-(EQUIPMENT.primary.magazine-shot.player.ammo));
 forTime(m,.36,()=>({switchEquipment:true}));
 assert.equal(m.view().player.equipment,'secondary');assert.equal(m.view().player.ammo,EQUIPMENT.secondary.magazine);
 assert.equal(m.view().events.filter(x=>x.type==='switch'&&x.actorId===PLAYER_ID).length,1);
});
test('player damage, bot elimination/respawn, score result, and rematch work in one scripted real match',()=>{
 const m=new MatchSimulation(open(),{...config,scoreLimit:2},9);
 let death=false,return_=false,prior=0;
 forTime(m,25,tracks,v=>{
  const b=v.actors.find(x=>x.bot);
  if(!b.alive){death=true;assert(b.respawnIn>0);}
  if(b.alive&&prior>0)return_=true;
  prior=b.respawnIn;
 });
 const end=m.view();
 assert(death);assert(return_);assert.equal(end.phase,'complete');
 assert.equal(end.winner,PLAYER_ID);assert.equal(end.reason,'score');assert.equal(end.player.kills,2);
 let cursor=-1;for(const e of end.events){assert(e.seq>cursor);cursor=e.seq;}
 const first=m.view().seed;
 m.reset();
 const next=m.view();assert.equal(next.seed,first+1);assert.equal(next.phase,'playing');
 assert.equal(next.player.kills,0);assert.equal(next.player.deaths,0);assert.equal(next.player.health,100);assert.equal(next.events.length,0);
});
test('arena scenarios resolve through live AI for all three profiles and do not score friendly hits',()=>{
 const a=JSON.parse(readFileSync(new URL('../public/maps/dust/arena.json',import.meta.url),'utf8'));
 let lastDamage=0;
 for(const difficulty of ['easy','intermediate','hard']){
  const m=new MatchSimulation(a,{mode:'tdm',difficulty,blueBots:2,redBots:3,duration:37,scoreLimit:100},22);
  const starts=m.view().actors.map(k=>k.position);
  const hitEvents=new Map();
  forTime(m,37,()=>({}),v=>{
   for(const e of v.events)if(e.type==='hit')hitEvents.set(e.seq,e);
  });
  const v=m.view();assert.equal(v.phase,'complete');assert.equal(v.reason,'time');assert.equal(v.timeLeft,0);
  const totalScore=v.scores.blue+v.scores.red;
  assert(totalScore>=6,difficulty+' failed to generate competition');
  assert(v.actors.some((x,i)=>x.bot&&Math.hypot(...x.position.map((n,k)=>n-starts[i][k]))>4));
  assert(hitEvents.size>lastDamage);lastDamage=hitEvents.size;
  const teams=new Map(v.actors.map(x=>[x.id,x.team]));
  for(const e of hitEvents.values())assert.notEqual(teams.get(e.actorId),teams.get(e.targetId));
 }
 assert(BOT_PROFILES.easy.reaction>BOT_PROFILES.hard.reaction);
});
test('identical input stream plus seed produces identical authoritative match frames and time draw',()=>{
 const a=new MatchSimulation(open([wall]),{...config,duration:10},625);
 const b=new MatchSimulation(open([wall]),{...config,duration:10},625);
 const prep=v=>({ ...tracks(v),sprint:v.tick<25,moveZ:v.tick<80?.7:0 });
 forTime(a,10,prep);forTime(b,10,prep);
 assert.deepEqual(a.view(),b.view());
 assert.equal(a.view().winner,'draw');assert.equal(a.view().reason,'time');
});

test('player can sprint, slide without crossing arena cover, and land',()=>{
 const m=new MatchSimulation(open([wall]),config,23);
 forTime(m,.41,()=>({yaw:0,moveZ:1,sprint:true}));
 assert.equal(m.view().player.motion,'Sprint');
 forTime(m,.40,()=>({yaw:0,moveZ:1,sprint:true,slide:true}));
 assert(m.view().events.some(x=>x.type==='slide'&&x.actorId===PLAYER_ID));
 forTime(m,.68,()=>({yaw:0}));
 assert(m.view().player.position[2]<-.45);
 forTime(m,.24,()=>({yaw:0,jump:true}));
 assert(m.view().player.position[1]>.2);
 forTime(m,1.1,()=>({yaw:0}));
 assert(m.view().player.grounded);assert(m.view().events.some(x=>x.type==='land'&&x.actorId===PLAYER_ID));
});

test('a player eliminated by a bot comes back with restored health and finite spawn protection',()=>{
 const m=new MatchSimulation(open(),{...config,difficulty:'hard'},81);
 let dead=false,respawn=false;
 forTime(m,21,()=>({}),v=>{
  if(!v.player.alive){dead=true;assert.equal(v.player.health,0);assert(v.player.respawnIn>0);}
  if(dead&&v.player.alive&&v.player.protected){assert.equal(v.player.health,100);respawn=true;}
 });
 assert(dead);assert(respawn);
 assert(m.view().player.deaths>=1);
});

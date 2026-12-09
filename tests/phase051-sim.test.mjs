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

const liveConfig={mode:'ffa',botCount:1,duration:50,difficulty:'easy',scoreLimit:100};
const wideWall=[-60,0,5,60,3,5.4];
const firingRange={spawn:[0,0,-4,0],bounds:[-60,60,-30,30],solid:[wideWall],
  spawns:{blue:[[0,0,-4]],red:[[0,0,22]]}};
const advance=(m,seconds,input={})=>{for(let frame=0;frame<Math.round(seconds/T);frame++)m.step(T,input);};
const playerEvents=(m,type)=>m.view().events.filter(e=>e.type===type&&e.actorId===PLAYER_ID);
const horizontal=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);

test('holding sprint, strafe, fire and varying camera input preserves movement and continuous automatic fire',()=>{
 const m=new MatchSimulation(firingRange,liveConfig,12);
 advance(m,.6,{moveZ:1,sprint:true});assert.equal(m.view().player.motion,'Sprint');
 const from=m.view().player.position;
 for(let i=0;i<50;i++)m.step(T,{moveZ:.7,moveX:.6,sprint:true,fire:true,yaw:i*.008,pitch:.11});
 assert(horizontal(from,m.view().player.position)>2.5);
 assert(m.view().player.yaw>.38);
 assert(playerEvents(m,'fire').length>=5);
 assert.equal(m.view().player.motion,'Walk');
 const prior=m.view().player.position;
 advance(m,.4,{moveX:1,sprint:true,fire:true,aim:true,yaw:.6});
 assert.equal(m.view().player.aiming,true);
 assert(horizontal(prior,m.view().player.position)>1.25);
 assert(playerEvents(m,'fire').length>=8);
 advance(m,.4,{moveZ:.9,sprint:true});
 assert.equal(m.view().player.motion,'Sprint');
});

test('secondary press tapped during switch recovery is buffered once, holding never repeats',()=>{
 const m=new MatchSimulation(firingRange,liveConfig,25);
 m.step(T,{switchEquipment:true,fire:true});
 advance(m,2,{fire:true,moveX:1});
 assert.equal(m.view().player.equipment,'secondary');
 assert.equal(playerEvents(m,'fire').length,1);
 assert.equal(m.view().player.ammo,EQUIPMENT.secondary.magazine-1);
 m.step(T,{fire:false});
 m.step(T,{fire:true});
 advance(m,.45,{fire:true});
 assert.equal(playerEvents(m,'fire').length,2);
});

test('dead actions do not teleport, fire, jump or swap on spawn and held edges must be released',()=>{
 const m=new MatchSimulation(open(),{...liveConfig,difficulty:'hard'},22);
 const deadControls={moveX:1,moveZ:1,yaw:2,pitch:.85,jump:true,switchEquipment:true,fire:true,inspect:true,reload:true};
 while(m.view().player.alive&&m.view().elapsed<20)m.step(T,{});
 const dead=m.view();
 assert.equal(dead.player.alive,false);
 const before=dead.events.at(-1).seq;
 while(!m.view().player.alive&&m.view().elapsed<25)m.step(T,deadControls);
 const spawn=m.view(),events=spawn.events.filter(e=>e.seq>before&&e.actorId===PLAYER_ID);
 assert.deepEqual(events.map(e=>e.type),['respawn']);
 assert.equal(spawn.player.health,100);
 assert.equal(spawn.player.protected,true);
 assert.equal(spawn.player.yaw,0);
 assert.equal(spawn.player.equipment,'primary');
 assert.deepEqual(spawn.player.position,events[0].position);
 advance(m,.32,deadControls);
 assert.equal(m.view().player.equipment,'primary');
 assert.equal(playerEvents(m,'jump').length,0);
 assert(playerEvents(m,'fire').some(e=>e.at>=events[0].at+.17));
 assert.equal(m.view().player.protected,false,'shooting forfeits remaining shield');
 m.step(T,{});
 m.step(T,{switchEquipment:true});
 assert.equal(m.view().player.equipment,'secondary');
});

test('interrupted input clears pending actions rather than replaying them on resume',()=>{
 const m=new MatchSimulation(firingRange,liveConfig,15);
 m.step(T/3,{fire:true,jump:true,switchEquipment:true});
 m.clearPlayerInput();
 m.step(T);
 const resumed=m.view();
 assert.equal(resumed.player.grounded,true);
 assert.equal(resumed.player.equipment,'primary');
 assert.equal(resumed.player.ammo,EQUIPMENT.primary.magazine);
 advance(m,.38,{});
 assert.equal(playerEvents(m,'fire').length,0);
 m.step(T,{fire:true});
 assert.equal(playerEvents(m,'fire').length,1);
});

test('Hard bots do not acquire or fire at a player fully obscured by solid geometry',()=>{
 const m=new MatchSimulation(open([wall]),{...liveConfig,difficulty:'hard'},13);
 advance(m,10,{});
 assert.equal(m.view().player.health,100);
 assert.equal(m.view().events.filter(e=>e.type==='fire'&&e.actorId!==PLAYER_ID).length,0);
});

test('repeat full Dust Sector matches exercise Easy, Intermediate, Hard in both FFA and TDM',()=>{
 const arena=JSON.parse(readFileSync(new URL('../public/maps/dust/arena.json',import.meta.url),'utf8'));
 const summary=[];
 for(const mode of ['ffa','tdm'])for(const difficulty of ['easy','intermediate','hard']){
  const row={mode,difficulty,runs:0,elims:0,botShots:0,botHits:0,playerHits:0,playerDeaths:0,
    mobileBots:0,totalBots:0,maxContinuousStillSec:0};
  for(const seed of [8,14,22,37,45,58]){
   const m=new MatchSimulation(arena,{mode,difficulty,botCount:5,blueBots:2,redBots:3,duration:45,scoreLimit:100},seed);
   const init=m.view(), ids=new Map(init.actors.map(a=>[a.id,a]));
   const motion=new Map(init.actors.filter(p=>p.bot).map(a=>[a.id,{last:a.position,walked:0,still:0}]));
   const seen=new Set();row.runs++;
   for(let i=0;i<Math.round(45/T);i++){
    m.step(T,{});
    if(i%12!==0&&i!==Math.round(45/T)-1)continue;
    const current=m.view();
    for(const event of current.events){
     if(seen.has(event.seq))continue;seen.add(event.seq);
     if(event.type==='fire'&&event.actorId!==PLAYER_ID)row.botShots++;
     if(event.type==='hit'){
      row.botHits++;if(event.targetId===PLAYER_ID)row.playerHits++;
      if(mode==='tdm')assert.notEqual(ids.get(event.actorId).team,ids.get(event.targetId).team);
     }
    }
    for(const actor of current.actors)if(actor.bot){
     const state=motion.get(actor.id), change=horizontal(state.last,actor.position);
     if(actor.alive&&change<8)state.walked+=change;
     state.still=actor.alive&&change<.018?state.still+.2:0;
     row.maxContinuousStillSec=Math.max(row.maxContinuousStillSec,state.still);state.last=actor.position;
    }
   }
   const final=m.view();
   assert.equal(final.phase,'complete');assert.equal(final.reason,'time');assert.equal(final.timeLeft,0);
   row.elims+=final.scores.blue+final.scores.red;row.playerDeaths+=final.player.deaths;
   for(const state of motion.values()){row.totalBots++;if(state.walked>10)row.mobileBots++;}
  }
  assert(row.elims>=12);assert(row.mobileBots>=row.totalBots*.9);
  summary.push(row);
 }
 for(const mode of ['ffa','tdm']){
  const [easy,medium,hard]=summary.filter(x=>x.mode===mode);
  assert(hard.botHits/hard.botShots>easy.botHits/easy.botShots*1.25);
  assert(hard.elims>easy.elims*1.24);
  assert(hard.elims>=medium.elims*.85);
 }
 console.table(summary.map(r=>({...r,hitRatePct:+(100*r.botHits/r.botShots).toFixed(1),
    maxContinuousStillSec:+r.maxContinuousStillSec.toFixed(1)})));
});

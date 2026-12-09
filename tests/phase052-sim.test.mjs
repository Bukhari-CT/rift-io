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
const {MatchSimulation,EQUIPMENT,FIXED_STEP}=await import('../src/phase05/sim.ts');
hooks.deregister();
const {DEFAULT_PROFILE,PROFILE_STORAGE_KEY,OPERATOR_IDS,EQUIPMENT_CATALOG,normalizeProfile,validateUsername,loadProfile,saveProfile,equipmentOptions}=await import('../src/phase052/profile.ts');
const store=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
const arena={spawn:[0,0,-4,0],bounds:[-8,8,-10,10],solid:[],spawns:{blue:[[0,0,-4]],red:[[0,0,4]]}};
const config={mode:'ffa',botCount:1,difficulty:'hard',duration:35,scoreLimit:50};
const pilot={...DEFAULT_PROFILE,username:'Nova 42',operator:'ghostline'};
const power=(m,secs,input={})=>{for(let i=0;i<Math.round(secs/FIXED_STEP);i++)m.step(FIXED_STEP,input);};

test('safe names, refresh persistence, change and invalid writes are handled without unsafe HTML',()=>{
 const storage=store();
 assert.deepEqual(loadProfile(storage),DEFAULT_PROFILE);
 for(const name of ['', '  ', 'ab', '12345678901234567', '<img onerror>', 'a>b', '<svg>', '[AI] bot', 'x\u0000z','_hacker']){
  assert.equal(validateUsername(name).ok,false,JSON.stringify(name));
 }
 assert.deepEqual(validateUsername('  Nova 42  '),{ok:true,value:'Nova 42'});
 const saved=saveProfile({...pilot,username:'  Nova 42  '},storage);
 assert.equal(saved.ok,true);assert.deepEqual(saved.profile,pilot);
 assert.deepEqual(loadProfile(storage),pilot);assert.deepEqual(JSON.parse(storage.getItem(PROFILE_STORAGE_KEY)),pilot);
 assert.equal(saveProfile({...pilot,username:'<b>Invalid</b>'},storage).ok,false);
 assert.deepEqual(loadProfile(storage),pilot);
 const rename=saveProfile({...pilot,username:'North-16_1',operator:'titan'},storage);
 assert.equal(rename.ok,true);assert.deepEqual(loadProfile(storage),rename.profile);
});

test('corrupt, unsupported, cross-slot and disabled saves fall back; blocked storage remains usable this session',()=>{
 const storage=store();
 for(const corrupt of ['{oops', 'null','[]','42','{"version":9,"username":"Other"}'])
  {storage.setItem(PROFILE_STORAGE_KEY,corrupt);assert.deepEqual(loadProfile(storage),DEFAULT_PROFILE);}
 storage.setItem(PROFILE_STORAGE_KEY,JSON.stringify({version:1,username:'Valid1',operator:'__proto__',primary:'viper-x9',secondary:'rift-ar-01'}));
 assert.deepEqual(loadProfile(storage),{...DEFAULT_PROFILE,username:'Valid1'});
 const bad={...pilot,primary:'spectre-x'};
 assert.equal(normalizeProfile(bad).primary,DEFAULT_PROFILE.primary);
 assert.equal(saveProfile(bad,storage).ok,false);
 assert.deepEqual(equipmentOptions('primary'),['rift-ar-01']);
 assert.deepEqual(equipmentOptions('secondary'),['phantom-p9']);
 assert.equal(EQUIPMENT_CATALOG['viper-x9'].available,false);
 const blocked={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
 assert.deepEqual(loadProfile(blocked),DEFAULT_PROFILE);
 const retry=saveProfile(pilot,blocked);
 assert.equal(retry.ok,false);assert.deepEqual(retry.profile,pilot);assert.match(retry.error,/session/);
});

test('FFA individual standings and neutral IFF; TDM keeps operator and separate team identity across rematches',()=>{
 const m=new MatchSimulation(arena,{...config,botCount:5},22,pilot);
 const ffa=m.view();
 assert.equal(ffa.player.name,pilot.username);assert.equal(ffa.player.operator,'ghostline');
 assert.equal(ffa.teamScores,null);
 assert(ffa.standings.every(entry=>entry.teamIndicator===null));
 assert.equal(ffa.actors.filter(x=>x.bot).length,5);
 assert.equal(new Set(ffa.actors.map(x=>x.operator)).size,OPERATOR_IDS.length);
 assert(ffa.actors.slice(1).every(x=>x.name.endsWith('[AI]')&&x.teamIndicator===null));
 power(m,20);
 const standings=m.view().standings;
 assert(standings.every((a,i)=>i===0||standings[i-1].kills>=a.kills));
 assert.equal(standings.find(a=>a.id==='player').name,pilot.username);
 const tdm=m.reset({...config,mode:'tdm',blueBots:2,redBots:3});
 assert.deepEqual(tdm.profile,pilot);
 assert.deepEqual(tdm.teamScores,{blue:0,red:0});
 assert.equal(tdm.player.operator,pilot.operator);
 assert.equal(tdm.actors.filter(x=>x.bot&&x.teamIndicator==='blue').length,2);
 assert.equal(tdm.actors.filter(x=>x.bot&&x.teamIndicator==='red').length,3);
 assert(tdm.actors.every(a=>a.teamIndicator===a.team));
 assert.equal(new Set(tdm.actors.map(x=>x.operator)).size,6);
});

test('equipped visual IDs, player name and selected appearance survive equipment changes, death, respawn and rematch',()=>{
 const m=new MatchSimulation(arena,config,22,pilot);
 assert.equal(m.view().player.equipmentId,'rift-ar-01');
 m.step(FIXED_STEP,{switchEquipment:true});
 assert.equal(m.view().player.equipmentId,'phantom-p9');
 assert.equal(m.view().events.find(e=>e.type==='switch').equipmentId,'phantom-p9');
 assert.equal(m.view().player.ammo,EQUIPMENT.secondary.magazine);
 while(m.view().player.alive&&m.view().elapsed<20)m.step(FIXED_STEP,{});
 assert.equal(m.view().player.alive,false);
 while(!m.view().player.alive&&m.view().elapsed<27)m.step(FIXED_STEP,{});
 const spawned=m.view();
 assert.equal(spawned.player.health,100);
 assert.equal(spawned.player.name,pilot.username);
 assert.equal(spawned.player.operator,pilot.operator);
 assert.equal(spawned.player.equipmentId,pilot.primary);
 assert.equal(spawned.player.teamIndicator,null);
 assert.deepEqual(spawned.player.loadout,{primary:pilot.primary,secondary:pilot.secondary});
 const mr=m.reset();
 assert.deepEqual(mr.profile,pilot);
 assert.equal(mr.player.operator,pilot.operator);
 assert.deepEqual(mr.player.loadout,spawned.player.loadout);
});

test('cosmetic choice does not change authority geometry, movement, bot RNG or match events',()=>{
 const a=new MatchSimulation(arena,config,22,pilot);
 const b=new MatchSimulation(arena,config,22,{...pilot,operator:'sandstorm'});
 const input={aim:true,fire:true,moveX:.6,moveZ:.25,yaw:.25};
 power(a,12,input);power(b,12,input);
 const game=v=>v.actors.map(x=>({id:x.id,position:x.position,health:x.health,height:x.height,kills:x.kills,deaths:x.deaths,speed:x.speed}));
 assert.deepEqual(game(a.view()),game(b.view()));assert.deepEqual(a.view().events,b.view().events);
 assert.notEqual(a.view().player.operator,b.view().player.operator);
});

test('saved loadout can change the drawn item in real matches and on redeploy',()=>{
 const storage=store();saveProfile({...pilot,drawFirst:'secondary'},storage);
 const m=new MatchSimulation(arena,config,22,loadProfile(storage));
 assert.equal(m.view().player.equipmentId,'phantom-p9');
 m.step(FIXED_STEP,{switchEquipment:true});assert.equal(m.view().player.equipmentId,'rift-ar-01');
 m.reset();assert.equal(m.view().player.equipmentId,'phantom-p9');
});

import './style.css';
import { MatchSimulation, EQUIPMENT, type Arena, type MatchConfig, type MatchEvent, type MatchView, type PlayerInput } from './sim';
import { FieldRenderer,type RenderQuality,type FieldLevel } from './render';
import { Hangar } from '../phase052/hangar';
import { EQUIPMENT_CATALOG,type EquipmentId } from '../phase052/profile';
import { ArenaAudio } from './audio';
import { ArenaInput } from './input';
import { DEFAULT_CROSSHAIR,loadCrosshair,saveCrosshair,sanitizeCrosshair,paintCrosshair,spreadTarget,smoothSpread,type CrosshairStyle } from './crosshair';
const get=<T extends HTMLElement=HTMLElement>(s:string)=>document.getElementById(s) as T;
const input=(s:string)=>get<HTMLInputElement>(s);
const select=(s:string)=>get<HTMLSelectElement>(s);
const game=get('game'), canvas=get<HTMLCanvasElement>('field'), coarse=matchMedia('(pointer:coarse)').matches;
const prefix=new URL(import.meta.env.BASE_URL,location.href).href;
const eventAudio=new ArenaAudio();
let artist:FieldRenderer|undefined,sim:MatchSimulation|undefined,arena:Arena|undefined,settingsFrom='menu',state='menu',quality:RenderQuality='low';
let activeArena='';let activeSymbols=true;
let stepClock=0,feedAt=-1,oldHealth=100,lastHud=0,damageFlash=0,confirmFlash=0,paused=false,tickEvent=0;
let lastFrame=0,phaseClock=0,renderMs=0,samples:number[]=[],reportAt=0,lookLatency=0,inputLatency=0,lookSeen=0,inputSeen=0;
let currentView:MatchView|undefined;
let flashKind='hit',tail:{items:MatchEvent[];seen:number}={items:[],seen:0},fxLeft=0;
const set=(id:string,s:string)=>{const e=get(id);if(e.textContent!==s)e.textContent=s;};
const hide=(id:string,v:boolean)=>{const e=get(id);if(e.hidden!==v)e.hidden=v;};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const maps={
 metro:{id:'metro',model:'phase053/metro/arena.glb',layout:'phase053/metro/arena.json',name:'Metro District',a:'METRO',b:'DISTRICT',number:'03',routes:'MAIN STREET · SHOP ROW · COURTYARD',desc:'An outdoor neighborhood block with shopfronts, apartment courtyards and parked vehicles.'},
 station:{id:'station',model:'phase052/station/arena.glb',layout:'phase052/station/arena.json',name:'RIFT Station',a:'RIFT',b:'STATION',number:'02',routes:'REACTOR · OBSERVATION · GANTRY',desc:'A research station with three connected routes.'},
 dust:{id:'dust',model:'phase04/arena.glb',layout:'phase04/arena.json',name:'Dust Sector',a:'DUST',b:'SECTOR',number:'01',routes:'ARCHIVE · YARD · RELAY HOUSE',desc:'The preserved desert arena from the previous playtest.'}
} as const;
const mapChoice=()=>{const selected=select('mapSelect').value;return selected==='metro'?maps.metro:selected==='dust'?maps.dust:maps.station;};
const modeRender=():RenderQuality=>select('quality').value==='high'?'high':select('quality').value==='medium'?'medium':'low';
const title=(slot:'primary'|'secondary',id:EquipmentId)=>artist?.equipmentVisuals.firstPerson[slot]?.fallback?(slot==='secondary'?'LUMA-2':'ARC-7'):EQUIPMENT_CATALOG[id].name;
const paintBrief=()=>{
 const m=mapChoice();game.dataset.map=m.id;canvas.setAttribute('aria-label',m.name+' game viewport');
 const h=get('mapHero'),em=document.createElement('em');em.textContent=m.b;
 h.replaceChildren(m.a,document.createElement('br'),em);
 set('heroDesc',m.desc);set('heroRoute',m.routes);set('sectorLabel','SECTOR '+m.number+' / OFFLINE OPERATIONS');set('deploy','Deploy to '+m.name);
};
select('mapSelect').addEventListener('change',paintBrief);paintBrief();
const setupForm=()=>{
 const ffa=select('mode').value==='ffa';hide('teamcounts',ffa);hide('ffacount',!ffa);
};
select('mode').addEventListener('change',setupForm);setupForm();
function change(next:string){
 state=next;game.dataset.state=next;hide('menu',next!=='menu'&&next!=='loading');hide('hud',next!=='match');hide('results',next!=='results');
 if(next!=='match'){hide('board',true);hide('respawn',true);hide('enemyTag',true);}
}
const readSettings=()=>{let s:Record<string,unknown>={};try{s=JSON.parse(localStorage.getItem('rift05-settings')??'{}');}catch{}return s;};
const opts=readSettings();
for(const id of ['volume','sense','fov'])if(typeof opts[id]==='string')input(id).value=String(opts[id]);
const writeCrosshairForm=(x:CrosshairStyle)=>{input('xhThickness').value=String(x.thickness);input('xhLength').value=String(x.length);input('xhGap').value=String(x.gap);input('xhDotSize').value=String(x.dotSize);input('reticleOpacity').value=String(Math.round(x.opacity*100));input('reticleColor').value=x.color;select('xhMode').value=x.mode;input('xhOutline').checked=x.outline;input('markerDot').checked=x.dot;};
const readCrosshairForm=():CrosshairStyle=>sanitizeCrosshair({thickness:input('xhThickness').value,length:input('xhLength').value,gap:input('xhGap').value,dotSize:input('xhDotSize').value,opacity:+input('reticleOpacity').value/100,color:input('reticleColor').value,mode:select('xhMode').value,outline:input('xhOutline').checked,dot:input('markerDot').checked});
let crosshair=loadCrosshair(localStorage,opts);writeCrosshairForm(crosshair);let spread=0;
const hudReticle=document.getElementById('reticle') as unknown as SVGSVGElement,previewReticle=document.getElementById('reticlePreview') as unknown as SVGSVGElement;
if(opts.quality==='full'||opts.quality==='high')select('quality').value='high';else if(opts.quality==='medium')select('quality').value='medium';
input('teamSymbols').checked=opts.teamSymbols!==false;
input('reduced').checked=typeof opts.reduced==='boolean'?opts.reduced:matchMedia('(prefers-reduced-motion: reduce)').matches;
input('meter').checked=Boolean(opts.meter);
const saveSettings=()=>{
 eventAudio.levelValue=+input('volume').value/100;hide('fps',!input('meter').checked);
 crosshair=readCrosshairForm();paintCrosshair(previewReticle,crosshair,0);paintCrosshair(hudReticle,crosshair,spread);saveCrosshair(localStorage,crosshair);
 try{localStorage.setItem('rift05-settings',JSON.stringify(Object.fromEntries([...['volume','sense','fov'].map(k=>[k,input(k).value]),...['meter','reduced','teamSymbols'].map(k=>[k,input(k).checked]),['quality',select('quality').value]])));}catch{}
};
get('settings').addEventListener('input',saveSettings);saveSettings();
get('xhReset').onclick=()=>{writeCrosshairForm(DEFAULT_CROSSHAIR);saveSettings();};
input('teamSymbols').addEventListener('change',()=>{activeSymbols=input('teamSymbols').checked;artist?.setTeamSymbols(activeSymbols);});
const hangar=new Hangar(prefix,()=>input('teamSymbols').checked);
const controls=new ArenaInput(canvas,{
 coarse,active:()=>state==='match'&&!paused,
 sensitivity:()=>+input('sense').value/100,
 mode:m=>{game.dataset.lookMode=m;set('hint',m==='locked'||m==='touch'?'':m==='fallback'?'Window look active · Mouse fires and aims · P pauses':'Move mouse to look · Click to capture · P pauses');},
 pause:()=>openSettings(),
 hidden:()=>openSettings(),
 interrupt:()=>sim?.clearPlayerInput(),
 board:open=>{hide('board',!open);if(open&&currentView)scoreboard(currentView,get('boardRows'));}
},get('touchStick'),get('touchActions'));
function openSettings(){
 if(state!=='menu'&&state!=='match')return;
 settingsFrom=state;paused=state==='match';controls.reset();controls.releaseLook();hide('settings',false);hide('quit',settingsFrom!=='match');
 set('resume',settingsFrom==='match'?'Resume match':'Back');eventAudio.ambience(false);get('resume').focus();
}
function closeSettings(){
 hide('settings',true);if(settingsFrom==='match'){paused=false;lastFrame=0;eventAudio.ambience(true,activeArena==='station');controls.resume();}
}
get('menuSettings').onclick=()=>void eventAudio.open().then(()=>{eventAudio.cue('click');openSettings();}).catch(()=>openSettings());
get('pauseButton').onclick=()=>openSettings();
get('resume').onclick=()=>closeSettings();
document.addEventListener('keydown',e=>{if(state==='match'&&paused&&!get('settings').hidden&&!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){e.preventDefault();closeSettings();}},true);
function asMode(v:string):MatchConfig['mode']{return v==='ffa'?'ffa':'tdm';}
function asDifficulty(v:string):MatchConfig['difficulty']{return v==='easy'||v==='hard'?v:'intermediate';}
function parameters():MatchConfig{return {mode:asMode(select('mode').value),difficulty:asDifficulty(select('difficulty').value),blueBots:+input('blue').value,redBots:+input('red').value,botCount:+input('bots').value,duration:+select('duration').value,scoreLimit:+select('limit').value};}
function leave(){paused=false;hide('settings',true);controls.releaseLook();controls.reset();artist?.engine.stopRenderLoop(renderLoop);eventAudio.ambience(false);change('menu');set('load','Ready for another match');get('deploy').focus();}
get('leave').onclick=leave;get('quit').onclick=leave;
const clockText=(seconds:number)=>{const n=Math.max(0,Math.ceil(seconds));return Math.floor(n/60).toString().padStart(2,'0')+':'+(n%60).toString().padStart(2,'0');};
function scoreboard(v:MatchView,out:HTMLElement){
 const rows=[...v.actors].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths||a.name.localeCompare(b.name));
 const table=document.createElement('table');table.className='rows';
 const head=table.createTHead().insertRow();
 for(const label of ['Operator','Elims','Downs']){const c=document.createElement('th');c.textContent=label;head.append(c);}
 const body=table.createTBody();
 for(const a of rows){const r=body.insertRow();r.className=(a.teamIndicator??'')+(a.id===v.player.id?' self':'');r.insertCell().textContent=a.bot?(a.name.includes('[AI]')?a.name:'[AI] '+a.name):a.name;r.insertCell().textContent=String(a.kills);r.insertCell().textContent=String(a.deaths);}
 out.replaceChildren(table);
}
async function preloadFinish(v:MatchView,warm:boolean){
 artist!.reset(v);
 if(warm){
  set('load','Preparing the first frame…');
  artist!.adjust(v,v.player.yaw,v.player.pitch,+input('fov').value,.016,input('reduced').checked);
  artist!.frame();
  let timer=0;try{await Promise.race([artist!.scene.whenReadyAsync(),new Promise<void>(resolve=>{timer=window.setTimeout(resolve,6500);})]);}finally{clearTimeout(timer);}
 }currentView=v;lastFrame=phaseClock=reportAt=0;samples=[];renderMs=inputLatency=lookLatency=0;oldHealth=100;tickEvent=0;flashKind='hit';feedAt=-1;lastHud=0;stepClock=0;tail={items:[],seen:0};damageFlash=confirmFlash=fxLeft=0;paused=false;
 get('feed').replaceChildren();change('match');hide('touch',!coarse);controls.begin(v.player.yaw,v.player.pitch);hud(v);
 eventAudio.ambience(true,activeArena==='station');eventAudio.cue('spawn');
 artist!.engine.stopRenderLoop(renderLoop);artist!.engine.runRenderLoop(renderLoop);
}
async function begin(config:MatchConfig,repeat=false,warm=false){
 if(!arena||!artist)return;
 if(!sim)sim=new MatchSimulation(arena,config,Math.floor(Math.random()*2147483647)+1,hangar.profile);
 else sim.reset(config,undefined,hangar.profile);
 await preloadFinish(sim.view(),warm);
 if(repeat)eventAudio.cue('click');
}
get('config').onsubmit=async e=>{
 e.preventDefault();if(state==='loading')return;
 const config=parameters(),m=mapChoice(),q=modeRender();change('loading');get<HTMLButtonElement>('deploy').disabled=true;set('load','Loading '+m.name+', operators and equipment…');
 void eventAudio.open().then(()=>eventAudio.cue('click')).catch(()=>{});
 try {
  let needsWarm=false;
  if(!arena||activeArena!==m.id){const r=await fetch(prefix+m.layout);if(!r.ok)throw Error('Missing arena configuration');arena=await r.json() as Arena;sim=undefined;}
  if(!artist||quality!==q||activeArena!==m.id||activeSymbols!==input('teamSymbols').checked){artist?.dispose();artist=undefined;quality=q;const level={id:m.id,model:m.model,symbols:input('teamSymbols').checked} satisfies FieldLevel & {symbols:boolean};const candidate=new FieldRenderer(canvas,prefix,q,level);candidate.scene.preventDefaultOnPointerDown=false;candidate.scene.preventDefaultOnPointerUp=false;try{await candidate.load();artist=candidate;needsWarm=true;}catch(e){candidate.dispose();throw e;}}
  activeArena=m.id;activeSymbols=input('teamSymbols').checked;game.dataset.playedMap=m.id;game.dataset.equipmentReady=String(artist?.equipmentVisuals.ready??false);
  for(const el of document.querySelectorAll('.match-arena'))el.textContent=m.name.toUpperCase();
  await begin(config,false,needsWarm);
 }catch(e){console.error('Failed to open '+m.name,e);change('menu');set('load','Could not start arena. Check WebGL support and the asset files, then retry.');}
 finally{get<HTMLButtonElement>('deploy').disabled=false;}
};
get('rematch').onclick=()=>{if(sim)void begin(sim.view().config,true);};
function snd(event:MatchEvent,v:MatchView){
 if(!event.position||event.actorId==='player')return {pan:0,gain:1};
 const [x,,z]=event.position,[px,,pz]=v.player.position;
 const dx=x-px,dz=z-pz,d=Math.max(1,Math.hypot(dx,dz));
 return {pan:(Math.cos(controls.yaw)*dx-Math.sin(controls.yaw)*dz)/d,gain:Math.min(.65,5.2/d)**1.22};
}
function noteEvents(v:MatchView){
 for(const e of v.events){
  if(e.seq<=tickEvent)continue;
  tickEvent=e.seq;const local=e.actorId==='player',p=e.targetId==='player',audio=snd(e,v);
  if(e.type==='fire'){
   eventAudio.cue(e.equipment==='secondary'?'secondary':'primary',audio.pan,audio.gain);
   const color=v.actors.find(a=>a.id===e.actorId)?.teamIndicator??'neutral';
   if(e.position&&e.end)artist?.trace(e.position,e.end,color,e.actorId);
   if(local){artist?.rig.pulse();fxLeft=.085;}
  }
  if(e.type==='hit'&&local){eventAudio.cue('hit');confirmFlash=.16;flashKind='hit';}
  if(e.type==='hit'&&p){damageFlash=.20;}
  if(e.type==='elimination'){
   if(local){confirmFlash=.32;flashKind='elim';eventAudio.cue('out');}
   if(p){damageFlash=.35;eventAudio.cue('out');}
   tail.items.push(e);if(tail.items.length>4)tail.items.shift();tail.seen++;
  }
  if(e.type==='reload'&&local){eventAudio.cue('reload');artist?.rig.play('Reload',false,e.equipment?EQUIPMENT[e.equipment].reload:1.25);}
  if(e.type==='switch'&&local){eventAudio.cue('switch');if(e.equipment)artist?.rig.switch(e.equipment);}
  if(e.type==='respawn'&&local){controls.onRedeploy();eventAudio.cue('spawn');}
  if(e.type==='jump'&&local)eventAudio.cue('jump');
  if(e.type==='land'&&local)eventAudio.cue('land');
  if(e.type==='slide'&&local)eventAudio.cue('slide');
  if(e.type==='inspect'&&local)artist?.rig.play('Inspect',false,.95);
 }
 if(v.player.health<oldHealth)damageFlash=.19;
 oldHealth=v.player.health;
}
function hud(v:MatchView){
 const p=v.player,team=v.config.mode==='tdm';game.dataset.mode=v.config.mode;game.dataset.playerName=p.name;game.dataset.operator=p.operator;game.dataset.teamIndicator=p.teamIndicator??'neutral';set('hudUsername',p.name+' / VITALS');
 set('timer',clockText(v.timeLeft));set('modeLabel',team?'TEAM DEATHMATCH':'FREE FOR ALL');set('target','FIRST TO '+v.config.scoreLimit);
 const b=get('blueScore'),r=get('redScore');
 b.querySelector('small')!.textContent=team?'BLUE':'YOU';r.querySelector('small')!.textContent=team?'RED':'TOP AI';
 b.querySelector('strong')!.textContent=String(team?v.scores.blue:p.kills);r.querySelector('strong')!.textContent=String(team?v.scores.red:Math.max(0,...v.actors.filter(a=>a.bot).map(a=>a.kills)));
 set('hp',String(p.health));get('hpBar').style.width=p.health+'%';set('motion',p.protected?'PROTECTED':p.motion.toUpperCase());
 set('ammo',String(p.ammo).padStart(2,'0'));set('reserve','/ '+p.reserve);set('gearName',title(p.equipment,p.equipmentId)+' / '+p.equipment.toUpperCase());set('gearState',p.reloadIn>0?'RELOADING '+p.reloadIn.toFixed(1)+'s':!p.ammo?p.reserve?'R  RELOAD':'Q  SWAP':'READY');
 hide('respawn',p.alive);if(!p.alive)set('respawnTimer','Redeploying in '+Math.max(1,Math.ceil(p.respawnIn)));
 if(!get('board').hidden)scoreboard(v,get('boardRows'));
 const e=v.events.at(-1);game.dataset.event=e?.type??'';game.dataset.position=p.position.map(i=>i.toFixed(3)).join(',');game.dataset.look=controls.yaw.toFixed(4)+','+controls.pitch.toFixed(4);game.dataset.motion=p.motion;game.dataset.animation=artist?.rig.action??'';game.dataset.alive=String(p.alive);game.dataset.tick=String(v.tick);game.dataset.tally=p.kills+':'+p.deaths;
 if(feedAt!==tail.seen){feedAt=tail.seen;const safe=(id?:string)=>{
  const a=v.actors.find(a=>a.id===id);return a?.bot?(a.name.includes('[AI]')?a.name:'[AI] '+a.name):a?a.name:'Arena';};
  get('feed').replaceChildren(...tail.items.slice().reverse().map(e=>{const n=document.createElement('div');const text=document.createElement('span');text.className='feed-edge';text.textContent='  ›  ';n.append(safe(e.actorId),text,safe(e.targetId));return n;}));}
 if(input('meter').checked)set('fps',Math.round(artist?.fps??0)+' FPS · '+Math.round(renderMs)+' ms draw');
 game.dataset.frameMs=String(Math.round(samples.at(-1)??0));game.dataset.drawMs=renderMs.toFixed(2);game.dataset.actionMs=inputLatency.toFixed(1);game.dataset.lookMs=lookLatency.toFixed(1);
 game.dataset.drawCalls=String(artist?.engine._drawCalls.current??0);game.dataset.activeMeshes=String(artist?.scene.getActiveMeshes().length??0);game.dataset.activeIndices=String(artist?.scene.getActiveIndices()??0);game.dataset.renderSize=artist?artist.engine.getRenderWidth()+'x'+artist.engine.getRenderHeight():'';
 game.dataset.equippedBots=String(artist?.equippedActorCount??0);game.dataset.botVisual=JSON.stringify(artist?.actorVisualState()??[]);
 game.dataset.aim=String(p.aiming);game.dataset.hp=String(p.health);game.dataset.grounded=String(p.grounded);
 const trace=sim?.tracePlayer?.();const hit=trace?.targetId?v.actors.find(a=>a.id===trace.targetId&&a.alive):undefined;
 if(hit&&p.alive){hide('enemyTag',false);set('enemyTag',hit.name.includes('[AI]')?hit.name:'[AI] '+hit.name);get('enemyTag').style.color=team&&hit.teamIndicator===p.teamIndicator?'#95d4ff':'#ffaaa4';}else hide('enemyTag',true);
}
function showResults(v:MatchView){
 const self=v.config.mode==='tdm'?v.player.team:v.player.id,win=v.winner===self;change('results');controls.releaseLook();controls.reset();eventAudio.ambience(false);eventAudio.cue(win?'win':'loss');
 set('outcome',v.winner==='draw'?'Draw':win?'Victory':'Defeat');
 set('resultScore',v.config.mode==='tdm'?('BLUE '+v.scores.blue+'  /  RED '+v.scores.red+' · '+(v.reason==='score'?'Score limit reached':'Time expired')):((v.actors.find(a=>a.id===v.winner)?.name??'Tied score')+' · '+(v.reason==='score'?'Score limit reached':'Time expired')));
 scoreboard(v,get('resultRows'));get('rematch').focus();
}
function renderLoop(){
 if(!artist||!sim||state!=='match'){artist?.engine.stopRenderLoop(renderLoop);return;}
 if(paused){lastFrame=0;return;}
 const now=performance.now(),raw=lastFrame?now-lastFrame:16.7;lastFrame=now;
 // Catch up after a slow frame without binding actions to the graphics frame rate.
 // Hidden tabs/pause reset lastFrame instead of advancing an unattended match.
 let remaining=clamp(raw/1000,.001,.55);
 const prev=currentView??sim.view(),k=controls.read(prev.player.equipment);
 while(remaining>0){const slice=Math.min(.20,remaining);sim.step(slice,k);remaining-=slice;}
 const v=sim.view();currentView=v;if(v.tick!==prev.tick)controls.consume();noteEvents(v);
 const dt=clamp(raw/1000,.001,.24);phaseClock+=dt;
 if(controls.lastInputAt!==inputSeen){inputSeen=controls.lastInputAt;inputLatency=Math.max(0,now-inputSeen);}
 if(controls.lastLookAt!==lookSeen){lookSeen=controls.lastLookAt;lookLatency=Math.max(0,now-lookSeen);}
 samples.push(raw);if(samples.length>100)samples.shift();
 for(const [id,cond]of [['hit',damageFlash>0],['confirm',confirmFlash>0],['elim',flashKind==='elim'],['aim',v.player.aiming],['run',v.player.motion==='Sprint'],['fx',fxLeft>0],['down',!v.player.alive]] as const)game.classList.toggle(id,cond);
 damageFlash-=dt;confirmFlash-=dt;fxLeft-=dt;
 {const prev=spread;spread=smoothSpread(spread,crosshair.mode==='animated'?spreadTarget(v.player.motion,v.player.aiming,fxLeft>0,input('reduced').checked):0,dt);if(Math.abs(spread-prev)>.02)paintCrosshair(hudReticle,crosshair,spread);}
 artist.adjust(v,controls.yaw,controls.pitch,+input('fov').value,dt,input('reduced').checked);
 if(v.player.alive&&v.player.grounded&&(v.player.motion==='Walk'||v.player.motion==='Sprint')&&v.elapsed>=stepClock){eventAudio.cue('step',0,v.player.height>1.32?.50:.24);stepClock=v.elapsed+(v.player.motion==='Sprint'?.29:.44);}
 const start=performance.now();artist.frame();renderMs=performance.now()-start;
 if(v.elapsed>=lastHud||v.phase==='complete'){hud(v);lastHud=v.elapsed+.068;}
 if(phaseClock>=reportAt){const sorted=[...samples].sort((a,b)=>a-b);game.dataset.frameMedian=(sorted[Math.floor(sorted.length*.5)]??0).toFixed(1);game.dataset.frameP95=(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.95))]??0).toFixed(1);game.dataset.frameSamples=String(sorted.length);reportAt=phaseClock+.8;}
 if(v.phase==='complete')showResults(v);
}

document.documentElement.dataset.riftBooted='1';

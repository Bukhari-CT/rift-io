/** RIFT.io Phase 0.5. Fixed-tick, engine-independent local match authority. */
import {Walker,validateLayout,type Box,type Layout,type MotionState} from '../phase04/movement';
import {DEFAULT_PROFILE,EQUIPMENT_CATALOG,OPERATOR_IDS,normalizeProfile,type EquipmentId,type GuestProfile,type Loadout,type OperatorId} from '../phase052/profile.ts';

export type Vec3=[number,number,number];
export type Team='blue'|'red';
export type Mode='ffa'|'tdm';
export type Difficulty='easy'|'intermediate'|'hard';
export type Equipment='primary'|'secondary';
export type Arena=Layout & {spawns?:Partial<Record<Team,Vec3[]>>;nodes?:Vec3[]};
export type MatchConfig={
 mode:Mode;difficulty:Difficulty;botCount:number;blueBots:number;redBots:number;duration:number;scoreLimit:number;
};
export type PlayerInput={
 moveX?:number; moveZ?:number; yaw?:number; pitch?:number; fire?:boolean; aim?:boolean;
 reload?:boolean;switchEquipment?:boolean; sprint?:boolean; crouch?:boolean; slide?:boolean;
 jump?:boolean; inspect?:boolean;
};
export type MatchEventType='fire'|'hit'|'elimination'|'reload'|'switch'|'respawn'|'match-end'|'jump'|'land'|'slide'|'inspect';
export type MatchEvent={
 seq:number;type:MatchEventType;at:number;actorId:string;targetId?:string;equipment?:Equipment;equipmentId?:EquipmentId;
 position?:Vec3;end?:Vec3;amount?:number;reason?:'score'|'time';
};
export type ActorView={
 id:string;name:string;bot:boolean;team:Team;teamIndicator:Team|null;operator:OperatorId;position:Vec3;yaw:number;pitch:number;
 height:number;speed:number;motion:MotionState;grounded:boolean;aiming:boolean;
 health:number;alive:boolean;respawnIn:number;protected:boolean;kills:number;deaths:number;
 equipment:Equipment;equipmentId:EquipmentId;loadout:Loadout;ammo:number;reserve:number;reloadIn:number;
};
export type MatchView={
 config:MatchConfig;seed:number;tick:number;phase:'playing'|'complete';elapsed:number;timeLeft:number;
 winner:Team|'draw'|string|null;reason:'score'|'time'|null;profile:GuestProfile;
 player:ActorView;actors:ActorView[];scores:Record<Team,number>;events:MatchEvent[];
 standings: {id:string;name:string;bot:boolean;teamIndicator:Team|null;kills:number;deaths:number}[];
 teamScores:Record<Team,number>|null;
};
export const EQUIPMENT={
 primary:{label:EQUIPMENT_CATALOG['rift-ar-01'].name,magazine:24,reserve:96,interval:.108,reload:1.35,damage:23,maxRange:38,spread:.022,aimSpread:.009,automatic:true},
 secondary:{label:EQUIPMENT_CATALOG['phantom-p9'].name,magazine:10,reserve:40,interval:.27,reload:.96,damage:31,maxRange:31,spread:.028,aimSpread:.013,automatic:false},
} as const;
// Reserved catalog IDs deliberately map to no stats/assets until actually supported.
function equippedRules(loadout:Loadout,slot:Equipment){
 switch(loadout[slot]){
  case 'rift-ar-01':return EQUIPMENT.primary;
  case 'phantom-p9':return EQUIPMENT.secondary;
  default:return EQUIPMENT[slot];
 }
}
export const BOT_PROFILES={
 easy:{reaction:.72,sensor:.30,aimSpeed:2.6,error:.130,shotDelay:.27,awareness:17,movement:.69,sprint:false,strafe:.20,mistakes:.36,cone:1.32,retention:1.1},
 intermediate:{reaction:.36,sensor:.18,aimSpeed:4.4,error:.067,shotDelay:.135,awareness:23,movement:.84,sprint:true,strafe:.48,mistakes:.17,cone:1.45,retention:1.7},
 hard:{reaction:.24,sensor:.115,aimSpeed:5.9,error:.042,shotDelay:.085,awareness:28,movement:.97,sprint:true,strafe:.66,mistakes:.088,cone:1.56,retention:2.45},
} as const;
export const DEFAULT_MATCH:Readonly<MatchConfig>={mode:'tdm',difficulty:'intermediate',botCount:5,blueBots:2,redBots:3,duration:180,scoreLimit:15};
export const PLAYER_ID='player';
export const FIXED_STEP=1/60;
const CAP=8,HP=100,EPS=1e-7;
const BOT_NAMES=['Kestrel','Flint','Sable','Echo','Drift','Vesper','Cinder','Mica'];
const n=(x:number|undefined,fallback=0)=>typeof x==='number'&&Number.isFinite(x)?x:fallback;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const len=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const flatLen=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const copy=(a:Vec3):Vec3=>[a[0],a[1],a[2]];
const pof=(w:Walker):Vec3=>[w.x,w.y,w.z];
const signedAngle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
const turn=(a:number,b:number,delta:number)=>signedAngle(a+clamp(signedAngle(b-a),-delta,delta));
const normalized=(a:Vec3):Vec3=>{const d=Math.hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d];};
const mix=(a:Vec3,b:Vec3,t:number):Vec3=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const tuple=(a:unknown):a is Vec3=>Array.isArray(a)&&a.length===3&&a.every(x=>typeof x==='number'&&Number.isFinite(x));
export function normalizeMatchConfig(incoming:Partial<MatchConfig>):MatchConfig{
 const limit=(x:number|undefined,def:number,a:number,b:number)=>Math.round(clamp(n(x,def),a,b));
 const mode=incoming.mode==='ffa'?'ffa':'tdm';
 const difficulty=incoming.difficulty==='easy'?'easy':incoming.difficulty==='hard'?'hard':'intermediate';
 const blueBots=limit(incoming.blueBots,DEFAULT_MATCH.blueBots,0,CAP-1);
 const redBots=limit(incoming.redBots,DEFAULT_MATCH.redBots,1,CAP-blueBots);
 return {mode,difficulty,botCount:limit(incoming.botCount,DEFAULT_MATCH.botCount,1,CAP),
   blueBots,redBots,duration:limit(incoming.duration,DEFAULT_MATCH.duration,10,600),scoreLimit:limit(incoming.scoreLimit,DEFAULT_MATCH.scoreLimit,1,100)};
}
/** Distance to a fictional arena collider, or Infinity. No scene-engine dependence. */
export function rayBox(origin:Vec3,direction:Vec3,b:Box,max=1e5):number{
 let lo=0,hi=max;
 for(let a=0;a<3;a++){
  const p=origin[a],v=direction[a],near=b[a],far=b[a+3];
  if(Math.abs(v)<EPS){if(p<near||p>far)return Infinity;continue;}
  let t0=(near-p)/v,t1=(far-p)/v;
  if(t0>t1)[t0,t1]=[t1,t0];
  lo=Math.max(lo,t0);hi=Math.min(hi,t1);
  if(lo>hi)return Infinity;
 }
 return lo;
}
const bodyBox=(p:Vec3,h:number):Box=>[p[0]-.32,p[1]+.08,p[2]-.32,p[0]+.32,p[1]+h+.045,p[2]+.32];
function clearRay(arena:Arena,a:Vec3,b:Vec3){
 const d=len(a,b);if(d<.12)return true;
 const ray=normalized([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
 return !arena.solid.some(s=>rayBox(a,ray,s,d)<d-.05);
}
function legal(arena:Arena,p:Vec3,r=.28,h=1.69){
 const [x,y,z]=p,[x0,x1,z0,z1]=arena.bounds;
 if(x-r<x0||x+r>x1||z-r<z0||z+r>z1||y<-.013)return false;
 return !arena.solid.some(b=>y+h>b[1]+.009&&y<b[4]-.009&&Math.hypot(clamp(x,b[0],b[3])-x,clamp(z,b[2],b[5])-z)<r);
}
const support=(a:Arena,x:number,z:number,y:number)=>{
 let top=0;
 for(const b of a.solid)if(b[4]<=y+.316+.008&&x>=b[0]-.025&&x<=b[3]+.025&&z>=b[2]-.025&&z<=b[5]+.025)top=Math.max(top,b[4]);
 return top;
};
function walkLine(arena:Arena,a:Vec3,b:Vec3){
 const steps=Math.max(1,Math.ceil(flatLen(a,b)/.25));let y=a[1];
 for(let i=1;i<=steps;i++){
  const [x,_,z]=mix(a,b,i/steps);const t=support(arena,x,z,y);
  if(y-t>.52||!legal(arena,[x,t,z],.31))return false;
  y=t;
 }
 return Math.abs(y-b[1])<.22;
}
class NavGrid {
 readonly points:Vec3[]=[];
 readonly edges:number[][]=[];
 constructor(private readonly a:Arena){
  const add=(v:Vec3)=>{if(!legal(a,v)||this.points.some(p=>flatLen(p,v)<.35&&Math.abs(p[1]-v[1])<.16))return;this.points.push(copy(v));};
  if(a.nodes?.length)a.nodes.filter(tuple).slice(0,180).forEach(add);
  const [x0,x1,z0,z1]=a.bounds;
  const spacing=Math.max(2.45,Math.sqrt((x1-x0)*(z1-z0)/200));
  for(let z=z0+1.15;z<z1-.58;z+=spacing)for(let x=x0+1.15;x<x1-.58;x+=spacing){
    add([x,0,z]);
    const tops=[...new Set(a.solid.filter(b=>b[4]>.21&&b[4]<2.8&&x>b[0]+.12&&x<b[3]-.12&&z>b[2]+.12&&z<b[5]-.12).map(b=>b[4]))];
    for(const y of tops)add([x,y,z]);
  }
  for(const b of a.solid)if(b[4]>.04&&b[4]<2.7&&Math.min(b[3]-b[0],b[5]-b[2])<.66){
   const x=(b[0]+b[3])*.5,z=(b[2]+b[5])*.5;
   if(legal(a,[x,b[4],z],.22))add([x,b[4],z]);
  }
  for(let i=0;i<this.points.length;i++){
   const p=this.points[i];
   this.edges.push(this.points.map((q,j)=>[j,flatLen(p,q)]).filter(([j,d])=>j!==i&&d<spacing+1.5&&Math.abs(this.points[j][1]-p[1])<1.75).sort((q,r)=>q[1]-r[1]).slice(0,14).filter(([j])=>walkLine(a,p,this.points[j])).map(([j])=>j));
  }
 }
 near(p:Vec3){
  return this.points.map((q,i)=>({i,d:len(p,q)})).sort((a,b)=>a.d-b.d).slice(0,12).find(({i,d})=>d<8&&walkLine(this.a,p,this.points[i]))?.i??-1;
 }
 path(from:Vec3,to:Vec3){
  if(walkLine(this.a,from,to))return [copy(to)];
  const s=this.near(from),e=this.near(to);
  if(s<0||e<0)return [];
  const queue=[s],prior=new Map<number,number>([[s,-1]]);
  let best=s;
  for(let i=0;i<queue.length;i++){
   const q=queue[i];
   if(len(this.points[q],to)<len(this.points[best],to))best=q;
   if(q===e){best=e;break;}
   for(const j of this.edges[q])if(!prior.has(j)){prior.set(j,q);queue.push(j);}
  }
  const route:Vec3[]=best===e?[copy(to)]:[];
  for(let at=best;at!==-1;at=prior.get(at)??-1)route.push(copy(this.points[at]));
  return route.reverse();
 }
}
type Kit={ammo:number;reserve:number};
type Brain={
 target:string|null;seen:Vec3|null;seenAt:number;reactUntil:number;
 nextSense:number;nextPlan:number;nextAttack:number;route:Vec3[];
 goal:Vec3|null;lane:number;side:number;sideAt:number;last:Vec3;stalled:number;coolFocus:number;
};
type Actor={
 id:string;name:string;bot:boolean;team:Team;operator:OperatorId;loadout:Loadout;walk:Walker;pitch:number;sprinting:boolean;aiming:boolean;
 health:number;deadUntil:number;safeUntil:number;kills:number;deaths:number;
 eq:Equipment;kit:Record<Equipment,Kit>;readyAt:number;reloadAt:number;
 switchPrev:boolean;reloadPrev:boolean;jumpPrev:boolean;firePrev:boolean;inspectPrev:boolean;wasSlide:boolean;fireBufferedUntil:number;
 brain?:Brain;
};
const freshKit=(loadout:Loadout):Record<Equipment,Kit>=>{
 const primary=equippedRules(loadout,'primary'),secondary=equippedRules(loadout,'secondary');
 return {primary:{ammo:primary.magazine,reserve:primary.reserve},secondary:{ammo:secondary.magazine,reserve:secondary.reserve}};
};
const emptyInput:PlayerInput={};
const discrete=['jump','reload','switchEquipment','inspect','fire'] as const;
export class MatchSimulation{
 private readonly arena:Arena;
 private readonly nav:NavGrid;
 private readonly spawnLists:Record<Team,Vec3[]>;
 private participants:Actor[]=[];
 private control:PlayerInput=emptyInput;
 private pending:Partial<Record<typeof discrete[number],boolean>>={};
 private respawnLocks=new Set<typeof discrete[number]>();
 private config:MatchConfig;
 private profile:GuestProfile;
 private randomSeed:number;
 private seed:number;
 private _tick=0;
 private carry=0;
 private clock=0;
 private phase:MatchView['phase']='playing';
 private winner:MatchView['winner']=null;
 private reason:MatchView['reason']=null;
 private scores:Record<Team,number>={blue:0,red:0};
 private seq=0;
 private log:MatchEvent[]=[];
 constructor(arena:Arena,config:Partial<MatchConfig>={},seed=1,profile:GuestProfile={...DEFAULT_PROFILE}){
  this.arena=validateLayout(arena) as Arena;
  const reach=this.arena.bounds;
  this.nav=new NavGrid(this.arena);
  const [x0,x1,z0,z1]=reach;
  const center=(z0+z1)/2, centerX=(x0+x1)/2;
  const centerSpawn:Vec3=arena.spawn.slice(0,3) as Vec3;
  const pool=(side:Team)=>{
   const custom=arena.spawns?.[side]?.filter(tuple).filter(p=>legal(arena,p))?.slice(0,22)??[];
   if(custom.length)return custom;
   const alpha=side==='blue'?-.20:.20;
   const t:Vec3=[centerX,0,center+alpha*(z1-z0)];
   const candidates=this.nav.points.filter(p=>p[1]<.1&&((side==='blue')===(p[2]<center))&&p[2]>z0+1.3&&p[2]<z1-1.3)
     .sort((a,b)=>flatLen(a,t)-flatLen(b,t)).slice(0,14);
   if(side==='blue'&&legal(arena,centerSpawn))candidates.unshift(centerSpawn);
   return candidates.length?candidates:[centerSpawn];
  };
  this.spawnLists={blue:pool('blue'),red:pool('red')};
  this.config=normalizeMatchConfig(config);
  this.profile=normalizeProfile(profile);
  this.seed=(n(seed,1)>>>0);this.randomSeed=this.seed;
  this.reset(this.config,this.seed);
 }
 private rand(){
  let t=this.randomSeed=(this.randomSeed+0x6D2B79F5)>>>0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
 }
 reset(config:Partial<MatchConfig>=this.config,seed=this.seed+1,profile:GuestProfile=this.profile){
  this.profile=normalizeProfile(profile);
  this.config=normalizeMatchConfig(config);this.seed=(n(seed,1)>>>0);this.randomSeed=this.seed;
  this._tick=0;this.clock=0;this.carry=0;this.phase='playing';this.winner=null;this.reason=null;
  this.control=emptyInput;this.pending={};this.respawnLocks.clear();this.scores={blue:0,red:0};this.log=[];
  this.participants=[];
  this.participants.push(this.member(PLAYER_ID,this.profile.username,false,'blue',0));
  const total=this.config.mode==='ffa'?this.config.botCount:this.config.blueBots+this.config.redBots;
  for(let i=0;i<total;i++){
    const team:Team=this.config.mode==='ffa'?(i%2===0?'red':'blue'):(i<this.config.blueBots?'blue':'red');
    this.participants.push(this.member('bot-'+(i+1),BOT_NAMES[i]+' [AI]',true,team,i+1));
  }
  return this.view();
 }
 private member(id:string,name:string,bot:boolean,team:Team,index:number):Actor{
  const chosen=bot?DEFAULT_PROFILE:this.profile;
  const loadout:Loadout={primary:chosen.primary,secondary:chosen.secondary};
  const choices=OPERATOR_IDS.filter(id=>id!==this.profile.operator);
  // Cosmetic variety doesn't consume the gameplay RNG, nor affect hitboxes/speeds.
  const operator=bot?choices[(index-1+this.seed%choices.length)%choices.length]:chosen.operator;
  const w=new Walker(this.arena),a:Actor={id,name,bot,team,operator,loadout,walk:w,pitch:0,sprinting:false,aiming:false,health:HP,deadUntil:0,safeUntil:.6,
    kills:0,deaths:0,eq:'primary',kit:freshKit(loadout),readyAt:0,reloadAt:0,switchPrev:false,reloadPrev:false,jumpPrev:false,firePrev:false,inspectPrev:false,wasSlide:false,fireBufferedUntil:0};
  if(bot)a.brain=this.brain(index);
  this.spawn(a,true);
  return a;
 }
 private brain(index:number):Brain{
  return {target:null,seen:null,seenAt:-100,reactUntil:0,nextSense:0,nextPlan:0,nextAttack:0,route:[],goal:null,
    lane:index%3,side:index%2?1:-1,sideAt:0,last:[0,0,0],stalled:0,coolFocus:0};
 }
 private spawn(a:Actor,initial=false){
  const points=this.spawnLists[a.team];
  let p=points[0];let best=-Infinity;
  for(const q of points){
   const nearby=this.participants.filter(x=>x.id!==a.id&&x.health>0);
   const others=nearby.length?Math.min(...nearby.map(x=>flatLen(pof(x.walk),q))):0;
   const enemies=nearby.filter(x=>this.foes(a,x));
   const visible=enemies.reduce((b,x)=>b+(flatLen(pof(x.walk),q)<15&&clearRay(this.arena,[q[0],q[1]+1.3,q[2]],this.eye(x))?1:0),0);
   const score=others-visible*3+(initial&&!a.bot&&q===points[0]?100:0)+.15*this.rand();
   if(score>best){p=q;best=score;}
  }
  a.walk.reset();[a.walk.x,a.walk.y,a.walk.z]=p;
  a.walk.yaw=a.team==='blue'?this.arena.spawn[3]:signedAngle(this.arena.spawn[3]+Math.PI);a.pitch=0;
  a.health=HP;a.deadUntil=0;a.safeUntil=this.clock+(initial?.65:1.25);a.eq=a.bot?'primary':this.profile.drawFirst;a.kit=freshKit(a.loadout);
  a.readyAt=this.clock+.18;a.reloadAt=0;a.aiming=false;a.sprinting=false;
  a.switchPrev=a.reloadPrev=a.jumpPrev=a.firePrev=a.inspectPrev=a.wasSlide=false;a.fireBufferedUntil=0;
  if(a.brain){const lane=a.brain.lane;a.brain=this.brain(lane);a.brain.last=copy(p);}
  if(!initial)this.emit({type:'respawn',actorId:a.id,position:copy(p)});
 }
 private foes(a:Actor,b:Actor){
  return a.id!==b.id&&(this.config.mode==='ffa'||a.team!==b.team);
 }
 /** Hand only finite intent to the authority. No client-supplied position or score. */
 submitInput(id:string,inp:PlayerInput):boolean {
  if(id!==PLAYER_ID||!inp||typeof inp!=='object')return false;
  const alive=(this.participants[0]?.health??0)>0;
  for(const action of discrete){
   if(inp[action]!==true)this.respawnLocks.delete(action);
   else if(!alive&&action!=='fire')this.respawnLocks.add(action);
   else if(!this.control[action]&&!this.respawnLocks.has(action))this.pending[action]=true;
  }
  this.control={fire:inp.fire===true&&!this.respawnLocks.has('fire'),aim:inp.aim===true,
    jump:inp.jump===true&&!this.respawnLocks.has('jump'),reload:inp.reload===true&&!this.respawnLocks.has('reload'),
    switchEquipment:inp.switchEquipment===true&&!this.respawnLocks.has('switchEquipment'),
    inspect:inp.inspect===true&&!this.respawnLocks.has('inspect'),
    sprint:inp.sprint===true,crouch:inp.crouch===true,slide:inp.slide===true,moveX:clamp(n(inp.moveX),-1,1),moveZ:clamp(n(inp.moveZ),-1,1),
    yaw:inp.yaw===undefined?undefined:signedAngle(n(inp.yaw)),pitch:inp.pitch===undefined?undefined:clamp(n(inp.pitch),-1.35,1.35)};
  return true;
 }
 /** Explicit pause/focus loss, unlike a normal release, discards all pending edges. */
 clearPlayerInput():void{
  this.control=emptyInput;this.pending={};this.respawnLocks.clear();
  const player=this.participants[0];if(!player)return;
  player.switchPrev=player.reloadPrev=player.jumpPrev=player.firePrev=player.inspectPrev=false;
  player.fireBufferedUntil=0;
 }
 step(dt:number,input?:PlayerInput) {
  if(input)this.submitInput(PLAYER_ID,input);
  this.carry+=clamp(n(dt),0,.25);
  while(this.carry+EPS>=FIXED_STEP&&this.phase==='playing'){
   this.carry-=FIXED_STEP;this.advance(FIXED_STEP);
  }
 }
 private eye(a:Actor):Vec3{
  return [a.walk.x,a.walk.y+a.walk.height-.065,a.walk.z];
 }
 private body(a:Actor):Vec3{
  return [a.walk.x,a.walk.y+a.walk.height*.72,a.walk.z];
 }
 private emit(event:Omit<MatchEvent,'seq'|'at'>){
  this.log.push({seq:++this.seq,type:event.type,at:this.clock,actorId:event.actorId,targetId:event.targetId,equipment:event.equipment,equipmentId:event.equipmentId,
    position:event.position,end:event.end,amount:event.amount,reason:event.reason});
  if(this.log.length>80)this.log.shift();
 }
 private advance(dt:number){
  this._tick++;this.clock=this._tick*FIXED_STEP;
  if(this.clock+EPS>=this.config.duration){this.end('time');return;}
  const input={...this.control,...this.pending};this.pending={};
  const order=this._tick%2===0?this.participants:[...this.participants].reverse();
  for(const a of order){
   if(a.health<=0){
    if(this.clock>=a.deadUntil){
     this.spawn(a);
     if(!a.bot){this.control=emptyInput;this.pending={};}
    }
    // Do not apply a move, stale facing, or a queued action on the respawn tick.
    continue;
   }
   if(a.reloadAt&&a.reloadAt<=this.clock){
    const k=a.kit[a.eq],newAmmo=Math.min(equippedRules(a.loadout,a.eq).magazine-k.ammo,k.reserve);
    k.ammo+=newAmmo;k.reserve-=newAmmo;a.reloadAt=0;
   }
   const intent=a.bot?this.botInput(a):input;
   this.apply(a,intent,dt);
   if(this.phase!=='playing')break;
  }
 }
 private apply(a:Actor,inp:PlayerInput,dt:number){
  const w=a.walk;
  if(inp.yaw!==undefined)w.yaw=signedAngle(n(inp.yaw,w.yaw));
  if(inp.pitch!==undefined)a.pitch=clamp(n(inp.pitch,a.pitch),-1.35,1.35);
  const mx=clamp(n(inp.moveX),-1,1),mz=clamp(n(inp.moveZ),-1,1);
  // Combat intent exits sprint; an actual ongoing slide keeps its distinct lockout.
  // Semi-auto only reacts to a fresh press, with a brief grace window for transitions.
  const fireEdge=!!inp.fire&&!a.firePrev;
  if(fireEdge)a.fireBufferedUntil=this.clock+.24;
  const sprint=!!inp.sprint&&!inp.aim&&!inp.fire&&a.fireBufferedUntil<this.clock&&mz>.35;
  const duck=!!(inp.crouch||inp.slide),jump=!!inp.jump&&!a.jumpPrev;
  w.update(dt,{side:mx,forward:mz,sprint,crouch:duck,jump});
  a.sprinting=w.motion==='Sprint';a.aiming=!!inp.aim&&!a.sprinting&&w.motion!=='Slide';
  if(jump&&w.jumped)this.emit({type:'jump',actorId:a.id,position:pof(w)});
  if(w.landed)this.emit({type:'land',actorId:a.id,position:pof(w)});
  if(w.slide>0&&!a.wasSlide)this.emit({type:'slide',actorId:a.id,position:pof(w)});
  if(inp.switchEquipment&&!a.switchPrev){
   a.eq=a.eq==='primary'?'secondary':'primary';a.reloadAt=0;a.readyAt=Math.max(a.readyAt,this.clock+.23);
   this.emit({type:'switch',actorId:a.id,equipment:a.eq,equipmentId:a.loadout[a.eq]});
  }
  if(inp.inspect&&!a.inspectPrev)this.emit({type:'inspect',actorId:a.id,equipment:a.eq,equipmentId:a.loadout[a.eq]});
  if(inp.reload&&!a.reloadPrev)this.reload(a);
  const weapon=equippedRules(a.loadout,a.eq);
  const fireRequested=a.fireBufferedUntil>=this.clock||(!!inp.fire&&weapon.automatic);
  if(fireRequested&&!a.sprinting&&w.motion!=='Slide'&&this.shoot(a))a.fireBufferedUntil=0;
  a.switchPrev=!!inp.switchEquipment;a.reloadPrev=!!inp.reload;a.jumpPrev=!!inp.jump;
  a.firePrev=!!inp.fire;a.inspectPrev=!!inp.inspect;a.wasSlide=w.slide>0;
 }
 private reload(a:Actor){
  const w=equippedRules(a.loadout,a.eq),kit=a.kit[a.eq];
  if(a.reloadAt||kit.ammo>=w.magazine||kit.reserve<1)return;
  a.reloadAt=this.clock+w.reload;
  this.emit({type:'reload',actorId:a.id,equipment:a.eq,equipmentId:a.loadout[a.eq],position:pof(a.walk)});
 }
 private shoot(a:Actor){
  if(a.readyAt>this.clock||a.reloadAt||a.health<=0)return false;
  const weapon=equippedRules(a.loadout,a.eq),kit=a.kit[a.eq];
  if(kit.ammo<1){this.reload(a);return true;}
  // A respawn shield protects arrival, not an invulnerable attack.
  a.safeUntil=Math.min(a.safeUntil,this.clock);
  kit.ammo--; a.readyAt=this.clock+weapon.interval+(a.bot?BOT_PROFILES[this.config.difficulty].shotDelay:0);
  const move=Math.hypot(a.walk.vx,a.walk.vz);
  const spread=(a.aiming?weapon.aimSpread:weapon.spread)*(1+.045*move)+(a.bot?BOT_PROFILES[this.config.difficulty].error:0);
  const yaw=a.walk.yaw+spread*(this.rand()+this.rand()-1);
  const pitch=a.pitch+spread*(this.rand()+this.rand()-1);
  const cos=Math.cos(pitch),dir:Vec3=[Math.sin(yaw)*cos,-Math.sin(pitch),Math.cos(yaw)*cos];
  const eye=this.eye(a);let max:number=weapon.maxRange, victim:Actor|undefined;
  for(const b of this.arena.solid)max=Math.min(max,rayBox(eye,dir,b,max));
  for(const b of this.participants){
   if(b===a||b.health<=0)continue;
   const dist=rayBox(eye,dir,bodyBox(pof(b.walk),b.walk.height),max);
   if(dist<max){max=dist;victim=b;}
  }
  const end:Vec3=[eye[0]+dir[0]*max,eye[1]+dir[1]*max,eye[2]+dir[2]*max];
  this.emit({type:'fire',actorId:a.id,equipment:a.eq,equipmentId:a.loadout[a.eq],position:eye,end});
  if(!victim||!this.foes(a,victim)||victim.safeUntil>this.clock)return true;
  const hit=victim;
  hit.health=Math.max(0,hit.health-weapon.damage);
  this.emit({type:'hit',actorId:a.id,targetId:hit.id,equipment:a.eq,equipmentId:a.loadout[a.eq],position:end,amount:weapon.damage});
  if(hit.health>0)return true;
  hit.deadUntil=this.clock+2.6;hit.reloadAt=0;hit.deaths++;a.kills++;this.scores[a.team]++;
  this.emit({type:'elimination',actorId:a.id,targetId:hit.id,equipment:a.eq,equipmentId:a.loadout[a.eq],position:pof(hit.walk)});
  if(!hit.bot){
   for(const action of discrete)if(action!=='fire'&&(this.control[action]||this.pending[action]))this.respawnLocks.add(action);
   this.control=emptyInput;this.pending={};
  }
  if((this.config.mode==='tdm'?this.scores[a.team]:a.kills)>=this.config.scoreLimit)this.end('score',a);
  return true;
 }
 private botInput(a:Actor):PlayerInput{
  const b=a.brain!,p=BOT_PROFILES[this.config.difficulty],now=this.clock,here=pof(a.walk),eye=this.eye(a);
  if(now>=b.nextSense){
   b.nextSense=now+p.sensor+this.rand()*.06;
   // Opponents are acquired only in line-of-sight and a forward perception cone.
   const target=this.participants.filter(q=>{
    if(q.health<=0||q.safeUntil>now||!this.foes(a,q))return false;
    const pos=this.body(q),d=len(eye,pos),yaw=Math.atan2(pos[0]-eye[0],pos[2]-eye[2]);
    return d<p.awareness&&(d<3.4||Math.abs(signedAngle(yaw-a.walk.yaw))<p.cone)&&clearRay(this.arena,eye,pos);
   }).sort((q,r)=>len(eye,this.body(q))-len(eye,this.body(r)))[0];
   if(target){
    if(b.target!==target.id||now-b.seenAt>.58){b.reactUntil=now+p.reaction*(.82+.36*this.rand());b.coolFocus=now+(this.rand()<p.mistakes?.55:0);}
    b.target=target.id;b.seen=this.body(target);b.seenAt=now;
   }else if(now-b.seenAt>p.retention){b.target=null;b.seen=null;}
  }
  const isSeen=!!(b.target&&b.seen&&now-b.seenAt<p.sensor+.09),ready=now>=b.reactUntil;
  const reload=a.kit[a.eq].ammo===0||(a.kit[a.eq].ammo<Math.ceil(equippedRules(a.loadout,a.eq).magazine*.25)&&!isSeen);
  if(isSeen&&b.seen){
   const delta:Vec3=[b.seen[0]-eye[0],b.seen[1]-eye[1],b.seen[2]-eye[2]];
   const targetYaw=Math.atan2(delta[0],delta[2]), targetPitch=-Math.atan2(delta[1],Math.hypot(delta[0],delta[2]));
   if(now>b.sideAt){b.sideAt=now+.29+this.rand()*.83;b.side=this.rand()<.5?-1:1;}
   const yaw=turn(a.walk.yaw,targetYaw,p.aimSpeed*FIXED_STEP), pitch=a.pitch+clamp(targetPitch-a.pitch,-p.aimSpeed*FIXED_STEP,p.aimSpeed*FIXED_STEP);
   const d=Math.hypot(delta[0],delta[2]);
   const target=this.participants.find(x=>x.id===b.target);
   const fire=ready&&!!target&&target.health>0&&target.safeUntil<=now&&now>=b.coolFocus&&now>b.nextAttack
    &&Math.abs(signedAngle(targetYaw-yaw))<.095&&Math.abs(targetPitch-pitch)<.14
    &&!a.firePrev&&clearRay(this.arena,eye,this.body(target));
   if(fire)b.nextAttack=now+(this.rand()<p.mistakes?.28:.024);
   return {yaw,pitch,aim:ready&&d>5,fire,reload,switchEquipment:a.kit[a.eq].ammo===0&&a.kit[a.eq].reserve===0,
    moveX:b.side*p.strafe,moveZ:d>12?.55*p.movement:d<3?-.5*p.movement:.08};
  }
  if(now>=b.nextPlan||!b.goal){
   b.nextPlan=now+.72+this.rand()*.86;
   if(!b.goal||flatLen(here,b.goal)<2.5||b.stalled>.60||b.route.length===0){
    if(b.seen&&now-b.seenAt<p.retention){
      const seen=b.seen;b.goal=this.nav.points.filter(x=>len(x,seen)<6).sort((x,y)=>flatLen(x,seen)-flatLen(y,seen))[0]??null;
    }else {
      const [x0,x1,z0,z1]=this.arena.bounds;
      const mid=(z0+z1)*.5, laneX=x0+(b.lane+1)*(x1-x0)/4;
      const pool=this.nav.points.filter(q=>Math.abs(q[0]-laneX)<5.0&&Math.abs(q[2]-mid)<(z1-z0)*.33&&flatLen(here,q)>3);
      const choices=pool.length?pool:this.nav.points.filter(q=>flatLen(here,q)>3);
      b.goal=choices[Math.floor(this.rand()*choices.length)]??null;
    }
   }
   b.route=b.goal?this.nav.path(here,b.goal):[];
  }
  while(b.route[0]&&flatLen(here,b.route[0])<.47&&Math.abs(here[1]-b.route[0][1])<.7)b.route.shift();
  if(flatLen(here,b.last)<.012)b.stalled+=FIXED_STEP;else b.stalled=0;
  b.last=here;
  if(b.stalled>.86){b.goal=null;b.nextPlan=0;}
  const to=b.route[0];
  const yaw=to?turn(a.walk.yaw,Math.atan2(to[0]-here[0],to[2]-here[2]),p.aimSpeed*FIXED_STEP):signedAngle(a.walk.yaw+(b.side*.42*FIXED_STEP));
  const alignment=to?Math.cos(signedAngle(Math.atan2(to[0]-here[0],to[2]-here[2])-yaw)):0;
  return {yaw,pitch:turn(a.pitch,0,p.aimSpeed*FIXED_STEP),moveZ:to?p.movement*clamp((alignment-.08)/.92,0,1)*clamp(flatLen(here,to)/1.0,.30,1):0,reload,
    sprint:p.sprint&&!!to&&alignment>.92&&flatLen(here,to)>3.1&&b.stalled<.3};
 }
 private end(reason:'score'|'time',who?:Actor){
  if(this.phase==='complete')return;
  this.phase='complete';this.reason=reason;
  if(this.config.mode==='tdm'){
   this.winner=who?.team??(this.scores.blue===this.scores.red?'draw':this.scores.blue>this.scores.red?'blue':'red');
  }else{
   const top=[...this.participants].sort((a,b)=>b.kills-a.kills);
   this.winner=who?.id??(top[0].kills===top[1]?.kills?'draw':top[0].id);
  }
  this.emit({type:'match-end',actorId:who?.id??PLAYER_ID,reason});
 }
 /** Crosshair query in the offline view: same collision volume minus random spread. */
 tracePlayer():{targetId?:string;position:Vec3}|undefined{
  const p=this.participants[0];if(!p||p.health<=0||this.phase!=='playing')return undefined;
  const a=p.walk.yaw,b=p.pitch,c=Math.cos(b),eye=this.eye(p),dir:Vec3=[Math.sin(a)*c,-Math.sin(b),Math.cos(a)*c];
  let max:number=equippedRules(p.loadout,p.eq).maxRange,targetId:string|undefined;
  for(const x of this.arena.solid)max=Math.min(max,rayBox(eye,dir,x,max));
  for(const x of this.participants){
   if(x===p||x.health<=0)continue;
   const d=rayBox(eye,dir,bodyBox(pof(x.walk),x.walk.height),max);
   if(d<max){max=d;targetId=x.id;}
  }
  return {targetId,position:[eye[0]+dir[0]*max,eye[1]+dir[1]*max,eye[2]+dir[2]*max]};
 }
 private publicActor(a:Actor):ActorView{
  const k=a.kit[a.eq];
  return {id:a.id,name:a.name,bot:a.bot,team:a.team,teamIndicator:this.config.mode==='tdm'?a.team:null,operator:a.operator,position:pof(a.walk),yaw:a.walk.yaw,pitch:a.pitch,
    height:a.walk.height,speed:Math.hypot(a.walk.vx,a.walk.vz),motion:a.walk.motion,grounded:a.walk.grounded,aiming:a.aiming,health:a.health,alive:a.health>0,
    respawnIn:a.health<=0?Math.max(0,a.deadUntil-this.clock):0,protected:a.safeUntil>this.clock,kills:a.kills,deaths:a.deaths,
    equipment:a.eq,equipmentId:a.loadout[a.eq],loadout:{...a.loadout},ammo:k.ammo,reserve:k.reserve,reloadIn:a.reloadAt?Math.max(0,a.reloadAt-this.clock):0};
 }
 view():MatchView{
  const actors=this.participants.map(a=>this.publicActor(a));
  const standings=actors.map(({id,name,bot,teamIndicator,kills,deaths})=>({id,name,bot,teamIndicator,kills,deaths}))
    .sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths||(a.id<b.id?-1:a.id>b.id?1:0));
  return {config:{...this.config},profile:{...this.profile},seed:this.seed,tick:this._tick,phase:this.phase,elapsed:this.clock,timeLeft:Math.max(0,this.config.duration-this.clock),
    winner:this.winner,reason:this.reason,player:actors[0],actors,standings,scores:{...this.scores},
    teamScores:this.config.mode==='tdm'?{...this.scores}:null,
    events:this.log.map(e=>({...e,position:e.position?copy(e.position):undefined,end:e.end?copy(e.end):undefined}))};
 }
}
export {MatchSimulation as Match};

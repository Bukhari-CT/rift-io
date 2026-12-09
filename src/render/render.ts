import {Animation,AnimationGroup,AssetContainer,Color3,Color4,DirectionalLight,Engine,FreeCamera,HemisphericLight,MeshBuilder,PointLight,Quaternion,Scene,ShadowGenerator,TransformNode,Vector3,type AbstractMesh,type LinesMesh} from '@babylonjs/core';
import {ViewRig,glb,loadEquipmentVisual,type Slot,type EquipmentSource,type Indicator} from './rig';
import {applyOperatorAppearance,normalizeOperator,createAppearancePool,type AppearancePool} from '../characters/operator';
import {applyArenaArt} from './arenaArt';
import type {MatchSimulation} from '../sim/sim';
type View=ReturnType<MatchSimulation['view']>;
type Pilot=View['actors'][number];
export type RenderQuality='low'|'medium'|'high';
export type FieldLevel={
 id:string;
 /** Local same-origin GLB path relative to the app's asset base. */
 model:string;
 /** Show the optional non-color team identification symbols. */
 symbols?:boolean;
 lighting?:(scene:Scene,sun:DirectionalLight,ambient:HemisphericLight)=>void;
};
export const DUST_LEVEL:Readonly<FieldLevel>={id:'dust',model:'maps/dust/arena.glb'};
function metroLight(scene:Scene,sun:DirectionalLight,ambient:HemisphericLight){
 scene.clearColor=Color4.FromHexString('#BBD4E8FF');
 scene.fogMode=Scene.FOGMODE_EXP;scene.fogDensity=.0051;scene.fogColor=hex('#B9CEDA');
 scene.imageProcessingConfiguration.exposure=1.04;scene.imageProcessingConfiguration.contrast=1.18;
 sun.position.set(-30,36,-25);sun.direction.set(.43,-.85,.32);sun.diffuse=hex('#FFF4E6');sun.intensity=1.75;
 sun.shadowFrustumSize=74;sun.shadowMaxZ=115;
 ambient.direction.set(0,1,.14);ambient.diffuse=hex('#E1F1FF');ambient.groundColor=hex('#827767');ambient.intensity=.91;
}
function stationLight(scene:Scene,sun:DirectionalLight,ambient:HemisphericLight){
 scene.clearColor=Color4.FromHexString('#242B3BFF');scene.fogMode=Scene.FOGMODE_EXP;scene.fogDensity=.0065;scene.fogColor=hex('#343E54');
 scene.imageProcessingConfiguration.exposure=1.17;scene.imageProcessingConfiguration.contrast=1.13;
 sun.position.set(0,12,-5);sun.direction.set(.08,-.93,.38);sun.diffuse=hex('#DAF3FF');sun.intensity=1.38;
 ambient.direction.set(0,1,.08);ambient.diffuse=hex('#D9E9FF');ambient.groundColor=hex('#74676A');ambient.intensity=1.19;
}

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z), hex=(s:string)=>Color3.FromHexString(s);
type PoseKey=[number,number[]];
type MotionJSON={clips:Record<string,{source:string;fps:number;frames:number;seconds:number;channels:[string,'rotationQuaternion'|'position',PoseKey[]][]}>};
type GroupState={now?:AnimationGroup;out?:AnimationGroup;blend:number};
type Hold={root:TransformNode;active:Slot;mounts:Record<Slot,TransformNode>;triangles:Record<Slot,number>;wrist?:TransformNode;other?:TransformNode;end:Vector3;};
type Model={node:TransformNode;groups:AnimationGroup[];lower:Map<string,AnimationGroup>;upper:Map<string,AnimationGroup>;
 locomotion:GroupState;action:GroupState;refTeam:Indicator;operator:string;meshes:AbstractMesh[];count:number;hold:Hold;
 event:string;until:number;actionName:string;deadAt:number;alive:boolean;slot:Slot};
const upperbone=(name:string)=>/^(?:Spine|Neck|Head|(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand))/.test(name.split(':').at(-1)??name);
const cleanClip=(name:string)=>name.toLowerCase().replace(/^.*cal_/,'').replace(/^.*qa\d+_/,'');
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
function setGroup(s:GroupState,next:AnimationGroup|undefined,repeat:boolean,dt:number,rate=11,speed=1){
 if(next!==s.now){
  s.out?.stop();s.out=s.now;s.now=next;s.blend=0;
  if(next){
   next.start(repeat,speed,next.from,next.to);
   next.setWeightForAllAnimatables(s.out?0:1);
  }
 }
 if(s.out){
  s.blend=Math.min(1,s.blend+dt*rate);const t=s.blend*s.blend*(3-2*s.blend);
  s.out.setWeightForAllAnimatables(1-t);s.now?.setWeightForAllAnimatables(t);
  if(s.blend>=1){s.out.stop();s.out=undefined;}
 }
}
export class FieldRenderer{
 engine:Engine;scene:Scene;camera:FreeCamera;rig:ViewRig;shadow:ShadowGenerator;lighting:DirectionalLight;
 bodyPack!:AssetContainer;bots=new Map<string,Model>();
 private equipmentPacks!:Record<Slot,AssetContainer>;private actorMotion:MotionJSON={clips:{}};private eventCursor=0;
 readonly quality:RenderQuality;readonly fast:boolean;readonly level:FieldLevel;
 private readonly appearance:AppearancePool;
 private readonly worldSources=new Map<Slot,Omit<EquipmentSource,'pack'>>();
 private gameMode:'ffa'|'tdm'='tdm';
 private teamSymbols=true;

 private poseMounts: {model:Model;actor:Pilot}[]=[];private mountClock=0;private resizeObserver?:ResizeObserver;

 private tracer: {mesh:LinesMesh;left:number}[]=[];private index=0;private aim=0;private camY=0;
 private p3d=0;private lastFoot=0;private aliveVisual=true;private shadowEnabled=false;draws=0;
 frames:number[]=[];collect=false;lastMotion='Idle';lastGround=true;
 constructor(readonly canvas:HTMLCanvasElement,readonly prefix:string, quality:RenderQuality|boolean,level:FieldLevel=DUST_LEVEL){
  this.quality=typeof quality==='boolean'?(quality?'low':'high'):quality;
  this.fast=this.quality==='low';this.level=level;this.teamSymbols=level.symbols!==false;
  const fast=this.fast;
  this.engine=new Engine(canvas,true,{alpha:false,stencil:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});

  const scene=this.scene=new Scene(this.engine);scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;scene.clearColor=Color4.FromHexString('#BCC3B2FF');
  scene.fogMode=Scene.FOGMODE_EXP;scene.fogDensity=.0038;scene.fogColor=hex('#C4C3AD');
  scene.imageProcessingConfiguration.exposure=1.08;scene.imageProcessingConfiguration.contrast=1.17;
  const camera=this.camera=new FreeCamera('RIFT arena camera',v(0,1.67,-14),scene);camera.inputs.clear();camera.minZ=.022;camera.maxZ=190;scene.activeCamera=camera;
  const sun=this.lighting=new DirectionalLight('RIFT arena key light',v(.45,-.72,-.53),scene);sun.position.set(-22,28,19);sun.diffuse=hex('#FFE1AC');sun.intensity=2.34;
  sun.shadowMinZ=1;sun.shadowMaxZ=105;sun.shadowFrustumSize=60;
  const ambient=new HemisphericLight('RIFT arena fill',v(.13,1,-.2),scene);ambient.groundColor=hex('#A67556');ambient.diffuse=hex('#DFEAFA');ambient.intensity=.84;
  this.shadow=new ShadowGenerator(this.quality==='high'?1536:768,sun);this.shadow.usePercentageCloserFiltering=true;this.shadow.darkness=.35;this.shadow.bias=.0011;this.shadow.normalBias=.017;this.shadow.frustumEdgeFalloff=.24;
  if(level.id==='station')stationLight(scene,sun,ambient);
  else if(level.id==='metro')metroLight(scene,sun,ambient);
  level.lighting?.(scene,sun,ambient);
  this.appearance=createAppearancePool(scene);
  this.rig=new ViewRig(scene,camera);this.rig.visible(false);
  scene.onAfterAnimationsObservable.add(()=>{for(const entry of this.poseMounts)this.wristPlacement(entry.model,entry.actor,this.mountClock);});
  const resize=()=>this.engine.resize();this.resizeObserver=new ResizeObserver(resize);this.resizeObserver.observe(canvas);
  this.setQuality();
 }
 private setQuality(){
  const renderDpr=this.quality==='low'?0.82:this.quality==='medium'?1.08:1.45;
  this.shadowEnabled=this.quality!=='low';this.lighting.shadowEnabled=this.shadowEnabled;
  this.engine.setHardwareScalingLevel(Math.max(this.quality==='low'?1.25:1,devicePixelRatio/renderDpr));
 }
 get equipmentVisuals():{ready:boolean;firstPerson:Partial<Record<Slot,Omit<EquipmentSource,'pack'>>>;world:Partial<Record<Slot,Omit<EquipmentSource,'pack'>>>}{
  const ready=(['primary','secondary'] as const).every(slot=>this.rig.sources.get(slot)?.fallback===false&&this.worldSources.get(slot)?.fallback===false);
  return {ready,firstPerson:Object.fromEntries(this.rig.sources),world:Object.fromEntries(this.worldSources)};
 }

 async load(){
  const assetPath=this.quality==='high'?'characters/recon.glb':'characters/recon-lod40.glb';
  const [arena,body,primary,secondary,motion]=await Promise.all([
   glb(this.scene,this.prefix+this.level.model),
   glb(this.scene,this.prefix+assetPath).catch(e=>{if(this.quality==='high')throw e;return glb(this.scene,this.prefix+'characters/recon.glb');}),
   loadEquipmentVisual(this.scene,this.prefix,'primary','world'),
   loadEquipmentVisual(this.scene,this.prefix,'secondary','world'),
   fetch(this.prefix+'characters/actor-motion.json').then(r=>{if(!r.ok)throw Error('Missing RECON action overlays');return r.json() as Promise<MotionJSON>;}),
   this.rig.load(this.prefix)
  ]);
  this.bodyPack=body;this.equipmentPacks={primary:primary.pack,secondary:secondary.pack};this.actorMotion=motion;arena.addAllToScene();
  for(const [slot,item] of [['primary',primary],['secondary',secondary]] as const)this.worldSources.set(slot,{path:item.path,fallback:item.fallback});

  for(const m of arena.meshes){if(m.getTotalVertices()===0)continue;m.receiveShadows=this.shadowEnabled;if(this.shadowEnabled&&(this.level.id!=='metro'||!m.name.includes('surfaces')))this.shadow.addShadowCaster(m);m.freezeWorldMatrix();}
  const structures=arena.meshes.filter(m=>m.getTotalVertices()>0);
  if(this.level.id==='dust')applyArenaArt(this.scene,this.fast,structures);
  else if(this.level.id==='station'){
   const zones=[
    {name:'Reactor overhead',position:v(0,4.7,0),tone:'#81DBFF',range:9.2,power:9.6},
    {name:'West service practical',position:v(-9,3.5,-6),tone:'#FFB48D',range:7.3,power:7.2},
    {name:'East service practical',position:v(9,3.5,6),tone:'#FFCA92',range:7.3,power:7.2}
   ];
   for(const zone of zones){
    const light=new PointLight(zone.name,zone.position,this.scene);light.diffuse=hex(zone.tone);
    light.range=zone.range;light.intensity=zone.power;light.specular=hex('#A2A6BA');light.radius=.7;
    // Restrict practicals to nearby environmental pieces; no scene-wide extra light variants for every skinned actor.
    light.includedOnlyMeshes=structures.filter(mesh=>{
     const box=mesh.getBoundingInfo().boundingBox;
     const near=v(clamp(zone.position.x,box.minimumWorld.x,box.maximumWorld.x),clamp(zone.position.y,box.minimumWorld.y,box.maximumWorld.y),clamp(zone.position.z,box.minimumWorld.z,box.maximumWorld.z));
     return Vector3.DistanceSquared(near,zone.position)<zone.range*zone.range;
    });
    if(!light.includedOnlyMeshes.length)light.setEnabled(false);
   }
  }

  for(let i=0;i<(this.fast?6:10);i++){
    const mesh=MeshBuilder.CreateLines('Fictional pulse path '+i,{points:[v(),v(0,0,1)],updatable:true},this.scene);
    mesh.color=hex('#E9E99A');mesh.alpha=.65;mesh.isPickable=false;mesh.setEnabled(false);
    this.tracer.push({mesh,left:0});
  }
 }
 reset(view:View){this.gameMode=view.config.mode;this.rig.setIndicator(this.gameMode==='ffa'?'neutral':view.player.team);this.poseMounts.length=0;for(const id of this.bots.keys())this.remove(id);this.camY=view.player.position[1]+view.player.height-.05;this.aim=0;this.lastMotion='Idle';this.lastGround=true;this.lastFoot=0;
  for(const t of this.tracer){t.left=0;t.mesh.setEnabled(false);}
  for(const a of view.actors)if(a.bot)this.add(a);
  this.eventCursor=view.events.at(-1)?.seq??0;this.aliveVisual=view.player.alive;this.rig.reset(view.player.equipment);this.rig.visible(view.player.alive);
 }
 private add(a:Pilot){
  const team=a.teamIndicator??'neutral';
  const loaded=this.bodyPack.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true}),root=new TransformNode(a.name+' actor visual',this.scene);
  for(const n of loaded.rootNodes)n.parent=root;
  const operator=normalizeOperator(a.operator);
  applyOperatorAppearance(root,operator,team,{pool:this.appearance,symbols:this.teamSymbols});
  const meshes=root.getChildMeshes().filter(m=>m.getTotalVertices()>0);
  let count=0;
  for(const m of meshes){m.isPickable=false;count+=m.getTotalIndices()/3;}
  root.scaling.setAll(.986);
  const map=new Map<string,TransformNode>();
  for(const skeleton of loaded.skeletons)for(const bone of skeleton.bones){const node=bone.getTransformNode();if(node)map.set(bone.name,node);}
  const wrist=[...map].find(([n])=>/[:_]RightHand$/.test(n))?.[1];
  const other=[...map].find(([n])=>/[:_]LeftHand$/.test(n))?.[1];
  const mounted=new TransformNode(a.id+' third-person wrist equipment',this.scene);mounted.parent=root;
  const mounts={} as Record<Slot,TransformNode>, equipTriangles={} as Record<Slot,number>;
  for(const slot of ['primary','secondary'] as const){
    const pack=this.equipmentPacks[slot].instantiateModelsToScene(n=>a.id+' '+n,false,{doNotInstantiate:true});
    const m=new TransformNode(a.id+' '+slot+' current item',this.scene);m.parent=mounted;
    for(const n of pack.rootNodes)n.parent=m;
    let total=0;
    for(const prop of m.getChildMeshes()){prop.isPickable=false;prop.receiveShadows=false;total+=prop.getTotalIndices()/3;}
    equipTriangles[slot]=total;mounts[slot]=m;m.setEnabled(slot===a.equipment);
  }
  const lower=new Map<string,AnimationGroup>(),upper=new Map<string,AnimationGroup>(), groups:AnimationGroup[]=[];
  for(const old of loaded.animationGroups){
   const name=cleanClip(old.name);const isAim=name==='aim_pose';
   // Share immutable imported animation curves, with disjoint masks so feet keep moving when arms react.
   const sub=new AnimationGroup(a.id+' '+name,this.scene);
   for(const track of old.targetedAnimations){const target=track.target as object & {name?:string};
    if(upperbone(target.name??'')===isAim)sub.addTargetedAnimation(track.animation,target);
   }
   if(sub.targetedAnimations.length){groups.push(sub);(isAim?upper:lower).set(name,sub);}else sub.dispose();
   old.dispose();
  }
  for(const [name,clip] of Object.entries(this.actorMotion.clips)){
   const group=new AnimationGroup(a.id+' '+name.toLowerCase(),this.scene);
   for(const [bone,path,keys] of clip.channels){
    const target=map.get(bone);if(!target)continue;
    const animation=new Animation(name+' '+bone,path,clip.fps,path==='position'?Animation.ANIMATIONTYPE_VECTOR3:Animation.ANIMATIONTYPE_QUATERNION,Animation.ANIMATIONLOOPMODE_CYCLE);
    animation.setKeys(keys.map(([frame,q])=>({frame,value:path==='position'?Vector3.FromArray(q):Quaternion.FromArray(q)})));
    group.addTargetedAnimation(animation,target);
   }
   groups.push(group);upper.set(name.toLowerCase(),group);
  }
  const hold:Hold={root:mounted,active:a.equipment,mounts,triangles:equipTriangles,wrist,other,end:v()};
  this.bots.set(a.id,{node:root,groups,lower,upper,locomotion:{blend:0},action:{blend:0},refTeam:team,operator,meshes,count,hold,
    event:'',until:0,actionName:'carry',deadAt:0,alive:true,slot:a.equipment});
 }
 setTeamSymbols(shown:boolean){
  if(this.teamSymbols===shown)return;
  this.teamSymbols=shown;
  for(const model of this.bots.values())applyOperatorAppearance(model.node,normalizeOperator(model.operator),model.refTeam,{pool:this.appearance,symbols:shown});
 }
 private remove(id:string){const r=this.bots.get(id);if(!r)return;for(const g of r.groups){g.stop();g.dispose();}const skeletons=new Set(r.meshes.map(m=>m.skeleton).filter(Boolean));r.node.dispose(false,false);for(const s of skeletons)s?.dispose();this.bots.delete(id);}
 get triangles(){return [...this.bots.values()].reduce((n,a)=>n+a.count+a.hold.triangles[a.hold.active],0);}
 get equippedActorCount(){return [...this.bots.values()].filter(a=>a.node.isEnabled()&&a.hold.mounts[a.hold.active].isEnabled()).length;}
 actorVisualState(){return [...this.bots.entries()].map(([id,m])=>({id,pose:m.actionName,equipment:m.hold.active,visible:m.node.isEnabled(),wristBound:Boolean(m.hold.wrist),triangles:m.hold.triangles[m.hold.active],operator:m.operator,teamIndicator:m.refTeam==='neutral'?null:m.refTeam}));}
 private consumeVisualEvents(view:View){
  for(const e of view.events){
   if(e.seq<=this.eventCursor)continue;this.eventCursor=e.seq;
   const m=this.bots.get(e.actorId),target=this.bots.get(e.targetId??'');
   if(e.type==='fire'&&m&&(m.event!=='reload'||m.until<=e.at)){m.event='fire';m.until=e.at+.18;}
   if(e.type==='reload'&&m){m.event='reload';m.until=e.at+(e.equipment==='secondary'?.96:1.35);}
   if(e.type==='switch'&&m){m.event='carry';m.until=e.at+.14;}
   if(e.type==='hit'&&target){target.event='hit';target.until=e.at+.27;}
   if(e.type==='elimination'&&target){target.event='down';target.deadAt=e.at;target.until=e.at+1.2;}
   if(e.type==='respawn'&&m){m.event='carry';m.until=e.at+.12;m.deadAt=0;}
  }
 }
 private animate(actor:Model,a:Pilot,dt:number,now:number){
  const grounded=a.grounded;
  const wantsAim= a.aiming;
  const locomotion=a.motion==='Sprint'?'sprint':a.motion==='Walk'?'walk':!grounded?'jump_air':
   a.motion==='Slide'?'crouch_walk':a.height<1.29?'crouch':'idle';
  if(!a.alive){
   setGroup(actor.locomotion,undefined,false,dt,24);
   if(actor.actionName!=='down'){
    actor.action.out?.stop();actor.action.now?.stop();actor.action={blend:0};
    const fall=actor.upper.get('down');if(fall){fall.start(false,2.12,fall.from,fall.to);fall.setWeightForAllAnimatables(1);}
    actor.action.now=fall;actor.actionName='down';
   }
   return;
  }
  setGroup(actor.locomotion,actor.lower.get(locomotion)??actor.lower.get('idle'),true,dt,12,locomotion==='walk'?clamp(a.speed/2.65,.62,1.45):1);
  let current=actor.until>now?actor.event:'';
  if(current==='reload'&&a.reloadIn<=0)current='';
  if(!current&&a.reloadIn>0) current='reload';
  if(current==='fire'&&actor.actionName==='fire'&&!actor.action.now?.isPlaying)current='';
  if(!current)current=wantsAim?'aim_pose':'carry';
  const group=actor.upper.get(current)??actor.upper.get('carry');
  const loop=current==='carry'||current==='aim_pose';
  const speed=current==='fire'?2.45:current==='reload'?(a.equipment==='secondary'?1.73:1.24):current==='hit'?1.18:1;
  setGroup(actor.action,group,loop,dt,current==='fire'?22:current==='hit'?16:11,speed);
  actor.actionName=current;
 }
 private wristPlacement(m:Model,a:Pilot,now:number){
  const h=m.hold;
  if(a.equipment!==h.active){h.mounts[h.active].setEnabled(false);h.active=a.equipment;h.mounts[h.active].setEnabled(true);}
  const node=m.node;node.computeWorldMatrix(true);
  let local=v(-.21,1.24,.29);
  let posture=0;
  if(h.wrist){
    h.wrist.computeWorldMatrix(true);
    const inv=node.getWorldMatrix().clone().invert();
    const hand=Vector3.TransformCoordinates(h.wrist.getAbsolutePosition(),inv);
    if(hand.lengthSquared()>.015){
     local=hand.addInPlace(v(.018,.020,.026));
     if(h.other){h.other.computeWorldMatrix(true);const second=Vector3.TransformCoordinates(h.other.getAbsolutePosition(),inv);
       posture=clamp((local.y-second.y)*.32,-.16,.12);}
    }
  }
  const carry=m.actionName==='carry'?-.10:0;
  const lay=a.alive?0:.28;
  const fired=m.actionName==='fire'?Math.min(.017,Math.max(0,m.until-now)*.08):0;
  h.root.position.set(local.x,local.y,local.z-fired);
  h.root.rotation.set(clamp(a.pitch*.70+posture+carry+lay,-.69,.62),.012, m.actionName==='reload'?.18:a.alive?.015:.3);
  h.root.computeWorldMatrix(true);
  Vector3.TransformCoordinatesToRef(v(0,.060,h.active==='primary'?.38:.26),h.root.getWorldMatrix(),h.end);
 }
 trace(origin:number[],end:number[],team:string,actorId?:string){
  if(origin.length<3||end.length<3||!this.tracer.length)return;const t=this.tracer[this.index++%this.tracer.length];t.left=.051;
  const a=v(origin[0],origin[1]-.07,origin[2]),b=v(end[0],end[1],end[2]),dir=b.subtract(a);
  const source=actorId?this.bots.get(actorId):undefined;
  const start=source&&source.hold.end.lengthSquared()>.005?source.hold.end:dir.length()>.65?a.add(dir.normalize().scale(.56)):a;
  t.mesh.color=hex(this.gameMode==='ffa'?'#ECE6BA':team==='blue'?'#A6DDFD':'#FCC087');t.mesh.setEnabled(true);
  MeshBuilder.CreateLines(t.mesh.name,{points:[start,b],instance:t.mesh},this.scene);
 }
 adjust(view:View,yaw:number,pitch:number,fov:number,dt:number,reduced:boolean){
  const p=view.player;const [x,y,z]=p.position;
  this.camY+=(y+p.height-.053-this.camY)*(reduced?1:Math.min(1,dt*24));
  this.camera.position.set(x,this.camY,z);this.camera.rotation.set(pitch,yaw,0);
  this.aim+=(+(p.aiming&&p.alive)-this.aim)*(reduced?1:Math.min(1,dt*16));
  const aspect=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight);
  this.camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)/Math.max(1.20,aspect))*(1-.23*this.aim);
  if(p.alive&&!this.aliveVisual)this.rig.reset(p.equipment);
  this.aliveVisual=p.alive;this.rig.visible(p.alive);this.rig.switch(p.equipment);
  if(p.grounded&&!this.lastGround&&p.alive)this.rig.play('Land',false,.22);
  if(!p.grounded&&this.lastGround&&p.alive)this.rig.play('Jump',false,.3);
  if(p.motion==='Slide'&&this.lastMotion!=='Slide')this.rig.play('Slide',false,.46);
  this.rig.tick(dt,p.motion,p.aiming,reduced);
  this.lastMotion=p.motion;this.lastGround=p.grounded;
  this.consumeVisualEvents(view);this.mountClock=view.elapsed;this.poseMounts.length=0;
  for(const a of view.actors){
    if(!a.bot)continue;const m=this.bots.get(a.id);if(!m)continue;
    if(!a.alive&&m.alive){m.deadAt=m.deadAt||view.elapsed;}
    if(a.alive&&!m.alive){setGroup(m.action,undefined,false,1);m.actionName='carry';m.deadAt=0;}
    m.alive=a.alive;
    const visible=a.alive||view.elapsed-m.deadAt<1.08;
    m.node.setEnabled(visible);if(!visible)continue;
    m.node.position.set(...a.position);m.node.rotation.y=a.yaw;
    this.animate(m,a,dt,view.elapsed);this.poseMounts.push({model:m,actor:a});
  }
  for(const t of this.tracer){if(t.left>0){t.left-=dt;if(t.left<=0)t.mesh.setEnabled(false);}}
 }
 frame(){const s=performance.now();this.scene.render();const e=performance.now();this.draws=this.scene.getActiveMeshes().length;if(this.collect){this.frames.push(e-s);if(this.frames.length>600)this.frames.shift();}}
 get fps(){return this.engine.getFps();}
 dispose(){this.resizeObserver?.disconnect();for(const id of this.bots.keys())this.remove(id);this.bodyPack?.dispose();for(const pack of Object.values(this.equipmentPacks??{}))pack.dispose();this.scene.dispose();this.engine.dispose();}
}

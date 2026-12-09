import { Engine,Scene,ArcRotateCamera,FreeCamera,Vector3,Color3,Color4,DirectionalLight,HemisphericLight,PointLight,MeshBuilder,PBRMaterial,StandardMaterial,SceneLoader,ShadowGenerator, type AssetContainer, type AnimationGroup } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
export const MODES={
 recon:{file:'recon.glb',title:'RECON operator · Phase 0 baseline',sub:'Archived technical reference · not approved for production',code:'RIFT / RCN-01'},
 viewmodel:{file:'viewmodel-rift.glb',title:'First-person rig · Phase 0 baseline',sub:'Independent animated gloves, sleeves and fictional pulse equipment',code:'RIFT / VM-01'},
 station:{file:'rift-station-sector.glb',title:'RIFT Station · Phase 0 baseline',sub:'Modular reactor sector · representative environment',code:'RIFT / ST-01'},
} as const;
export type Mode=keyof typeof MODES;
export type Team='neutral'|'blue'|'red';
export type Angle='front'|'side'|'back'|'three';
export type Metrics={fps:number;p95:number;frame:number;samples:number;draws:number};
const ORBIT:Record<Angle,number>={front:Math.PI/2,side:0,back:-Math.PI/2,three:1.06};
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const hex=(s:string)=>Color3.FromHexString(s);
const restoreComp=document.visibilityState;
export class Lab {
 engine:Engine;scene:Scene;orbit:ArcRotateCamera;fp:FreeCamera;
 phase:Mode='recon';active?:AssetContainer;cache=new Map<Mode,Promise<AssetContainer>>();group?:AnimationGroup;
 rotating=false;playing=true;speed=1; angle:Angle='three';quality='standard';team:Team='neutral';
 selectedKit=new Map<string,boolean>();history:number[]=[];notifications?: number; frameRef=0; last=0; lastPerf=0;
 tracking: (m:Metrics)=>void=()=>{}; position:(ratio:number,seconds:number)=>void=()=>{}; baseColor?:Color3;
 key:DirectionalLight;fill:HemisphericLight;rim:PointLight;desk:ReturnType<typeof MeshBuilder.CreateCylinder>;
 metrics:Metrics={fps:0,p95:0,frame:0,samples:0,draws:0}; epoch=0;
 constructor(public canvas:HTMLCanvasElement){
  this.engine=new Engine(canvas,true,{alpha:false,stencil:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  this.scene=new Scene(this.engine);this.scene.useRightHandedSystem=true;
  this.scene.clearColor=new Color4(.050,.066,.10,1);this.scene.ambientColor=hex('#465571');
  this.scene.imageProcessingConfiguration.exposure=1.20;this.scene.imageProcessingConfiguration.contrast=1.19;
  this.orbit=new ArcRotateCamera('Inspect orbit',1.06,1.36,3.6,v(0,.93,0),this.scene);
  this.orbit.lowerBetaLimit=.20;this.orbit.upperBetaLimit=Math.PI*.485;this.orbit.wheelDeltaPercentage=.018;
  this.orbit.pinchDeltaPercentage=.012;this.orbit.panningSensibility=0;this.orbit.inertia=.67;this.orbit.fov=.70;
  this.orbit.minZ=.015;this.orbit.maxZ=150;this.orbit.attachControl(canvas,true);
  this.fp=new FreeCamera('Viewmodel test camera',v(0,0,0),this.scene);this.fp.minZ=.014;this.fp.maxZ=18;this.fp.fov=1.02;this.fp.setTarget(v(0,-.06,-1));
  this.fill=new HemisphericLight('Overcast blue soft box',v(-.24,1,.21),this.scene);this.fill.diffuse=hex('#dbe8ff');this.fill.groundColor=hex('#5e6381');this.fill.intensity=1.65;
  this.key=new DirectionalLight('Warm key',v(-.48,-.60,-.57),this.scene);this.key.diffuse=hex('#fff3e4');this.key.intensity=1.92;
  this.rim=new PointLight('Cold edge light',v(2.1,2.05,-1.22),this.scene);this.rim.diffuse=hex('#61caff');this.rim.intensity=12;this.rim.range=9;
  this.desk=MeshBuilder.CreateCylinder('Inspection stage', {diameter:1.77,height:.045,tessellation:96},this.scene);this.desk.position.y=-.024;
  const m=new PBRMaterial('Slate base',this.scene);m.albedoColor=hex('#1f2a42');m.roughness=.82;m.metallic=.30;this.desk.material=m;
  this.reset();this.setQuality('standard');
  new ResizeObserver(()=>this.engine.resize()).observe(canvas.parentElement!);
  this.engine.runRenderLoop(()=>this.draw());
 }
 logSample(ms:number){
  if(!Number.isFinite(ms)||ms<3||ms>2000)return;
  this.history.push(ms);if(this.history.length>180)this.history.shift();
 }
 draw(){
  if(document.hidden||!this.active)return;
  const now=performance.now(),dt=this.engine.getDeltaTime();
  if(this.rotating&&this.phase!=='viewmodel'){this.orbit.alpha+=Math.min(dt,50)*.00064;}
  this.scene.render();this.logSample(dt);
  if(now-this.lastPerf>500){
   this.lastPerf=now;
   const p=[...this.history].sort((a,b)=>a-b);
   if(p.length){const med=p[Math.floor(p.length/2)],p95=p[Math.floor((p.length-1)*.95)];this.metrics={fps:1000/med,p95,frame:med,samples:p.length,draws:this.scene.getActiveMeshes().length};this.tracking(this.metrics);}
  }
  if(now-this.last>42&&this.group){
   this.last=now;const a=this.group.animatables[0], range=this.group.to-this.group.from, t=a?.masterFrame??this.group.from;
   this.position(range>0?Math.max(0,Math.min(1,(t-this.group.from)/range)):0,Math.max(0,(t-this.group.from)/60));
  }
 }
 getGlb(mode:Mode){
  if(!this.cache.has(mode)){
   const p=SceneLoader.LoadAssetContainerAsync(import.meta.env.BASE_URL+'lab/models/',MODES[mode].file,this.scene);
   this.cache.set(mode,p);void p.catch(()=>this.cache.delete(mode));
  }
  return this.cache.get(mode)!;
 }
 async setMode(next:Mode){
  const epoch=++this.epoch, candidate=await this.getGlb(next);if(epoch!==this.epoch)return false;
  this.group?.stop();if(this.active&&this.active!==candidate)this.active.removeAllFromScene();
  this.phase=next;this.active=candidate;this.group=undefined;this.history=[];
  candidate.addAllToScene();
  this.desk.setEnabled(next==='recon');this.scene.activeCamera=next==='viewmodel'?this.fp:this.orbit;
  if(next==='station'){this.key.intensity=.66;this.fill.intensity=.78;this.rim.position.set(1.5,3,2);this.rim.range=15;this.rim.intensity=19;}
  else if(next==='viewmodel'){this.key.intensity=2.25;this.fill.intensity=1.72;this.rim.position.set(-.6,.4,-.65);this.rim.range=4;this.rim.intensity=2.2;}
  else{this.key.intensity=1.92;this.fill.intensity=1.65;this.rim.position.set(2.1,2.05,-1.22);this.rim.range=9;this.rim.intensity=12;}
  this.reset();
  if(next==='recon'){this.setTeam(this.team);for(const [key,show] of this.selectedKit)this.equipment(key,show);}
  const idle=this.clips().find(x=>/^idle$/i.test(x))??this.clips()[0];if(idle)this.setClip(idle);
  return true;
 }
 clips(){return this.active?.animationGroups.map(g=>g.name)??[];}
 setClip(name:string){
  const target=this.active?.animationGroups.find(x=>x.name===name);if(!target)return;
  const old=this.group;const blend=old&&old!==target&&this.playing;
  this.group=target;target.stop();target.start(true,this.speed,target.from,target.to);
  if(blend){let i=0;target.setWeightForAllAnimatables(.04);const token=this.scene.onBeforeRenderObservable.add(()=>{
   if(this.group!==target){old.stop();this.scene.onBeforeRenderObservable.remove(token);return;}
   i+=this.engine.getDeltaTime();const f=Math.min(1,i/155);
   target.setWeightForAllAnimatables(Math.max(.01,f));old.setWeightForAllAnimatables(1-f);
   if(f===1){old.stop();this.scene.onBeforeRenderObservable.remove(token);}
  });}else{target.setWeightForAllAnimatables(1);if(old&&old!==target)old.stop();}
  if(!this.playing)target.pause();
 }
 playback(playing:boolean){this.playing=playing;if(playing)this.group?.restart();else this.group?.pause();}
 seek(t:number){if(!this.group)return;this.group.goToFrame(this.group.from+(this.group.to-this.group.from)*t);}
 setSpeed(speed:number){this.speed=speed;if(this.group)this.group.speedRatio=speed;}
 setTeam(team:Team){
  this.team=team;if(this.phase!=='recon'||!this.active)return;
  const m=this.active.materials.find(x=>x.name.toLowerCase().includes('recon_team_accent'));
  if(!m)return;const a='albedoColor' in m ? (m as PBRMaterial).albedoColor : (m as StandardMaterial).diffuseColor;if(!a)return;
  this.baseColor??=a.clone();a.copyFrom(team==='blue'?hex('#199fe4'):team==='red'?hex('#d03f48'):this.baseColor);
 }
 equipment(key:string,show:boolean){this.selectedKit.set(key,show);if(this.phase==='recon')for(const n of this.active?.meshes??[])if(n.name.toLowerCase().startsWith(key))n.setEnabled(show);}
 setAngle(angle:Angle){this.angle=angle;if(this.phase==='viewmodel')return;this.orbit.alpha=ORBIT[angle];this.orbit.beta=this.phase==='station'?1.12:1.34;}
 reset(){
  if(this.phase==='station'){
   this.orbit.setTarget(v(0,2.08,0));this.orbit.radius=13.9;this.orbit.alpha=.95;this.orbit.beta=1.10;this.orbit.lowerRadiusLimit=3.4;this.orbit.upperRadiusLimit=23;
  }else if(this.phase==='viewmodel'){this.fp.position.set(0,.03,.12);this.fp.setTarget(v(0,-.15,-1));this.fp.fov=1.15;}
  else{this.orbit.setTarget(v(0,.92,0));this.orbit.radius=3.6;this.orbit.alpha=ORBIT.three;this.orbit.beta=1.37;this.orbit.lowerRadiusLimit=1.65;this.orbit.upperRadiusLimit=6.7;this.angle='three';}
 }
 zoom(f:number){if(this.phase==='viewmodel')this.fp.fov=Math.max(.63,Math.min(1.35,this.fp.fov*f));else this.orbit.radius=Math.max(this.orbit.lowerRadiusLimit??1.4,Math.min(this.orbit.upperRadiusLimit??20,this.orbit.radius*f));}
 setQuality(q:string){this.quality=q;this.history=[];this.engine.setHardwareScalingLevel(q==='high'?Math.max(.72,1/devicePixelRatio):q==='low'?1.65:1);this.engine.resize();}
}

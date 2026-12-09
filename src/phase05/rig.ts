import { Color3, FreeCamera, LoadAssetContainerAsync, PBRMaterial, Scene, StandardMaterial, TransformNode, type AnimationGroup, type AssetContainer } from '@babylonjs/core';
import {GLTFLoaderAnimationStartMode} from '@babylonjs/loaders/glTF/index.js';
export type Slot='primary'|'secondary';
export type Indicator='neutral'|'blue'|'red';
export type EquipmentSource={pack:AssetContainer;path:string;fallback:boolean};
const palette={blue:'#2979FF',red:'#FF354D'};
export async function loadEquipmentVisual(scene:Scene,prefix:string,slot:Slot,layer:'first-person'|'world'):Promise<EquipmentSource>{
 const path=layer==='world'?'phase052/equipment/world-'+slot+'.glb':'phase052/equipment/'+slot+'.glb';
 const previous=(layer==='world'?'phase051':'phase05')+'/equipment/'+slot+'.glb';
 try{return {pack:await glb(scene,prefix+path),path,fallback:false};}
 catch(error){
  console.warn('RIFT new '+layer+' '+slot+' visual unavailable; loading the previous released mesh.',error);
  return {pack:await glb(scene,prefix+previous),path:previous,fallback:true};
 }
}

export async function glb(scene:Scene,path:string){
 const src=new URL(path,location.href);
 if(src.origin!==location.origin)throw Error('Game models must be hosted with this game.');
 const response=await fetch(src,{credentials:'same-origin',redirect:'error'});
 if(!response.ok)throw new Error('Missing '+path);
 const bytes=new Uint8Array(await response.arrayBuffer());
 const header=new DataView(bytes.buffer);
 if(bytes.byteLength<20||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.length||header.getUint32(16,true)!==0x4e4f534a||header.getUint32(12,true)>bytes.length-20)throw new Error('Invalid asset '+path);
 return LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb',pluginOptions:{gltf:{animationStartMode:GLTFLoaderAnimationStartMode.NONE}}});
}
type Rig={mount:TransformNode;groups:Map<string,AnimationGroup>;active?:AnimationGroup};
type Weight={start:number;weight:number;goal:number};
const motionIndex=new Set(['Idle','Walk','Sprint']);
export class ViewRig{
 readonly root:TransformNode;readonly rigs=new Map<Slot,Rig>();slot:Slot='primary';action='Idle';
 private weights=new Map<AnimationGroup,Weight>();private fade=1;private fadeRate=10;
 private until=0;private pulseEnvelope=0;private clock=0;private aimAmount=0;private aimIntent=false;
 private pendingSlot?:Slot;private commitSlotAt=0;private switchBlend=0;
 readonly sources=new Map<Slot,Omit<EquipmentSource,'pack'>>();
 private accents=new Map<PBRMaterial|StandardMaterial,{base:Color3;emissive:Color3}>();

 constructor(readonly scene:Scene,cam:FreeCamera){
  this.root=new TransformNode('RIFT first-person presentation layer',scene);this.root.parent=cam;
  scene.setRenderingAutoClearDepthStencil(2,true,true,true);
 }
 async load(prefix:string){
  const entries=await Promise.all((['primary','secondary'] as const).map(async(slot)=>{
   const {pack,path,fallback}=await loadEquipmentVisual(this.scene,prefix,slot,'first-person');pack.addAllToScene();
   this.sources.set(slot,{path,fallback});
   for(const m of pack.materials){
    if(!/^rift_vm_team_/i.test(m.name)||!(m instanceof PBRMaterial||m instanceof StandardMaterial))continue;
    const base=(m instanceof PBRMaterial?m.albedoColor:m.diffuseColor).clone();
    this.accents.set(m,{base,emissive:m.emissiveColor.clone()});
   }
   const mount=new TransformNode('Fictional equipment '+slot,this.scene);mount.parent=this.root;
   for(const n of pack.rootNodes)n.parent=mount;
   for(const m of mount.getChildMeshes()){m.renderingGroupId=2;m.alwaysSelectAsActiveMesh=true;m.receiveShadows=false;m.isPickable=false;}
   const groups=new Map<string,AnimationGroup>();
   for(const g of pack.animationGroups){const key=g.name.split(/[|:./ _-]+/).at(-1)??g.name;groups.set(key.toLowerCase(),g);g.stop();}
   mount.setEnabled(false);
   const rig={mount,groups};this.rigs.set(slot,rig);return rig;
  }));
  this.rigs.get('primary')?.mount.setEnabled(true);this.play('Idle',true);return entries;
 }
 visible(v:boolean){this.root.setEnabled(v);}
 setIndicator(team:Indicator){
  for(const [m,authored] of this.accents){
   const tint=team==='neutral'?authored.base:Color3.FromHexString(palette[team]).toLinearSpace();
   const glow=team==='neutral'?authored.emissive:tint.scale(.21);
   if(m instanceof PBRMaterial)m.albedoColor.copyFrom(tint);else m.diffuseColor.copyFrom(tint);
   m.emissiveColor.copyFrom(glow);
  }
 }

 private stopGroups(){for(const g of this.weights.keys())g.stop();this.weights.clear();}
 reset(slot:Slot='primary'){
  this.pendingSlot=undefined;this.commitSlotAt=0;this.until=0;this.pulseEnvelope=0;this.aimAmount=0;this.aimIntent=false;this.switchBlend=0;
  this.stopGroups();for(const r of this.rigs.values())r.active=undefined;
  this.slot=slot;this.rigs.forEach((r,s)=>r.mount.setEnabled(s===slot));this.play('Idle',true);
 }
 switch(to:Slot){
  if(to===this.pendingSlot||(!this.pendingSlot&&to===this.slot))return;
  if(to===this.slot){this.pendingSlot=undefined;this.commitSlotAt=0;return;}
  // Lower the outgoing visible item briefly, then raise the incoming rig from the same offset.
  this.pendingSlot=to;this.commitSlotAt=this.clock+.073;this.until=this.clock+.27;this.action='Switch';
 }
 private finishSwitch(){
  const to=this.pendingSlot;if(!to)return;
  const old=this.rigs.get(this.slot);
  this.stopGroups();if(old){old.active=undefined;old.mount.setEnabled(false);}
  this.slot=to;this.pendingSlot=undefined;
  const r=this.rigs.get(to);r?.mount.setEnabled(true);
  if(r)r.active=undefined;
  const next=r?.groups.get('switch');
  // The tail returns to the ready pose, avoiding a second visible lowering motion.
  if(next) this.begin(r!,next,'Switch',false,.22,.5,1.78);
  else this.play('Idle',true);
 }
 private begin(r:Rig,next:AnimationGroup,key:string,loop:boolean,length:number,startRatio=0,speedOverride?:number){
  if(next===r.active&&loop&&next.isPlaying)return;
  if(next===r.active) {next.stop();this.weights.delete(next);}
  const aim=key==='Aim';
  const span=next.to-next.from;
  const duration=span/Math.max(1,next.targetedAnimations[0]?.animation.framePerSecond??60);
  const start=aim?Math.max(next.from,next.to-.001):next.from+startRatio*span;
  const speed=speedOverride??(length>0&&!loop?Math.max(.65,Math.min(2.35,duration*(1-startRatio)/length)):1);
  const carried=this.weights.get(next)?.weight??0;
  const others=[...this.weights.entries()].some(([g,x])=>g!==next&&x.weight>.001);
  for(const s of this.weights.values()){s.start=s.weight;s.goal=0;}
  if(!next.isPlaying)next.start(aim||loop,speed,start,next.to);
  const seed=others?carried:1;next.setWeightForAllAnimatables(seed);
  this.weights.set(next,{start:seed,goal:1,weight:seed});
  this.fade=others?0:1;this.fadeRate=key==='Fire'?22:key==='Aim'?14:11;
  r.active=next;this.action=key;if(!loop)this.until=this.clock+length;
 }
 play(key:string,loop=false,length=0){
  const r=this.rigs.get(this.slot);if(!r)return;
  const next=r.groups.get(key.toLowerCase());
  if(!next){if(!loop)this.until=this.clock+length;this.action=key;return;}
  this.begin(r,next,key,loop,length);
 }
 pulse(){
  this.pulseEnvelope=Math.min(.034,this.pulseEnvelope+.0165);
  // Keep the authored raised aim pose stable during bursts. Hip fire can show its authored short take.
  if(!this.aimIntent&&this.action!=='Aim'&&this.action!=='Reload'&&this.action!=='Switch'&&this.action!=='Fire')
   this.play('Fire',false,.14);
 }
 tick(dt:number,motion:string,aim:boolean,reduced:boolean){
  this.clock+=dt;this.aimIntent=aim;
  this.pulseEnvelope*=Math.exp(-dt*25);
  if(this.pendingSlot&&this.clock>=this.commitSlotAt)this.finishSwitch();
  const r=this.rigs.get(this.slot),active=r?.active;
  if(!this.pendingSlot&&(this.clock>=this.until||!active?.isPlaying)){
    const step=aim?'Aim':motion==='Crouch'?'Walk':motionIndex.has(motion)?motion:'Idle';
    this.play(step,true);
  }
  if(this.fade<1){
   this.fade=Math.min(1,this.fade+dt*(reduced?Math.max(18,this.fadeRate):this.fadeRate));
   const t=this.fade*this.fade*(3-2*this.fade);
   for(const [g,s] of this.weights){
    s.weight=s.start+(s.goal-s.start)*t;
    if(this.fade>=1&&s.goal===0){g.stop();this.weights.delete(g);}else g.setWeightForAllAnimatables(s.weight);
   }
  }
  this.aimAmount+=(+aim-this.aimAmount)*(1-Math.exp(-dt*16));
  this.switchBlend+=((this.pendingSlot?1:0)-this.switchBlend)*(1-Math.exp(-dt*30));
  const phase=this.clock*(motion==='Sprint'?14:9),move=motion==='Sprint'||motion==='Walk';
  const w=(reduced?0:move?.006:.0014)*(1-this.aimAmount*.95);
  const kick=this.pulseEnvelope*(reduced?.22:1)*(1-this.aimAmount*.71);
  this.root.position.set(Math.sin(phase)*w-.022*this.aimAmount,Math.cos(phase*2)*w-.058*this.switchBlend-.034*this.aimAmount,.123*this.aimAmount-kick);
  this.root.rotation.x=-.31*kick;
 }
}

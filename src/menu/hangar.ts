import { ArcRotateCamera,Color3,Color4,DirectionalLight,Engine,HemisphericLight,Scene,TransformNode,Vector3,type AssetContainer } from '@babylonjs/core';
import { glb } from '../render/rig';
import { OperatorPreview,OPERATOR_SKINS,type OperatorTeam,type OperatorId } from '../characters/operator';
import { EQUIPMENT_CATALOG, equipmentOptions,loadProfile,saveProfile,validateUsername,type EquipmentId,type GuestProfile,type PrimaryId,type SecondaryId } from '../profile/profile';
const by=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const val=(id:string,s:string)=>{by(id).textContent=s;};
class EquipmentPreview{
 engine:Engine;scene:Scene;camera:ArcRotateCamera;root?:TransformNode;pack?:AssetContainer;stamp=0;resize:ResizeObserver;
 constructor(readonly canvas:HTMLCanvasElement,readonly prefix:string){
  this.engine=new Engine(canvas,true,{alpha:false,powerPreference:'low-power'});this.engine.setHardwareScalingLevel(Math.max(1,devicePixelRatio));
  this.scene=new Scene(this.engine);this.scene.clearColor=Color4.FromHexString('#102535FF');
  this.scene.imageProcessingConfiguration.exposure=1.23;this.scene.imageProcessingConfiguration.contrast=1.11;
  this.camera=new ArcRotateCamera('Fictional equipment inspection',-Math.PI*.57,Math.PI*.43,2.6,new Vector3(0,0,0),this.scene);
  this.camera.minZ=.025;this.camera.allowUpsideDown=false;this.camera.lowerBetaLimit=.25;this.camera.upperBetaLimit=2.9;this.camera.lowerRadiusLimit=.7;this.camera.upperRadiusLimit=3.8;this.camera.wheelDeltaPercentage=.014;this.camera.panningSensibility=0;
  this.camera.attachControl(canvas,true);
  const key=new DirectionalLight('Equipment softbox',new Vector3(-.6,-.5,.4),this.scene);key.intensity=2.2;key.diffuse=Color3.FromHexString('#D5F3FF');
  const fill=new HemisphericLight('Equipment bounce',new Vector3(0,1,0),this.scene);fill.intensity=1.2;fill.groundColor=Color3.FromHexString('#556987');
  this.resize=new ResizeObserver(()=>this.engine.resize());this.resize.observe(canvas);
  this.engine.runRenderLoop(()=>{if(!document.hidden)this.scene.render();});
 }
 reset(){this.camera.alpha=-Math.PI*.57;this.camera.beta=Math.PI*.43;this.camera.radius=2.6;}
 async select(slot:'primary'|'secondary'){
  const at=++this.stamp;
  const pack=await glb(this.scene,this.prefix+'equipment/world-'+slot+'.glb');
  if(at!==this.stamp){pack.dispose();return false;}
  this.pack?.dispose();this.root?.dispose();this.pack=pack;pack.addAllToScene();
  this.root=new TransformNode('Original fictional equipment',this.scene);
  for(const n of pack.rootNodes)n.parent=this.root;
  this.root.computeWorldMatrix(true);const box=this.root.getHierarchyBoundingVectors(true);
  const center=box.min.add(box.max).scale(.5);const s=1.72/Math.max(.01,box.max.subtract(box.min).length());
  this.root.scaling.setAll(s);this.root.position=center.scale(-s);
  this.reset();return true;
 }
 dispose(){this.stamp++;this.resize.disconnect();this.engine.stopRenderLoop();this.scene.dispose();this.engine.dispose();}
}
export class Hangar{
 private current=loadProfile();private active?:'operator'|'loadout'|'profile';private focus?:HTMLElement;
 private operator?:OperatorPreview;private weapon?:EquipmentPreview;private mark=0;private readySlot?:'primary'|'secondary';
 private picked:OperatorId=this.current.operator;private team:OperatorTeam='neutral';private item:EquipmentId=this.current.primary;
 constructor(readonly prefix:string,readonly symbols:()=>boolean){
  const op=by('operatorOptions');for(const skin of OPERATOR_SKINS){const b=document.createElement('button');b.type='button';b.textContent=skin.name;b.dataset.skin=skin.id;b.style.borderLeftColor=skin.swatch;b.style.borderLeftWidth='3px';b.onclick=()=>{this.picked=skin.id;this.updatePreview();};op.append(b);}
  const eq=by('equipmentOptions');for(const id of [...equipmentOptions('primary'),...equipmentOptions('secondary')]){const b=document.createElement('button');b.type='button';b.dataset.item=id;b.textContent=EQUIPMENT_CATALOG[id].name;b.onclick=()=>{this.item=id;void this.updateEquipment();};eq.append(b);}
  for(const b of document.querySelectorAll<HTMLButtonElement>('#operatorPanel [data-team]'))b.onclick=()=>{this.team=b.dataset.team as OperatorTeam;this.updatePreview();};
  by('operatorOpen').onclick=()=>void this.open('operator');
  by('loadoutOpen').onclick=()=>void this.open('loadout');
  by('profileOpen').onclick=()=>void this.open('profile');
  by('hangarClose').onclick=()=>this.close();
  by('equipOperator').onclick=()=>{this.save({...this.current,operator:this.picked},'opStatus','Equipped for the next match.');this.updatePreview();};
  by('equipItem').onclick=()=>{const slot=EQUIPMENT_CATALOG[this.item].slot;if(this.readySlot!==slot)return;
   const p=slot==='primary'?{...this.current,primary:this.item as PrimaryId,drawFirst:slot}:{...this.current,secondary:this.item as SecondaryId,drawFirst:slot};
   this.save(p,'kitStatus','Equipped: '+EQUIPMENT_CATALOG[this.item].name+' draws first in the next match.');};
  by('resetGearCamera').onclick=()=>this.weapon?.reset();
  by<HTMLFormElement>('nameForm').onsubmit=e=>{e.preventDefault();const n=validateUsername(by<HTMLInputElement>('username').value);if(!n.ok){val('nameStatus',n.error);return;}this.save({...this.current,username:n.value},'nameStatus','Saved. Your display name will appear in the next match.');};
  document.addEventListener('keydown',e=>{if(e.code==='Escape'&&this.active){e.preventDefault();this.close();}else if(e.code==='Tab'&&this.active){const xs=[...by('hangar').querySelectorAll<HTMLElement>('button,input,select')].filter(o=>o.offsetParent!==null&&!(o as HTMLButtonElement).disabled);const first=xs[0],last=xs.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
  this.summary();
 }
 get profile(): GuestProfile{return {...this.current};}
 private summary(){val('heroUsername',this.current.username);val('heroOperator',OPERATOR_SKINS.find(s=>s.id===this.current.operator)!.name);val('heroKit',EQUIPMENT_CATALOG[this.current.primary].name+' + '+EQUIPMENT_CATALOG[this.current.secondary].name);}
 private save(p:GuestProfile,id:string,success:string){const r=saveProfile(p);this.current=r.profile;this.summary();val(id,r.ok?success:r.error);}
 private updatePreview(){
  const s=OPERATOR_SKINS.find(x=>x.id===this.picked)!;
  val('operatorModelName',s.name);val('operatorDesc',s.description);val('selectedLabel',this.picked===this.current.operator?'EQUIPPED / PERSONAL SKIN':'PREVIEW / PERSONAL SKIN');
  for(const b of document.querySelectorAll<HTMLButtonElement>('#operatorOptions button'))b.setAttribute('aria-pressed',String(b.dataset.skin===this.picked));
  for(const b of document.querySelectorAll<HTMLButtonElement>('#operatorPanel [data-team]'))b.setAttribute('aria-pressed',String(b.dataset.team===this.team));
  this.operator?.setAppearance(this.picked,this.team,this.symbols());
 }
 private async updateEquipment(){
  const id=this.item,k=EQUIPMENT_CATALOG[id];this.readySlot=undefined;
  for(const b of document.querySelectorAll<HTMLButtonElement>('#equipmentOptions button'))b.setAttribute('aria-pressed',String(b.dataset.item===id));
  val('gearPreviewName',k.name);val('gearPreviewSlot',k.slot.toUpperCase()+' / '+k.category.toUpperCase());val('gearPreviewStatus','Loading 3D preview…');by<HTMLButtonElement>('equipItem').disabled=true;
  try{if(!this.weapon)this.weapon=new EquipmentPreview(by('equipmentCanvas'),this.prefix);if(await this.weapon.select(k.slot)&&this.active==='loadout'&&this.item===id){this.readySlot=k.slot;by<HTMLButtonElement>('equipItem').disabled=false;val('gearPreviewStatus','Drag to inspect · scroll to zoom');}}
  catch{if(this.active==='loadout'&&this.item===id)val('gearPreviewStatus','This 3D preview is unavailable.');}
 }
 async open(type:'operator'|'loadout'|'profile'){
  if(by('game').dataset.state!=='menu')return;this.close(false);this.focus=document.activeElement as HTMLElement;const attempt=++this.mark;
  this.active=type;by('hangar').hidden=false;
  for(const name of ['operator','loadout','profile'])by(name+'Panel').hidden=type!==name;
  val('hangarTitle',type==='operator'?'Customize Operator':type==='loadout'?'Loadout':'Player Profile');
  by('menu').inert=true;by('hangarClose').focus();
  if(type==='profile'){val('nameStatus','');by<HTMLInputElement>('username').value=this.current.username;by('username').focus();return;}
  if(type==='loadout'){this.item=this.current.primary;val('kitStatus','');await this.updateEquipment();return;}
  this.picked=this.current.operator;this.team='neutral';val('opStatus','');this.updatePreview();val('opLoad','Loading animated operator…');
  try{const op=new OperatorPreview(by('operatorCanvas'),this.prefix);this.operator=op;await op.load();if(attempt===this.mark){this.updatePreview();val('opLoad','Drag to rotate · scroll to zoom');}}
  catch{if(attempt===this.mark)val('opLoad','Preview unavailable. Saved operator choices still work.');}
 }
 close(restore=true){this.mark++;this.operator?.dispose();this.operator=undefined;this.weapon?.dispose();this.weapon=undefined;this.readySlot=undefined;this.active=undefined;by('menu').inert=false;by('hangar').hidden=true;if(restore)this.focus?.focus();}
}

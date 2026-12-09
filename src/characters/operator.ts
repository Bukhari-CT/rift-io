import { ArcRotateCamera, Color3, Color4, DirectionalLight, Engine, HemisphericLight, LoadAssetContainerAsync, MeshBuilder, PBRMaterial, Scene, StandardMaterial, TransformNode, Vector3, type AbstractMesh, type AssetContainer, type Material } from '@babylonjs/core';
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/index.js';

export const OPERATOR_SKINS = [
 { id:'recon', name:'RECON', description:'Graphite softshell, signature cold optics, and full mission pack.', swatch:'#617785' },
 { id:'phantom', name:'PHANTOM', description:'Mulberry-black softshell, muted optics and a compact packless silhouette.', swatch:'#625278' },
 { id:'sandstorm', name:'SANDSTORM', description:'Weathered sandstone fabric, warm graphite fittings and a desert-colored carrier.', swatch:'#bd9a6e' },
 { id:'ghostline', name:'GHOSTLINE', description:'Arctic-white shell and hard panels over a charcoal face covering, gloves and boots.', swatch:'#ccd9dc' },
 { id:'titan', name:'TITAN', description:'Gunmetal fabrics, amber industrial armor and a bright heavy carrier.', swatch:'#ac7342' },
 { id:'rogue', name:'ROGUE', description:'Olive drab cloth, dark industrial headgear and a stripped urban kit.', swatch:'#879869' },
] as const;
export type OperatorId=typeof OPERATOR_SKINS[number]['id'];
export type OperatorTeam='neutral'|'blue'|'red';
export const normalizeOperator=(value:unknown):OperatorId=>OPERATOR_SKINS.find(o=>o.id===value)?.id??'recon';
export const OPERATOR_TEAM_COLORS={blue:'#2979FF',red:'#FF354D'} as const;
type Zone='soft'|'rip'|'boot'|'armor'|'glove'|'mask'|'elbow'|'knee'|'pouch'|'helmet'|'carrier'|'visor'|'trim'|'pack';
type Palette=Record<Zone,string>&{backpack:boolean};
// sRGB labels describe approximate diffuse midpoints, not replacement color maps.
const PALETTES:Record<OperatorId,Palette>={
 recon:     {soft:'#425462',rip:'#3E4853',boot:'#293541',armor:'#3D4C5D',glove:'#344352',mask:'#1C2029',elbow:'#46515A',knee:'#4C5C64',pouch:'#424E5D',helmet:'#394653',carrier:'#374654',visor:'#386075',trim:'#557987',pack:'#374553',backpack:true},
 phantom:   {soft:'#372C46',rip:'#312738',boot:'#242335',armor:'#322B46',glove:'#2F263B',mask:'#16131E',elbow:'#41344C',knee:'#45364F',pouch:'#3E3250',helmet:'#332843',carrier:'#463553',visor:'#564E72',trim:'#705893',pack:'#312438',backpack:false},
 sandstorm: {soft:'#AC8B61',rip:'#977755',boot:'#594D3B',armor:'#766044',glove:'#514737',mask:'#292420',elbow:'#7D6A50',knee:'#8C724E',pouch:'#7A6143',helmet:'#A78A60',carrier:'#876E50',visor:'#6D6950',trim:'#BA9668',pack:'#9C8057',backpack:true},
 ghostline: {soft:'#A5B2B8',rip:'#8D9FAD',boot:'#343E49',armor:'#99A8AD',glove:'#3C4551',mask:'#181F2A',elbow:'#73808F',knee:'#9AA9AF',pouch:'#5B6A77',helmet:'#9AAEB9',carrier:'#798E9B',visor:'#427487',trim:'#678899',pack:'#8498A6',backpack:true},
 titan:     {soft:'#49515D',rip:'#404951',boot:'#2E3641',armor:'#8C5B39',glove:'#3C3838',mask:'#191F24',elbow:'#655549',knee:'#A16840',pouch:'#5A4C40',helmet:'#515761',carrier:'#7D583F',visor:'#866447',trim:'#C9854B',pack:'#606771',backpack:true},
 rogue:     {soft:'#687351',rip:'#545D45',boot:'#34382D',armor:'#4D5445',glove:'#3F4739',mask:'#1B201A',elbow:'#58614B',knee:'#626A52',pouch:'#666C50',helmet:'#464F44',carrier:'#5C6855',visor:'#576877',trim:'#879967',pack:'#4A5342',backpack:false},
};
const TARGET_MAP_MID:Partial<Record<Zone,string>>={soft:'#302F2F',rip:'#2B2B2B',boot:'#1C1C1C',armor:'#1F1F1F',glove:'#222222',mask:'#131313',elbow:'#202020',knee:'#252525',pouch:'#252525',helmet:'#181818'};
const names: [RegExp,Zone][]=[
 [/RECON_Surface_Softshell/i,'soft'],[/RECON_Surface_Ripstop/i,'rip'],[/RECON_Surface_Boots/i,'boot'],
 [/RECON_Surface_Armor/i,'armor'],[/RECON_Surface_Glove/i,'glove'],[/RECON_Surface_Balaclava/i,'mask'],
 [/RECON_Surface_Elbow/i,'elbow'],[/RECON_Surface_Knee/i,'knee'],[/Mil_Suit_R5_Puches/i,'pouch'],
 [/^rift_helmet_/i,'helmet'],[/^rift_armor_carrier_/i,'carrier'],[/^rift_visor_smoked_/i,'visor'],
 [/^rift_visor_(?:optical_edge|satin_shell)/i,'trim'],[/^rift_pack_(?:shell|inset|seam)/i,'pack'],
];
const symbol=/^IFF_Symbol_(Blue|Red)_/i;
const marker=/^rift_team_/i;
const cleanName=(s:string)=>s.replace(/^(?:Clone of |instance of )+/i,'');
type ColorMaterial=PBRMaterial|StandardMaterial;
export type AppearancePool={scene:Scene;variants:Map<string,Material>;origins:WeakMap<AbstractMesh,Material>;ids:WeakMap<Material,number>;next:number};
export function createAppearancePool(scene:Scene):AppearancePool{return {scene,variants:new Map(),origins:new WeakMap(),ids:new WeakMap(),next:1};}
const scenePools=new WeakMap<Scene,AppearancePool>();
function poolFor(scene:Scene){
 let p=scenePools.get(scene);if(!p){p=createAppearancePool(scene);scenePools.set(scene,p);}return p;
}
const tint=(s:string)=>Color3.FromHexString(s).toLinearSpace();
const isColor=(m:Material):m is ColorMaterial=>m instanceof PBRMaterial||m instanceof StandardMaterial;
function readSymbol(m:AbstractMesh){
 for(let node:typeof m.parent=m;node;node=node.parent){
  const match=symbol.exec(cleanName(node.name));if(match)return match[1].toLowerCase() as 'blue'|'red';
 }
}
function cloned(pool:AppearancePool,source:Material,suffix:string,configure:(m:ColorMaterial)=>void){
 if(!isColor(source))return source;
 let cid=pool.ids.get(source);if(cid===undefined){cid=pool.next++;pool.ids.set(source,cid);}
 const key=cid+'/'+suffix, found=pool.variants.get(key);if(found)return found;
 const m=source.clone(source.name+' · '+suffix);
 if(!m||!isColor(m))return source;
 const clonedWrappers=m.getActiveTextures();
 // Material clones must reference the exact shared immutable maps (not per-owner Texture wrappers).
 if(source instanceof PBRMaterial&&m instanceof PBRMaterial){
   m.albedoTexture=source.albedoTexture;m.bumpTexture=source.bumpTexture;
   m.metallicTexture=source.metallicTexture;m.ambientTexture=source.ambientTexture;
   m.emissiveTexture=source.emissiveTexture;m.opacityTexture=source.opacityTexture;
 }else if(source instanceof StandardMaterial&&m instanceof StandardMaterial){
   m.diffuseTexture=source.diffuseTexture;m.bumpTexture=source.bumpTexture;m.ambientTexture=source.ambientTexture;m.emissiveTexture=source.emissiveTexture;
 }
 const kept=new Set([...m.getActiveTextures(),...source.getActiveTextures()]);
 for(const t of new Set(clonedWrappers))if(!kept.has(t))t.dispose();
 configure(m);pool.variants.set(key,m);return m;
}
function applyMeshes(meshes:AbstractMesh[],skin:OperatorId,team:OperatorTeam,pool:AppearancePool,symbols:boolean){
 const palette=PALETTES[skin],teamColor=team==='neutral'?undefined:tint(OPERATOR_TEAM_COLORS[team]);
 let partCount=0,symbolCount=0,textureMaterials=0;
 for(const m of meshes){
   if(!m.getTotalVertices())continue;
   let src=pool.origins.get(m);
   if(!src&&m.material){src=m.material;pool.origins.set(m,src);}
   if(!src)continue;
   const materialName=cleanName(src.name), meshName=cleanName(m.name),mark=readSymbol(m);
   if(mark){
      const shown=symbols&&team===mark;m.setEnabled(shown);
      if(shown){m.material=cloned(pool,src,'IFF visible',p=>{p.alpha=1;});symbolCount++;}
      continue;
   }
   if(/^rift_gear_pack_/i.test(meshName))m.setEnabled(palette.backpack);
   if(marker.test(materialName)){
      const tintKey=teamColor?team:skin+' neutral';
      m.material=cloned(pool,src,tintKey,p=>{
       const c=teamColor?.clone()??tint(palette.trim);
       if(p instanceof PBRMaterial){p.albedoColor=c;p.roughness=teamColor?.58:.71;p.metallic=.07;}
       else p.diffuseColor=c.clone();
       p.emissiveColor=c.scale(teamColor?.23:.025);
      });
      partCount++;continue;
   }
   const zone=names.find(([re])=>re.test(materialName))?.[1];
   if(!zone){m.material=src;continue;}
   m.material=cloned(pool,src,skin+' '+zone,p=>{
     const desired=tint(palette[zone]);
     const median=TARGET_MAP_MID[zone];
     const map=src instanceof PBRMaterial?src.albedoTexture:src instanceof StandardMaterial?src.diffuseTexture:null;
     // All linear gains operate on the source UV/albedo. Dark originals contain complete localized
     // fabric/seam tonal detail; preserving the whole luminance range avoids making plastic swatches.
     const factor=median&&map?desired.scale(1/tint(median).g):desired;
     if(p instanceof PBRMaterial){
       p.albedoColor=factor;p.ambientTextureStrength=Math.min(.70,p.ambientTextureStrength);
       if(map){ // Maintain saturated shadows without flattening the original film.
         p.emissiveColor=desired.scale(zone==='mask'?.0025:.005);
         p.directIntensity=1.06;
       }else{
         p.roughness=zone==='visor'?.26:zone==='trim'?.48:.62;
         p.metallic=zone==='visor'?.32:zone==='pack'?.29:.14;
       }
     }else{p.diffuseColor=factor;}
   });
   if(src instanceof PBRMaterial&&src.albedoTexture)textureMaterials++;
 }
 return {partCount,symbolCount,textureMaterials,pack:palette.backpack};
}
export function applyOperatorAppearance(root:TransformNode,skin:OperatorId,team:OperatorTeam,options:{pool?:AppearancePool;symbols?:boolean;rigNodes?:ReadonlyMap<string,TransformNode>}={}){
 return applyMeshes(root.getChildMeshes(),normalizeOperator(skin),team,options.pool??poolFor(root.getScene()),options.symbols!==false);
}
export function applyOperatorSkin(meshes:AbstractMesh[],skin:OperatorId,team:OperatorTeam,scene:Scene,pool?:AppearancePool){
 return applyMeshes(meshes,normalizeOperator(skin),team,pool??poolFor(scene),true);
}
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export class OperatorPreview{
 private engine?:Engine;private scene?:Scene;private camera?:ArcRotateCamera;
 private operator?:TransformNode;private assets?:AssetContainer;private pool?:AppearancePool;
 private resize?:ResizeObserver;private observer?:IntersectionObserver;private onscreen=true;private disposed=false;
 private pending?:Promise<void>;private skin:OperatorId='recon';private team:OperatorTeam='neutral';private symbols=true;
 private angle='three';private baseR=3;private center=v(0,1,0);
 constructor(readonly canvas:HTMLCanvasElement,readonly base:string=import.meta.env.BASE_URL){}
 async load(){
  if(this.disposed)throw Error('Operator preview disposed');
  if(this.pending)return this.pending;
  const pending=this.start();
  this.pending=pending;try{await pending;}catch(error){if(this.pending===pending)this.pending=undefined;this.teardown();throw error;}
 }
 private async start(){
  const eng=this.engine=new Engine(this.canvas,true,{alpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  eng.setHardwareScalingLevel(Math.max(1,devicePixelRatio/1.33));
  const scene=this.scene=new Scene(eng);scene.useRightHandedSystem=true;
  scene.clearColor=Color4.FromHexString('#242e40ff');scene.ambientColor=Color3.FromHexString('#c1d1d9');
  scene.imageProcessingConfiguration.exposure=1.11;scene.imageProcessingConfiguration.contrast=1.06;
  const cam=this.camera=new ArcRotateCamera('Operator orbit',.96,1.46,3,v(0,1,0),scene);
  cam.fov=.73;cam.minZ=.04;cam.maxZ=40;cam.lowerBetaLimit=.35;cam.upperBetaLimit=2.4;cam.panningSensibility=0;cam.wheelDeltaPercentage=.03;
  cam.pinchDeltaPercentage=.021;cam.inertia=.68;cam.attachControl(this.canvas,true);
  const ambient=new HemisphericLight('Cool fill',v(.15,1,.26),scene);
  ambient.intensity=1.07;ambient.diffuse=Color3.FromHexString('#DFE8F4');ambient.groundColor=Color3.FromHexString('#637081');
  const key=new DirectionalLight('Frontal broad key',v(-.3,-.45,-.9),scene);key.diffuse=Color3.FromHexString('#F9EFE0');key.intensity=1.68;
  const rim=new DirectionalLight('Cyan rim',v(.6,-.36,.7),scene);rim.diffuse=Color3.FromHexString('#6EB9DC');rim.intensity=1.04;
  const accent=new DirectionalLight('Vest bounce',v(.45,-.08,-.95),scene);accent.diffuse=Color3.FromHexString('#CADFF0');accent.intensity=.34;
  const deck=MeshBuilder.CreateCylinder('Operator inspection stage',{diameter:2.4,height:.08,tessellation:72},scene);
  const mm=new StandardMaterial('Stage',scene);mm.disableLighting=true;mm.emissiveColor=Color3.FromHexString('#26374A');mm.diffuseColor=Color3.Black();mm.specularColor=Color3.Black();deck.material=mm;
  const stripe=MeshBuilder.CreateTorus('Stage ring',{diameter:2.22,thickness:.010,tessellation:72},scene);const sm=new StandardMaterial('Stage light',scene);
  sm.emissiveColor=Color3.FromHexString('#365F74');sm.diffuseColor=Color3.Black();stripe.material=sm;
  const url=new URL(this.base+'characters/recon.glb',location.href);
  if(url.origin!==location.origin)throw Error('Operator preview only loads packaged local assets');
  const res=await fetch(url,{credentials:'same-origin',redirect:'error'});if(!res.ok)throw Error('Operator GLB unavailable');
  const bin=await res.arrayBuffer();if(bin.byteLength<20||bin.byteLength>30_000_000)throw Error('Operator GLB size invalid');
  const container=await LoadAssetContainerAsync(new Uint8Array(bin),scene,{pluginExtension:'.glb',pluginOptions:{gltf:{animationStartMode:GLTFLoaderAnimationStartMode.NONE}}});
  if(this.disposed){container.dispose();return;}
  this.assets=container;
  const op=this.operator=new TransformNode('Shared RECON operator body',scene);this.pool=createAppearancePool(scene);
  container.addAllToScene();for(const node of container.rootNodes)node.parent=op;
  const lo=v(Infinity,Infinity,Infinity),hi=v(-Infinity,-Infinity,-Infinity);
  for(const mesh of op.getChildMeshes().filter(m=>m.getTotalVertices()>0&&!readSymbol(m))){
    mesh.computeWorldMatrix(true);const bounds=mesh.getBoundingInfo().boundingBox;lo.minimizeInPlace(bounds.minimumWorld);hi.maximizeInPlace(bounds.maximumWorld);
  }
  if(!Number.isFinite(lo.y))throw Error('Operator GLB has no renderable geometry');
  this.center=lo.add(hi).scale(.5);this.center.y-=.075;this.baseR=Math.max(3.23,(hi.y-lo.y)*1.63);
  deck.position.set(this.center.x,lo.y-.05,this.center.z);stripe.position.set(this.center.x,lo.y-.004,this.center.z);
  const idle=container.animationGroups.find(a=>/_idle$/i.test(a.name))??container.animationGroups[0];
  if(idle)idle.start(true,1,idle.from,idle.to);
  this.canvas.dataset.motion=idle?.name??'unavailable';
  this.setAppearance(this.skin,this.team,this.symbols);this.resetCamera();
  this.resize=new ResizeObserver(()=>eng.resize());this.resize.observe(this.canvas.parentElement??this.canvas);
  if('IntersectionObserver' in window){this.observer=new IntersectionObserver(entries=>{this.onscreen=Boolean(entries[0]?.isIntersecting);});this.observer.observe(this.canvas);}
  eng.runRenderLoop(()=>{if(this.onscreen&&!document.hidden&&this.canvas.getClientRects().length)scene.render();});
  this.canvas.dataset.operatorReady='true';
 }
 setAppearance(skin:OperatorId,team:OperatorTeam,symbols=true){
   this.skin=normalizeOperator(skin);this.team=team;this.symbols=symbols;
   if(this.operator){
    const out=applyOperatorAppearance(this.operator,this.skin,this.team,{symbols,pool:this.pool});
    this.canvas.dataset.symbols=String(out.symbolCount);this.canvas.dataset.textured=String(out.textureMaterials);this.canvas.dataset.pack=String(out.pack);
   }
   this.canvas.dataset.operator=this.skin;this.canvas.dataset.team=this.team;
 }
 setAngle(angle:'front'|'side'|'rear'|'three'){
   this.angle=angle;const cam=this.camera;
   if(cam){cam.alpha={front:Math.PI/2,side:0,rear:-Math.PI/2,three:.96}[angle];cam.beta=angle==='three'?1.43:1.53;}
 }
 zoom(scale:number){const cam=this.camera;if(cam&&Number.isFinite(scale)&&scale>0)cam.radius=Math.max(cam.lowerRadiusLimit??1,Math.min(cam.upperRadiusLimit??10,cam.radius*scale));}
 resetCamera(){
   const cam=this.camera;if(!cam)return;cam.setTarget(this.center);
   cam.lowerRadiusLimit=this.baseR*.61;cam.upperRadiusLimit=this.baseR*2;
   cam.radius=this.baseR;this.setAngle(this.angle as 'front'|'side'|'rear'|'three');
 }
 private teardown(){this.resize?.disconnect();this.observer?.disconnect();this.engine?.stopRenderLoop();this.assets?.dispose();this.engine?.dispose();this.engine=undefined;this.camera=undefined;this.scene=undefined;this.operator=undefined;this.assets=undefined;}
 dispose(){this.disposed=true;this.teardown();delete this.canvas.dataset.operatorReady;}
}

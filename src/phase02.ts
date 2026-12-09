import { AbstractMesh, ArcRotateCamera, Color3, Color4, DirectionalLight, Engine, HemisphericLight, LoadAssetContainerAsync, PBRMaterial, Scene, StandardMaterial, TransformNode, Vector3, type AnimationGroup, type AssetContainer } from '@babylonjs/core';
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/index.js';

const variants=['original','modified'] as const;
type Variant=typeof variants[number];
const angles={front:[Math.PI/2,1.57],side:[0,1.57],rear:[-Math.PI/2,1.57],three:[.80,1.45]} as const;
type Angle=keyof typeof angles;
type Team='neutral'|'blue'|'red';
const colors={blue:'#2979FF',red:'#FF354D'};
type Stats={bytes:number;triangles:number;materials:number;textures:number;joints:number;clips:number};
type Stills=Partial<Record<Angle,string>>;
type Asset={label:string;file:string;fallback?:Stills;fallbackVariants?:Partial<Record<Team,Partial<Record<'studio'|'gameplay',Stills>>>>;stats?:Stats};
const teams=['neutral','blue','red'] as const;
const lights=['neutral','gameplay'] as const;
function parseStills(f:unknown):Stills{
 if(!rec(f))throw Error('Invalid stills.');
 const out:Stills={};
 for(const k of Object.keys(angles) as Angle[]){if(f[k]===undefined)continue;if(!file(f[k],/\.(?:jpg|jpeg|png|webp)$/i))throw Error('Invalid still.');out[k]=f[k];}
 return out;
}
type Manifest={version:1;original?:Asset;modified?:Asset;gear?:{label:string;nodes:string[]}[]};
type Live={pack:AssetContainer;stats:Stats;center:Vector3;size:number;restore:()=>void};
type Material=PBRMaterial|StandardMaterial;
const count=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const clean=(x:unknown,n=160):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n;
const rec=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const file=(x:unknown,extension:RegExp):x is string=>clean(x)&&/^lab\/phase0[12]\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.[a-z0-9]+$/i.test(x)&&extension.test(x);
const keys: (keyof Stats)[]=['bytes','triangles','materials','textures','joints','clips'];
export function parsePhase02(x:unknown):Manifest{
 if(!rec(x)||x.version!==1)throw Error('Unsupported Phase 0.2 manifest.');
 const out:Manifest={version:1};
 for(const v of variants){
  const a=x[v];if(a===undefined)continue;
  if(!rec(a)||!clean(a.label,80)||!file(a.file,/\.glb$/i))throw Error('Invalid model record.');
  const asset:Asset={label:a.label,file:a.file};
  if(a.stats!==undefined){const s=a.stats;if(!rec(s)||!keys.every(k=>count(s[k])))throw Error('Invalid model statistics.');asset.stats=Object.fromEntries(keys.map(k=>[k,s[k]])) as Stats;}
  if(a.fallback!==undefined)asset.fallback=parseStills(a.fallback);
  if(a.fallbackVariants!==undefined){
   if(!rec(a.fallbackVariants))throw Error('Invalid fallback variants.');
   asset.fallbackVariants={};
   for(const team of teams){
    const cfg=a.fallbackVariants[team];if(cfg===undefined)continue;
    if(!rec(cfg))throw Error('Invalid fallback variant.');
    const valid:NonNullable<Asset['fallbackVariants']>[Team]={};
    for(const light of ['studio','gameplay'] as const)if(cfg[light]!==undefined)valid[light]=parseStills(cfg[light]);
    asset.fallbackVariants[team]=valid;
   }
  }
  out[v]=asset;
 }
 if(x.gear!==undefined){
  if(!Array.isArray(x.gear)||x.gear.length>8)throw Error('Invalid equipment record.');
  const used=new Set<string>();
  out.gear=x.gear.map(g=>{
   if(!rec(g)||!clean(g.label,48)||!Array.isArray(g.nodes)||!g.nodes.length||g.nodes.length>16)throw Error('Invalid equipment group.');
   const nodes=g.nodes.map((n:unknown)=>{if(!clean(n)||used.has(n))throw Error('Equipment node name reused.');used.add(n);return n;});
   return {label:g.label,nodes};
  });
 }
 return out;
}
export function glbInventory(raw:ArrayBuffer){
 const d=new DataView(raw);
 if(raw.byteLength<20||raw.byteLength>60_000_000||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||
   d.getUint32(8,true)!==raw.byteLength||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(12,true)>raw.byteLength-20)throw Error('Invalid model binary.');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,d.getUint32(12,true))));
 if([...(doc.images??[]),...(doc.buffers??[])].some(part=>part.uri)||
  (doc.extensionsUsed??[]).some((s:string)=>['KHR_draco_mesh_compression','KHR_texture_basisu','EXT_meshopt_compression','KHR_audio','MSFT_audio_emitter','KHR_interactivity'].includes(s)))throw Error('Model uses external resources or unsupported extensions.');
 let triangles=0;
 for(const node of doc.nodes??[]){
  if(node.mesh===undefined)continue;
  for(const p of doc.meshes[node.mesh].primitives){
   const n=doc.accessors[p.indices??p.attributes.POSITION].count,m=p.mode??4;
   triangles+=m===4?Math.floor(n/3):m===5||m===6?Math.max(n-2,0):0;
  }
 }
 return {bytes:raw.byteLength,triangles,materials:doc.materials?.length??0,textures:doc.textures?.length??0,
         joints:(doc.skins??[]).reduce((a:number,s:{joints:number[]})=>a+s.joints.length,0),clips:doc.animations?.length??0};
}
const req=(base:string,path:string)=>{
 const url=new URL(base+path,location.href);if(url.origin!==location.origin)throw Error('Review assets must be local.');
 return fetch(url,{redirect:'error',credentials:'same-origin'});
};
export async function mountPhase02(root:HTMLElement,base:string){
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const $=(id:string)=>q('#p2'+id);
 const note=(message:string)=>{$('Status').textContent=message;};
 const state=(name:string)=>{root.dataset.phase02State=name;};
 state('checking');
 const show=(id:string,yes:boolean)=>{$(id).hidden=!yes;};
 let manifest:Manifest={version:1,modified:{label:'Modified RECON',file:'lab/phase02/recon.glb'}};
 try{
  const r=await req(base,'lab/phase02/review.json');
  if(r.ok&&r.headers.get('content-type')?.includes('json')){const raw=await r.text();if(raw.length>30_000)throw Error();manifest=parsePhase02(JSON.parse(raw));}
 }catch{state('unavailable');note('Phase 0.2 manifest unavailable or invalid. No review evidence loaded.');return;}
 const canvas=q<HTMLCanvasElement>('#p2View'),still=q<HTMLImageElement>('#p2Still');
 let engine:Engine|undefined, scene:Scene, cam:ArcRotateCamera, hemi:HemisphericLight,key:DirectionalLight,rim:DirectionalLight;
 let open=false, visible=false, rotation=false, generation=0, selected:Variant=manifest.modified?'modified':'original';
 let team:Team='neutral', angle:Angle='three', lighting:typeof lights[number]='neutral', clip:AnimationGroup|undefined, live:Live|undefined;
 const cache=new Map<string,Live>();const finish=new Map<Material,Color3>();const authored=new WeakMap<Material,Color3>();
 function bind(sel:string,fn:(s:string)=>void){
  const buttons=[...root.querySelectorAll<HTMLButtonElement>(sel)];
  for(const b of buttons)b.onclick=()=>{const v=b.value;fn(v);};
  return (s:string)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.value===s)));
 }
 const variantPress=bind('[data-p2-variant]',v=>{if(variants.includes(v as Variant)&&manifest[v as Variant]){selected=v as Variant;void choose();}});
 const teamPress=bind('[data-p2-team]',v=>{
  team=v as Team;if(live)applyFinish();else if(root.dataset.phase02State==='fallback')fallback(manifest[selected],true,'team');
 });
 const anglePress=bind('[data-p2-angle]',v=>{angle=v as Angle;if(live)frame();else if(root.dataset.phase02State==='fallback')fallback(manifest[selected]);});
 const lightingPress=bind('[data-p2-lighting]',v=>{
  lighting=v as typeof lighting;
  if(live)applyLighting();else if(root.dataset.phase02State==='fallback')fallback(manifest[selected],true,'lighting');
 });
 for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p2-variant]'))b.disabled=!manifest[b.value as Variant];
 function create(){
  engine=new Engine(canvas,true,{alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  scene=new Scene(engine);scene.useRightHandedSystem=true;
  scene.imageProcessingConfiguration.exposure=1.18;scene.imageProcessingConfiguration.contrast=1.08;
  cam=new ArcRotateCamera('Phase 0.2 orbit',.8,1.45,5,Vector3.Zero(),scene);
  cam.attachControl(canvas,true);cam.wheelDeltaPercentage=.035;cam.pinchDeltaPercentage=.03;cam.panningSensibility=0;
  hemi=new HemisphericLight('Neutral studio fill',new Vector3(0,1,0),scene);
  key=new DirectionalLight('Inspection key',new Vector3(.4,-1,-1.2),scene);
  rim=new DirectionalLight('Inspection rim',new Vector3(-1,-.9,1),scene);
  new ResizeObserver(()=>{if(!canvas.hidden)engine?.resize();}).observe(canvas.parentElement!);
  new IntersectionObserver(t=>{visible=t[0]?.isIntersecting??false;}).observe(root);
  engine.runRenderLoop(()=>{if(document.hidden||!visible||!open||!live)return;if(rotation)cam.alpha+=Math.min(engine!.getDeltaTime(),50)*.00055;scene.render();});
 }
 async function load(a:Asset){
  const cached=cache.get(a.file);if(cached)return cached;
  const r=await req(base,a.file);if(!r.ok)throw Error('Model not available');
  const raw=await r.arrayBuffer(), stats=glbInventory(raw);
  const pack=await LoadAssetContainerAsync(new Uint8Array(raw),scene,{pluginExtension:'.glb',pluginOptions:{gltf:{animationStartMode:GLTFLoaderAnimationStartMode.NONE}}});
  // Cache imported neutral transforms so selecting Rest pose restores the exact original pose.
  const transforms=new Set<TransformNode>();
  for(const group of pack.animationGroups)for(const take of group.targetedAnimations)if(take.target instanceof TransformNode)transforms.add(take.target);
  const saved=[...transforms].map(node=>({node,p:node.position.clone(),r:node.rotation.clone(),s:node.scaling.clone(),q:node.rotationQuaternion?.clone()}));
  const restore=()=>{for(const {node,p,r,s,q} of saved){
   node.position.copyFrom(p);node.rotation.copyFrom(r);node.scaling.copyFrom(s);
   if(q){if(node.rotationQuaternion)node.rotationQuaternion.copyFrom(q);else node.rotationQuaternion=q.clone();}
   else node.rotationQuaternion=null;
  }};
  // Establish authored bind-pose bounds before adding the winning container to the scene.
  const meshes=pack.meshes.filter(m=>m.getTotalVertices()>0);
  const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
  for(const mesh of meshes){mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;min.minimizeInPlace(b.minimumWorld);max.maximizeInPlace(b.maximumWorld);}
  const size=Vector3.Distance(min,max);if(!Number.isFinite(size)||size<=0){pack.dispose();throw Error('No renderable geometry');}
  const loaded={pack,stats,center:min.add(max).scale(.5),size,restore};cache.set(a.file,loaded);return loaded;
 }

 function frame(resetZoom=false){
  if(!live)return;
  cam.setTarget(live.center,false,false,true);[cam.alpha,cam.beta]=angles[angle];anglePress(angle);root.dataset.angle=angle;const size=live.size;
  cam.minZ=size*.002;cam.maxZ=size*22;cam.lowerRadiusLimit=size*.36;cam.upperRadiusLimit=size*3.6;
  if(resetZoom)cam.radius=size*1.20;
 }
 function applyLighting(){
  lightingPress(lighting);root.dataset.lighting=lighting;if(!engine)return;
  const game=lighting==='gameplay';scene.clearColor=game?new Color4(.045,.069,.098,1):new Color4(.07,.079,.094,1);
  hemi.diffuse=Color3.FromHexString(game?'#BFD7FF':'#F6F4EE');hemi.intensity=game?.72:1.10;
  key.diffuse=Color3.FromHexString(game?'#9ED4FF':'#FFF0DE');key.intensity=game?1.28:2.06;
  rim.diffuse=Color3.FromHexString(game?'#FFCA91':'#D4DEE8');rim.intensity=game?2.13:1.23;
 }
 function applyFinish(){
  teamPress(team);root.dataset.team=team;
  for(const [m,start] of finish){
   const value=team==='neutral'?start:Color3.FromHexString(colors[team]).toLinearSpace();
   if(m instanceof PBRMaterial)m.albedoColor=value.clone();else m.diffuseColor=value.clone();
  }
 }
 function hardware(){
  const host=$('Gear');host.replaceChildren();
  if(!live||selected!=='modified')return show('GearPanel',false);
  const pack=live.pack, all=[...(new Set([...pack.meshes,...pack.transformNodes]))];
  const groups={claimed:new Set<AbstractMesh>(),missing:0};
  for(const g of manifest.gear??[]){
   // Babylon may create both a skinned render Mesh and its transform-only glTF twin.
   // Prefer the unique render Mesh while still refusing genuinely ambiguous geometry.
   const matches=g.nodes.map(name=>{
    const candidates=all.filter(n=>n.name===name);
    const rendered=candidates.filter(n=>n instanceof AbstractMesh&&n.getTotalVertices()>0);
    return rendered.length?rendered:candidates;
   });
   if(matches.some(items=>items.length!==1)){groups.missing++;continue;}
   const nodes=matches.map(items=>items[0]);
   const meshes=[...new Set(nodes.flatMap(n=>[...(n instanceof AbstractMesh&&n.getTotalVertices()>0?[n]:[]),...n.getChildMeshes().filter(m=>m.getTotalVertices()>0)]))];
   if(!meshes.length||meshes.some(m=>groups.claimed.has(m))){groups.missing++;continue;}
   for(const m of meshes)groups.claimed.add(m);
   const input=document.createElement('input');input.type='checkbox';input.checked=meshes.every(n=>n.isEnabled());input.onchange=()=>meshes.forEach(n=>n.setEnabled(input.checked));
   const label=document.createElement('label');label.append(input,document.createTextNode(' '+g.label));host.append(label);
  }
  show('GearPanel',host.children.length>0);
  return groups.missing;
 }
 const motion=q<HTMLSelectElement>('#p2Motion');
 function animation(){
  clip?.stop();clip=undefined;live?.restore();
  if(!live||!motion.value)return;
  clip=live.pack.animationGroups.find(g=>g.name===motion.value);
  if(clip){const label=clip.name.replace(/^P02_CAL_/i,'');clip.start(!/^(?:jump|land|aim(?:_pose)?)$/i.test(label),1,clip.from,clip.to);}
 }
 motion.onchange=animation;
 function fillStats(s?:Stats,measured=false){
  $('Stats').replaceChildren();
  if(!s)return;
  const labels=['GLB bytes','Triangles','Materials','Textures','Skin joints','Animation clips'];
  keys.forEach((k,i)=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=labels[i];d.textContent=s[k].toLocaleString();$('Stats').append(t,d);});
  $('StatsNote').textContent=measured?'Measured from the loaded GLB.':'Packaged asset inventory.';
 }
 const angleKeys=Object.keys(angles) as Angle[];
 function references(a:Asset|undefined,targetTeam:Team,targetLight:typeof lighting){
  const set=a?.fallbackVariants?.[targetTeam]?.[targetLight==='neutral'?'studio':'gameplay']??(targetTeam==='neutral'&&targetLight==='neutral'?a?.fallback:undefined);
  return set&&angleKeys.some(k=>Boolean(set[k]))?set:undefined;
 }
 function showStill(a:Asset|undefined,refs:Stills|undefined){
  if(refs&&!refs[angle])angle=angleKeys.find(k=>refs[k])??angle;
  anglePress(angle);root.dataset.angle=angle;
  const path=refs?.[angle];still.hidden=!path;
  if(path){
   const next=new URL(base+path,location.href).href;
   if(still.src!==next){root.dataset.stillReady='loading';still.src=next;}
   else if(still.complete&&still.naturalWidth)root.dataset.stillReady='ready';
   still.alt=a!.label+' · Blender reference · '+team+' · '+lighting+' lighting · '+angle;
  }else{root.dataset.stillReady='unavailable';}
 }
 function fallback(a:Asset|undefined,correct=false,preferred:'team'|'lighting'='team'){
  if(correct&&!references(a,team,lighting)){
   const combos=preferred==='team'?[...lights.map(l=>[team,l] as const),...teams.flatMap(t=>lights.map(l=>[t,l] as const))]
      :[...teams.map(t=>[t,lighting] as const),...lights.flatMap(l=>teams.map(t=>[t,l] as const))];
   const combo=combos.find(([t,l])=>references(a,t,l));if(combo)[team,lighting]=combo;
  }
  const refs=references(a,team,lighting);
  if(!refs){state('unavailable');note('Live preview or asset unavailable; no fallback render packaged.');showStill(a,undefined);return;}
  state('fallback');teamPress(team);lightingPress(lighting);root.dataset.team=team;root.dataset.lighting=lighting;
  show('TeamPanel',teams.filter(t=>lights.some(l=>references(a,t,l))).length>1);
  show('LightingPanel',lights.filter(l=>teams.some(t=>references(a,t,l))).length>1);
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p2-team]'))b.disabled=!lights.some(l=>references(a,b.value as Team,l));
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p2-lighting]'))b.disabled=!teams.some(t=>references(a,t,b.value as typeof lighting));
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p2-angle]'))b.disabled=!refs[b.value as Angle];
  showStill(a,refs);
  note('WebGL unavailable. Showing verified Blender renders · '+team+' team · '+lighting+' lighting. Interactive equipment and motion require live 3D.');
 }
 still.onload=()=>{root.dataset.stillReady=still.naturalWidth?'ready':'unavailable';};
 still.onerror=()=>{root.dataset.stillReady='unavailable';still.hidden=true;};
 async function choose(){
  const ticket=++generation,a=manifest[selected];variantPress(selected);root.dataset.variant=selected;state('loading');
  clip?.stop();clip=undefined;live?.pack.removeAllFromScene();live=undefined;finish.clear();
  show('TeamPanel',false);show('Camera',false);show('LightingPanel',false);show('GearPanel',false);show('MotionPanel',false);
  $('StatsNote').textContent='';fillStats(a?.stats);$('Label').textContent=a?.label??'Model unavailable';canvas.hidden=true;
  if(!a){state('unavailable');note('No Phase 0.2 model is packaged for this view.');showStill(undefined,undefined);return;}
  showStill(a,references(a,'neutral','neutral'));note('Loading '+a.label+'…');
  try{
   if(!engine)create();
   const next=await load(a);if(ticket!==generation)return;
   live=next;for(const g of next.pack.animationGroups)g.stop();next.restore();next.pack.addAllToScene();
   for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p2-team],[data-p2-lighting],[data-p2-angle]'))b.disabled=false;
   for(const m of next.pack.materials){
    if(!m.name.toLowerCase().startsWith('rift_team_'))continue;
    if(m instanceof PBRMaterial||m instanceof StandardMaterial){const c=authored.get(m)??(m instanceof PBRMaterial?m.albedoColor:m.diffuseColor).clone();authored.set(m,c);finish.set(m,c);}
   }
   show('TeamPanel',finish.size>0);applyFinish();applyLighting();frame(true);show('LightingPanel',true);show('Camera',true);
   const missing=hardware()??0;motion.replaceChildren(new Option('Rest pose',''),...next.pack.animationGroups.map(g=>new Option(g.name.replace(/^P02_CAL_/i,'').replaceAll('_',' '),g.name)));
   show('MotionPanel',next.pack.animationGroups.length>0);
   canvas.hidden=false;still.hidden=true;engine?.resize();scene.render();
   await scene.whenReadyAsync();if(ticket!==generation)return;scene.render();
   fillStats(next.stats,true);state('live');
   note('Live Babylon.js review · '+(finish.size?finish.size+' verified team materials':'no tagged team materials')+(missing?' · '+missing+' gear groups not found':'')+(next.stats.clips?'':' · no animation takes in this export'));
  }catch(error){
   if(ticket!==generation)return;
   console.warn('Phase 0.2 live preview unavailable:',error);
   fallback(a,true);
  }
 }
 $('Orbit').onclick=()=>{rotation=!rotation;$('Orbit').setAttribute('aria-pressed',String(rotation));};
 $('ZoomIn').onclick=()=>{if(live)cam.radius=Math.max(cam.lowerRadiusLimit??0,cam.radius*.84);};
 $('ZoomOut').onclick=()=>{if(live)cam.radius=Math.min(cam.upperRadiusLimit??Infinity,cam.radius*1.19);};
 $('Reset').onclick=()=>{if(live){angle='three';frame(true);}};
 const launch=q<HTMLButtonElement>('#p2Open');
 launch.onclick=()=>{open=true;show('Open',false);show('Workspace',true);void choose();};launch.disabled=false;
 state('ready');note('Open the Phase 0.2 production candidate for inspection. Phase 0 and 0.1 are unchanged.');
}

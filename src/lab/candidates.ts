import { ArcRotateCamera, Color4, Engine, HemisphericLight, Scene, SceneLoader, Vector3 } from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';

const views = {front:'Front', side:'Side', rear:'Rear', three:'¾ View'} as const;
type View = keyof typeof views;
type Candidate = {
 id:string; name:string; triangles:number; license:string; licenseUrl:string;
 attribution:string; rig:string; maps:string[]; preparation:string;
 stills:Record<View,string>; babylonStills?:Record<View,string>; sourceUrl?:string; suitability?:string; glb?:string;
};
type Manifest = {version:1; candidates:Candidate[]};
const viewKeys = Object.keys(views) as View[];
const record = (x:unknown):x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x);
const words = (x:unknown,n=240):x is string => typeof x==='string'&&x===x.trim()&&x.length>0&&x.length<=n;
const asset = (x:unknown, id:string, extension:RegExp):x is string =>
 typeof x==='string' && x.length<=180 && x.startsWith('lab/phase01/'+id+'/') &&
 /^lab\/phase01\/[a-z0-9-]+\/[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(x) && extension.test(x);
const https=(x:unknown):x is string => {
 if(!words(x,500))return false;
 try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}
};
export function validateManifest(data:unknown):Manifest {
 if(!record(data)||data.version!==1||!Array.isArray(data.candidates)||data.candidates.length>12)throw Error('Unsupported candidate manifest.');
 const candidates:Candidate[]=[]; const seen=new Set<string>();
 for(const x of data.candidates){
  if(!record(x)||!words(x.id,48)||!/^\w+(?:-\w+)*$/.test(x.id)||!/^[a-z0-9-]+$/.test(x.id)||seen.has(x.id)||
   !words(x.name,80)||typeof x.triangles!=='number'||!Number.isSafeInteger(x.triangles)||x.triangles<=0||
   !words(x.license,100)||!https(x.licenseUrl)||!words(x.attribution,500)||!words(x.rig)||
   !Array.isArray(x.maps)||x.maps.length>20||!x.maps.every(m=>words(m,100))||
   !words(x.preparation,500)||!record(x.stills)||(x.glb!==undefined&&!asset(x.glb,x.id,/\.glb$/))||
   (x.sourceUrl!==undefined&&!https(x.sourceUrl))||(x.suitability!==undefined&&!words(x.suitability,500)))throw Error('Invalid candidate record.');
  const images=new Set<string>();
  const validateStills=(input:unknown)=>{
   if(!record(input))throw Error('Invalid candidate render source.');
   const result={} as Record<View,string>;
   for(const v of viewKeys){
    const path=input[v];
    if(!asset(path,x.id as string,/\.(?:png|webp|jpg|jpeg)$/)||images.has(path))throw Error('Invalid or reused candidate still.');
    result[v]=path; images.add(path);
   }
   return result;
  };
  const stills=validateStills(x.stills);
  const babylonStills=x.babylonStills===undefined?undefined:validateStills(x.babylonStills);
  seen.add(x.id);
  candidates.push({id:x.id,name:x.name,triangles:x.triangles,license:x.license,licenseUrl:x.licenseUrl,attribution:x.attribution,rig:x.rig,maps:[...x.maps],preparation:x.preparation,stills,babylonStills,glb:x.glb,sourceUrl:x.sourceUrl,suitability:x.suitability});
 }
 return {version:1,candidates};
}
const make=<T extends keyof HTMLElementTagNameMap>(tag:T,text?:string)=>{
 const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;
};
async function openModel(canvas:HTMLCanvasElement,href:string,isCurrent:()=>boolean,own:(stop:()=>void)=>void){
 const link=new URL(href,location.href);
 if(link.origin!==location.origin) throw Error('Candidate model is not same-origin.');
 // Fetch without redirects; a temporary object URL prevents the loader following server redirects.
 const reply=await fetch(link,{redirect:'error',credentials:'same-origin'});
 if(!reply.ok)throw Error('Candidate GLB unavailable.');
 // The build-time acquisition validator must also inspect the GLB for embedded-only resources.
 const glb=await reply.arrayBuffer();
 if(glb.byteLength<20||glb.byteLength>50_000_000)throw Error('Unexpected candidate model size.');
 const header=new DataView(glb);
 const jsonSize=header.getUint32(12,true);
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==glb.byteLength||
  header.getUint32(16,true)!==0x4e4f534a||jsonSize>glb.byteLength-20)throw Error('Not a glTF 2.0 binary.');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,jsonSize)));
 if([...(json.buffers??[]),...(json.images??[])].some((part:Record<string,unknown>)=>'uri' in part))throw Error('Candidate GLB references separate resources.');
 // Keep optional loading fully local: these optional Babylon plugins can download their own decoders.
 if((json.extensionsUsed??[]).some((ext:string)=>['KHR_draco_mesh_compression','KHR_texture_basisu','EXT_meshopt_compression','KHR_audio','MSFT_audio_emitter','KHR_interactivity'].includes(ext)))throw Error('Candidate GLB requires an unsupported comparison extension.');
 if(!isCurrent())return;
 const engine=new Engine(canvas,true), scene=new Scene(engine);
 const observer=new ResizeObserver(()=>engine.resize());
 own(()=>{observer.disconnect();scene.dispose();engine.dispose();});
 scene.useRightHandedSystem=true;scene.clearColor=new Color4(.06,.09,.14,1);
 const sky=new HemisphericLight('Studio',new Vector3(0,1,0),scene);sky.intensity=1.8;
 const camera=new ArcRotateCamera('Orbit',1.06,1.42,4,new Vector3(0,1,0),scene);
 camera.wheelDeltaPercentage=.04; camera.attachControl(canvas,true);
 observer.observe(canvas);
 const url=URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}));
 try{const pack=await SceneLoader.LoadAssetContainerAsync('',url,scene,undefined,'.glb');
  if(!isCurrent()){pack.dispose();return;}
  pack.addAllToScene();
  const {min,max}=scene.getWorldExtends();
  const size=Vector3.Distance(min,max);
  if(!Number.isFinite(size)||size<=0)throw Error('Candidate GLB has no renderable framing.');
  camera.setTarget(min.add(max).scale(.5));camera.radius=size*1.15;
  camera.lowerRadiusLimit=size*.35;camera.upperRadiusLimit=size*4;camera.maxZ=size*20;
  engine.runRenderLoop(()=>{if(!document.hidden)scene.render();});
 }finally{URL.revokeObjectURL(url);}
}
export async function mountCandidates(root:HTMLElement,base:string){
 const status=root.querySelector<HTMLElement>('[data-candidate-status]')!;
 const list=root.querySelector<HTMLElement>('[data-candidate-list]')!;
 const toolbar=root.querySelector<HTMLElement>('[data-candidate-angles]')!;
 const manifestUrl=new URL(base+'lab/phase01/candidates.json',location.href);
 if(manifestUrl.origin!==location.origin){status.textContent='Candidate comparison requires files on this site.';return;}
 let manifest:Manifest;
 try{
  const res=await fetch(manifestUrl,{redirect:'error',credentials:'same-origin'});
  if(res.status===404||res.ok&&res.headers.get('content-type')?.includes('text/html')){
   status.textContent='Acquisition pending. No validated candidate renders are packaged. Phase 0 RECON is the original baseline, not an approved candidate.';return;
  }
  if(!res.ok||!res.headers.get('content-type')?.includes('json'))throw Error('Expected a JSON manifest.');
  const json=await res.text();
  if(json.length>55_000)throw Error('Manifest too large.');
  manifest=validateManifest(JSON.parse(json));
 }catch{
  status.textContent='Candidate manifest unavailable or invalid. No candidate evidence loaded.';return;
 }
 if(!manifest.candidates.length){
  status.textContent='Acquisition pending. No validated candidate renders are packaged. Phase 0 RECON is the original baseline, not an approved candidate.';return;
 }
 let angle:View='three', renderEngine:'Blender'|'Babylon.js'='Blender';
 const updates: Array<()=>void>=[];
 let stop:(()=>void)|undefined, revert:(()=>void)|undefined, epoch=0;
 function closeLive(){epoch++;stop?.();stop=undefined;revert?.();revert=undefined;}
 const buttons=viewKeys.map(v=>{
  const button=make('button',views[v]);button.type='button';button.setAttribute('aria-pressed',String(v===angle));
  button.onclick=()=>{closeLive();angle=v;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(viewKeys[i]===angle)));updates.forEach(update=>update());};
  return button;
 });
 for(const c of manifest.candidates){
  const card=make('article');card.className='candidate-card';
  const heading=make('h3',c.name), frame=make('div'), pic=make('img'), canvas=make('canvas'), note=make('p');
  frame.className='candidate-frame';pic.loading='lazy';canvas.hidden=true;canvas.tabIndex=0;canvas.setAttribute('aria-label',c.name+' live 3D preview');
  note.setAttribute('role','status');note.className='candidate-note';
  const setImage=()=>{
   const chosen=renderEngine==='Babylon.js'?c.babylonStills:c.stills;
   note.textContent=chosen?'':'Babylon.js capture unavailable for this candidate. Showing Blender.';
   pic.alt=c.name+' · '+(chosen?renderEngine:'Blender')+' render · '+views[angle];pic.src=base+(chosen??c.stills)[angle];
  };
  pic.onerror=()=>{if(!pic.hidden)note.textContent='This packaged evidence render could not be loaded.';};
  updates.push(setImage);setImage();frame.append(pic,canvas);
  const stats=make('dl');
  const row=(name:string,text:string|Node)=>{const dd=make('dd');dd.append(text);stats.append(make('dt',name),dd);};
  const license=make('a',c.license);license.href=c.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';
  row('Measured triangles',c.triangles.toLocaleString());row('License',license);row('Attribution',c.attribution);
  if(c.sourceUrl){const a=make('a','Original creator listing');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';row('Source',a);}
  row('Rig',c.rig);row('Texture maps',c.maps.length?c.maps.join(', '):'No texture maps recorded');row('Preparation',c.preparation);
  if(c.suitability)row('RIFT.io fit',c.suitability);
  card.append(heading,frame,note,stats);
  const model=c.glb;
  if(model){
   const button=make('button','Open live 3D');button.type='button';let live=false;
   button.onclick=async()=>{
    if(live){closeLive();return;}
    closeLive();const ticket=epoch;live=true;button.textContent='Close live 3D';canvas.hidden=false;pic.hidden=true;note.textContent='Opening Babylon.js preview…';
    revert=()=>{live=false;button.textContent='Open live 3D';canvas.hidden=true;pic.hidden=false;note.textContent='';};
    try{await openModel(canvas,base+model,()=>epoch===ticket,s=>{stop=s;});
     if(epoch===ticket)note.textContent='Live Babylon.js preview · drag to orbit';
    }catch{if(epoch===ticket){closeLive();note.textContent='Live preview unavailable. The Blender render remains available.';}}
   };
   card.append(button);
  }
  list.append(card);
 }
 status.textContent=manifest.candidates.length+' candidate'+(manifest.candidates.length===1?'':'s')+' with packaged review evidence. Candidate evidence is not production approval.';
 toolbar.replaceChildren(...buttons);toolbar.hidden=false;
 if(manifest.candidates.some(c=>c.babylonStills)){
  const renderButtons=make('div');renderButtons.className='angles';
  renderButtons.setAttribute('role','group');renderButtons.setAttribute('aria-label','Render source');
  for(const value of ['Blender','Babylon.js'] as const){
   const b=make('button',value+' captures');b.type='button';b.setAttribute('aria-pressed',String(renderEngine===value));
   b.onclick=()=>{closeLive();renderEngine=value;[...renderButtons.children].forEach(child=>child.setAttribute('aria-pressed',String(child===b)));updates.forEach(update=>update());};
   renderButtons.append(b);
  } toolbar.after(renderButtons);
 }
 window.addEventListener('pagehide',closeLive);
}

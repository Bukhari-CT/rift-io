import {ArcRotateCamera,Color3,Color4,DirectionalLight,Engine,HemisphericLight,LoadAssetContainerAsync,MeshBuilder,PBRMaterial,Scene,StandardMaterial,TransformNode,Vector3,type AbstractMesh,type AnimationGroup,type AssetContainer,type InstantiatedEntries} from '@babylonjs/core';
import {GLTFLoaderAnimationStartMode} from '@babylonjs/loaders/glTF/index.js';
import {glbInventory} from './phase02';
const modelFiles={recon:'characters/recon.glb',baseline:'lab/phase02/recon.glb'} as const;
type Model=keyof typeof modelFiles;
const materialIF=/^rift_team_/i, symbolIF=/^IFF_Symbol_/i;
const teams=['neutral','blue','red'] as const;
type Team=typeof teams[number];
const hues={blue:'#2979FF',red:'#FF354D'};
const looks={
 studio:{back:'#303846',floor:'#323b49',fill:'#eaeefc',key:'#fff2e1',rim:'#c1d6f0',ambient:1.22,bright:2.1,edge:1.4,ev:1.15},
 desert:{back:'#a79a83',floor:'#ad8f67',fill:'#d6e6ff',key:'#fff0c5',rim:'#ffe0ab',ambient:.89,bright:3.1,edge:.83,ev:1.04},
 industrial:{back:'#455563',floor:'#354453',fill:'#bed7dd',key:'#cfedff',rim:'#ffd09c',ambient:.78,bright:2.00,edge:1.93,ev:1.12},
 dark:{back:'#101726',floor:'#18263a',fill:'#a8c7f9',key:'#92c9ff',rim:'#d2b0ff',ambient:.50,bright:1.30,edge:2.70,ev:1.17},
} as const;
type Look=keyof typeof looks;
const angles={front:Math.PI/2,side:0,rear:-Math.PI/2,three:.7854};
type Angle=keyof typeof angles;
const distances=[5,10,20,30] as const;
const c=(hex:string)=>Color3.FromHexString(hex);
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Paint={material:PBRMaterial|StandardMaterial;albedo:Color3;emissive:Color3};
type Source={container:AssetContainer;stats:ReturnType<typeof glbInventory>;lo:Vector3;hi:Vector3;finishes:Paint[];symbols:number};
type Actor={root:TransformNode;imported:InstantiatedEntries;name:string;geometry:AbstractMesh[];clips:Map<string,AnimationGroup>;active?:AnimationGroup;fading?:AnimationGroup;progress:number};
const means=(a:number[])=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const colorLength=(c:Color3)=>Math.hypot(c.r,c.g,c.b);
const label=(name:string)=>name.replace(/^P0[23](?:_CAL)?_/i,'').replace(/_/g,' ');
// Lightweight scenery, not a map: muted shapes give each light preset its own visual contrast.
function makeBackdrops(scene:Scene){
 const table={} as Record<Look,TransformNode>;
 for(const look of Object.keys(looks) as Look[])table[look]=new TransformNode('Readability backdrop '+look,scene);
 const swatches=new Map<string,StandardMaterial>();
 const paint=(color:string)=>{
  let m=swatches.get(color);
  if(!m){m=new StandardMaterial('Backdrop '+color,scene);m.specularColor=Color3.Black();m.disableLighting=true;m.emissiveColor=c(color);swatches.set(color,m);}
  return m;
 };
 function block(look:Look,name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string){
  const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.parent=table[look];
  mesh.position.set(x,y,z);mesh.material=paint(color);mesh.isPickable=false;return mesh;
 }
 for(const [x,z,w,y] of [[-23,-52,31,5.9],[-12,-54,14,4.6],[20,-50,23,5.3],[27,-56,27,7.0],[-17,-36,19,2.5],[16,-38,17,2.7]]){
  const mountain=MeshBuilder.CreateCylinder('Low sandstone mesa',{height:y,diameterBottom:w,diameterTop:w*.66,tessellation:7},scene);
  mountain.parent=table.desert;mountain.position.set(x,y*.5-.10,z);mountain.scaling.z=.36;
  mountain.rotation.y=.12+Math.abs(x%3)*.095;mountain.material=paint(z<-45?'#968877':'#86785f');mountain.isPickable=false;
 }
 block('industrial','Recessed industrial bay',0,3.89,-45.7,64,7.8,.42,'#3b4b55');
 block('industrial','High gantry',0,6.9,-45.36,64,.46,.38,'#303e46');
 block('industrial','Service plinth',0,.46,-44.93,64,.91,.55,'#303e48');
 for(const x of [-16,-8,8,16]){
  block('industrial','Heavy service bay upright',x,3.9,-45.24,.64,7.8,.65,'#303e47');
  block('industrial','Service bay stencil',x,2.22,-44.87,.19,.62,.035,'#887458');
 }
 for(const x of [-12,12])block('industrial','Cold overhead task fixture',x,6.24,-44.89,5.8,.13,.09,'#7c9ba5');
 block('dark','Future facility rear surface',0,3.7,-46,64,7.49,.34,'#151e30');
 block('dark','Concave equipment plinth',0,.86,-44.86,64,1.73,.45,'#111a29');
 block('dark','Reflective elevated transit beam',0,6.41,-45.56,64,.51,.43,'#19263a');
 for(const x of [-15,-9,9,15]){
  block('dark','Matte edge column',x,3.95,-45.52,.82,7.9,.36,'#101c2c');
  block('dark','Perimeter light',x,3.78,-45.31,.082,3.44,.05,'#65739b');
 }
 return table;
}
export function mountPhase03(root:HTMLElement,base:string){
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const UI=<T extends HTMLElement=HTMLElement>(id:string)=>q<T>('#p3'+id);
 const canvas=UI<HTMLCanvasElement>('Canvas'),open=UI<HTMLButtonElement>('Open'),motion=UI<HTMLSelectElement>('Motion'),count=UI<HTMLSelectElement>('Count');
 const show=(id:string,yes:boolean)=>{UI(id).hidden=!yes;};
 const state=(mode:string,message:string)=>{root.dataset.phase03State=mode;UI('Status').textContent=message;};
 const text=(id:string,value:string)=>{const e=UI(id);if(e.textContent!==value)e.textContent=value;};
 let engine:Engine|undefined,scene:Scene,camera:ArcRotateCamera,ground:StandardMaterial,stage:AbstractMesh,
     fill:HemisphericLight,key:DirectionalLight,rim:DirectionalLight;
 let jump:{time:number;air:string;land:string;idle:string;step:number}|undefined;
 let airHold=false;
 let model:Model='recon',team:Team='blue',look:Look='industrial',angle:Angle='three',distance:number=5,benchmark=1,symbols=true,visible=false,current:Source|undefined,
     generation=0,actors:Actor[]=[],clock=0,metrics:number[]=[],center=v(0,.9,0),blend=.22;
 let backdrops:Record<Look,TransformNode>;
 const cached=new Map<Model,Promise<Source>>();
 const sendRequest=(file:string)=>{
   const u=new URL(base+file,location.href);
   if(u.origin!==location.origin)throw Error('Review content must be same-origin.');
   return fetch(u,{redirect:'error',credentials:'same-origin'});
 };
 function press<T extends string>(attr:string,value:T,on:(v:T)=>void){
  const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-p3-'+attr+']'));
  const update=(value:T)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.value===value)));
  for(const b of buttons)b.onclick=()=>{on(b.value as T);update(b.value as T);};
  update(value);return update;
 }
 function init(){
  engine=new Engine(canvas,true,{alpha:false,powerPreference:'high-performance'});
  engine.setHardwareScalingLevel(Math.max(1,devicePixelRatio/1.4));scene=new Scene(engine);scene.useRightHandedSystem=true;
  scene.imageProcessingConfiguration.contrast=1.07;
  camera=new ArcRotateCamera('RECON distance camera',Math.PI/2,1.57,5,v(0,1,0),scene);
  // Preserve range under orbit. Wheel/pinch would silently invalidate the 5/10/20/30 m reading.
  camera.minZ=.04;camera.maxZ=150;camera.inertia=.68;camera.fov=.69;camera.panningSensibility=0;
  camera.attachControl(canvas,true);camera.inputs.removeByType('ArcRotateCameraMouseWheelInput');
  const pointers=camera.inputs.attached.pointers as unknown as {pinchZoom?:boolean};if(pointers)pointers.pinchZoom=false;
  fill=new HemisphericLight('Environment fill',v(-.23,1,.21),scene);
  key=new DirectionalLight('Directional key',v(.62,-1,-.64),scene);
  rim=new DirectionalLight('Rim / bounce',v(-.51,-.60,1),scene);
  stage=MeshBuilder.CreateGround('Ground / matched metric scale',{width:140,height:140},scene);
  ground=new StandardMaterial('Background floor',scene);ground.specularColor=Color3.Black();ground.disableLighting=true;stage.material=ground;
  backdrops=makeBackdrops(scene);
  new ResizeObserver(()=>{engine?.resize();resetMetrics();}).observe(canvas.parentElement!);
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=Boolean(entries[0]?.isIntersecting);resetMetrics();}).observe(canvas);
  else visible=true;
  engine.runRenderLoop(()=>{
   if(document.hidden||!visible||!current||!engine)return;
   const dt=engine.getDeltaTime();
   updateMotion(Math.min(dt,.15*1000)/1000);
   const backdrop=backdrops[look];backdrop.rotation.y=Math.PI/2-camera.alpha;backdrop.position.y=stage.position.y;
   scene.render();
   if(dt>0&&dt<15000){metrics.push(dt);if(metrics.length>120)metrics.shift();}
   if(performance.now()-clock>500){
    clock=performance.now();const sorted=metrics.slice().sort((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)]??0;
    text('Performance',sorted.length>1?`${(1000/means(metrics)).toFixed(1)} FPS  ·  ${p95.toFixed(1)} ms p95`:'Sampling…');
    text('Population',`${actors.length} rigs · ${scene.getActiveMeshes().length} active meshes · ${metrics.length} frame samples`);
    root.dataset.frameSamples=String(metrics.length);
    root.dataset.actualRange=Vector3.Distance(camera.position,camera.target).toFixed(3);
   }
  });
 }
 function resetMetrics(){metrics=[];clock=0;root.dataset.frameSamples='0';text('Performance','Sampling…');}
 function lighting(){
  let l=looks[look];
  scene.clearColor=Color4.FromHexString(l.back+'ff');ground.diffuseColor=c(l.floor);ground.emissiveColor=c(l.floor).scale(.77);
  fill.intensity=l.ambient;fill.diffuse=c(l.fill);fill.groundColor=c(l.floor).scale(.62);
  key.intensity=l.bright;key.diffuse=c(l.key);rim.intensity=l.edge;rim.diffuse=c(l.rim);
  scene.imageProcessingConfiguration.exposure=l.ev;
  for(const name of Object.keys(looks) as Look[])backdrops[name].setEnabled(name===look);
  root.dataset.lighting=look;resetMetrics();
 }
 function frame(){
  camera.setTarget(center,false,false,true);camera.alpha=angles[angle];camera.beta=angle==='three'?1.52:1.57;
  camera.radius=distance;camera.lowerRadiusLimit=distance;camera.upperRadiusLimit=distance;
  root.dataset.distance=String(distance);root.dataset.angle=angle;resetMetrics();
 }
 async function source(which:Model){
  if(!cached.has(which)){
   const pending=(async()=>{
    const r=await sendRequest(modelFiles[which]);if(!r.ok)throw Error('Model not available');
    const bytes=await r.arrayBuffer();const stats=glbInventory(bytes);
    const container=await LoadAssetContainerAsync(new Uint8Array(bytes),scene,{pluginExtension:'.glb',pluginOptions:{gltf:{animationStartMode:GLTFLoaderAnimationStartMode.NONE}}});
    const lo=v(Infinity,Infinity,Infinity),hi=v(-Infinity,-Infinity,-Infinity);
    const rendered=container.meshes.filter(m=>m.getTotalVertices()>0);
    for(const mesh of rendered){mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;lo.minimizeInPlace(b.minimumWorld);hi.maximizeInPlace(b.maximumWorld);}
    if(!Number.isFinite(lo.y)||hi.y-lo.y<1){container.dispose();throw Error('Character bounds unavailable');}
    const finishes:Paint[]=[];
    for(const material of container.materials){
     if(/^rift_iff_porcelain(?:[._].*)?$/i.test(material.name))material.alpha=1;
     if(!materialIF.test(material.name))continue;
     if(material instanceof PBRMaterial)finishes.push({material,albedo:material.albedoColor.clone(),emissive:material.emissiveColor.clone()});
     else if(material instanceof StandardMaterial)finishes.push({material,albedo:material.diffuseColor.clone(),emissive:material.emissiveColor.clone()});
    }
    const symbols=rendered.filter(symbolName).length;
    return {container,stats,lo,hi,finishes,symbols};
   })();
   cached.set(which,pending);pending.catch(()=>cached.delete(which));
  }
  return cached.get(which)!;
 }
 function symbolName(m:AbstractMesh){
   for(let n:typeof m.parent=m;n;n=n.parent){const name=n.name.replace(/^Clone of |^instance of /i,'');if(symbolIF.test(name))return name;}
   return undefined;
 }
 function tint(){
  for(const {material,albedo,emissive} of current?.finishes??[]){
   const chosen=team==='neutral'?albedo:c(hues[team]).toLinearSpace();
   if(material instanceof PBRMaterial)material.albedoColor=chosen.clone();
   else material.diffuseColor=chosen.clone();
   material.emissiveColor=team==='neutral'?emissive.clone():chosen.scale(colorLength(emissive)/Math.max(.05,colorLength(chosen)));
  }
  root.dataset.team=team;showSymbols();resetMetrics();
 }
 function showSymbols(){
   let shown=0;
   for(const a of actors)for(const m of a.geometry){
     const name=symbolName(m);if(!name)continue;
     const enabled=symbols&&team!=='neutral'&&name.toLowerCase().startsWith('iff_symbol_'+team+'_');
     m.setEnabled(enabled);if(enabled)shown++;
   }
   root.dataset.symbols=String(symbols&&team!=='neutral'&&Boolean(current?.symbols));
   root.dataset.visibleSymbols=String(shown);
   const sw=UI<HTMLInputElement>('Symbols');sw.disabled=!current?.symbols||team==='neutral';sw.checked=Boolean(current?.symbols)&&symbols;
 }
 function spawnOne(pack:Source,index:number):Actor{
   const imported=pack.container.instantiateModelsToScene(n=>n,false,{doNotInstantiate:true});
   const root=new TransformNode('Character '+(index+1),scene);
   for(const n of imported.rootNodes)n.parent=root;
   if(index>0){
    const rank=Math.floor((index-1)/4),slot=(index-1)%4;
    root.position.set(((slot>=2?1:-1)*(slot%2?2.65:1.46)),0,-2.1-rank*1.65);
   }
   const geometry=[...new Set(imported.rootNodes.flatMap(n=>n.getChildMeshes()).filter(m=>m.getTotalVertices()>0))];
   const clips=new Map(imported.animationGroups.map(g=>[g.name,g]));
   return {root,imported,name:root.name,geometry,clips,progress:0};
 }
 function destroy(){
   for(const a of actors){a.imported.dispose();a.root.dispose();}
   actors=[];
 }
 function take(a:Actor,next:string,seconds=0){
   const goal=a.clips.get(next);
   if(a.active===goal)return;
   if(a.fading){a.fading.stop();a.fading=undefined;}
   if(!goal){a.active?.stop();a.active=undefined;return;}
   const loop=!/^(?:jump|land|aim(?:[ _]pose)?)$/i.test(label(next));
   a.fading=a.active;a.progress=0;a.active=goal;
   goal.start(loop,1,goal.from,goal.to);
   if(loop&&goal.to>goal.from&&a!==actors[0])goal.goToFrame(goal.from+(goal.to-goal.from)*(seconds||((actors.indexOf(a)*.177)%1)),true);
   if(a.fading)goal.setWeightForAllAnimatables(0);
 }
 function play(next:string,immediate=false){
   jump=undefined;airHold=/^jump air$/i.test(label(next));
   root.dataset.motion=next||'rest';root.dataset.transition=airHold?'airborne loop':'none';
   if(!next&&!immediate){rebuildActors();return;}
   if(/^jump$/i.test(label(next))){
    const names=[...(actors[0]?.clips.keys()??[])];
    const find=(s:string)=>names.find(n=>label(n).toLowerCase()===s);
    const air=find('jump air'),land=find('land'),idle=find('idle');
    if(air&&land&&idle){jump={time:0,air,land,idle,step:0};root.dataset.transition='take-off';}
   }
   for(const a of actors){
    a.root.position.y=airHold?.28:0;
    take(a,next);
   }
   resetMetrics();
 }
 function updateMotion(seconds:number){
   if(jump){
    jump.time+=seconds;
    const t=jump.time;
    // This is a preview-stage lift for the in-place takes, not physics or gameplay movement.
    const height=t<.22?.28*(1-Math.pow(1-t/.22,2)):t<.54?.28:t<.74?.28*(1-Math.pow((t-.54)/.20,2)):0;
    const step=t<.22?0:t<.54?1:t<1.0?2:3;
    for(const a of actors)a.root.position.y=Math.max(0,height);
    if(step!==jump.step){
     jump.step=step;
     const name=[null,jump.air,jump.land,jump.idle][step];
     if(name)for(const a of actors)take(a,name,.001);
     root.dataset.transition=['take-off','airborne','landing','returned to idle'][step];
    }
    if(step===3)jump=undefined;
   }
   for(const a of actors){
    if(!a.active||!a.fading)continue;
    a.progress=Math.min(blend,a.progress+seconds);const mix=a.progress/blend;
    a.active.setWeightForAllAnimatables(mix);a.fading.setWeightForAllAnimatables(1-mix);
    if(mix>=1){a.fading.stop();a.fading=undefined;}
   }
 }
 function rebuildActors(){
   destroy();if(!current)return;
   actors=Array.from({length:benchmark},(_,i)=>spawnOne(current!,i));
   tint();showSymbols();play(motion.value,true);
 }
 function setStats(source:Source){
   const {bytes,triangles,materials,textures,joints,clips}=source.stats;
   const pairs=[['GLB size',(bytes/1024**2).toFixed(2)+' MiB'],['Triangles',triangles.toLocaleString()],['Materials / textures',materials+' / '+textures],['Skin joints / clips',joints+' / '+clips],['Team materials / symbol meshes',source.finishes.length+' / '+source.symbols]];
   UI('Stats').replaceChildren(...pairs.flatMap(([label,value])=>{const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=label;b.textContent=value;return [a,b];}));
 }
 function savedEvidence(){
   show('Evidence',true);
   for(const id of ['Distance','Comparison'] as const){
    const img=UI<HTMLImageElement>('Static'+id);img.onload=()=>{img.parentElement!.hidden=false;};img.onerror=()=>{img.parentElement!.hidden=true;};
    img.src=base+'lab/phase03/'+id.toLowerCase()+'.jpg';
   }
 }
 async function select(){
   const ticket=++generation;root.dataset.model=model;root.dataset.population=String(benchmark);state('loading','Loading '+(model==='baseline'?'Phase 0.2 baseline':'Phase 0.3 RECON')+' from the production GLB…');
   show('Controls',false);open.disabled=true;current=undefined;destroy();canvas.hidden=false;
   try{
    if(!engine)init();const asset=await source(model);if(ticket!==generation)return;
    current=asset;center=asset.lo.add(asset.hi).scale(.5);stage.position.y=asset.lo.y-.005;
    const previous=motion.value;
    motion.replaceChildren(new Option('Rest pose',''),...asset.container.animationGroups.map(g=>new Option(/^jump air$/i.test(label(g.name))?'Jump Air (raised preview)':label(g.name),g.name)));
    motion.value=[...motion.options].some(o=>o.value===previous)?previous:'';
    motion.disabled=motion.options.length<2;UI<HTMLInputElement>('Blend').disabled=motion.disabled;
    setStats(asset);lighting();frame();rebuildActors();engine!.resize();
    renderSpecificButtons();
    show('Controls',true);show('Evidence',false);
    state('live','Live Babylon.js · '+(model==='baseline'?'Phase 0.2 baseline':'Phase 0.3 identification candidate')+' · Asset review, not a playable match.');
    open.hidden=true;
   }catch(e){
    if(ticket!==generation)return;
    console.warn('Phase 0.3 preview unavailable:',e);canvas.hidden=true;show('Controls',false);open.hidden=false;open.disabled=false;
    state('fallback','Live 3D unavailable. Verified stills, if packaged, are shown below. Interactive comparisons require WebGL.');savedEvidence();
   }
 }
 function renderSpecificButtons(){
   for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p3-team]'))b.disabled=!current?.finishes.length;
 }
 press('model',model,(value:Model)=>{if(model!==value){model=value;void select();}});
 press('team',team,(value:Team)=>{if(teams.includes(value)){team=value;tint();}});
 press('look',look,(value:Look)=>{if(value in looks){look=value;lighting();}});
 press('angle',angle,(value:Angle)=>{if(value in angles){angle=value;frame();}});
 press('range',String(distance),value=>{const n=Number(value);if((distances as readonly number[]).includes(n)){distance=n;frame();}});
 UI<HTMLInputElement>('Symbols').onchange=e=>{symbols=(e.currentTarget as HTMLInputElement).checked;showSymbols();};
 UI<HTMLInputElement>('Blend').oninput=e=>{blend=Number((e.currentTarget as HTMLInputElement).value)/1000;text('BlendValue',Math.round(blend*1000)+' ms');};
 motion.onchange=()=>play(motion.value);
 count.onchange=()=>{const n=Number(count.value);if([1,10,20].includes(n)){benchmark=n;root.dataset.population=String(n);rebuildActors();}};
 open.onclick=()=>{show('Workspace',true);void select();};
 const openLinked=()=>{if(location.hash==='#'+root.id&&UI('Workspace').hidden)open.click();};
 window.addEventListener('hashchange',openLinked);openLinked();
}

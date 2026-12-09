import {Color3,Color4,DirectionalLight,Engine,FreeCamera,HemisphericLight,LoadAssetContainerAsync,MeshBuilder,PBRMaterial,Scene,ShadowGenerator,StandardMaterial,TransformNode,Vector3,type AbstractMesh,type AnimationGroup} from '@babylonjs/core';
import {GLTFLoaderAnimationStartMode} from '@babylonjs/loaders/glTF/index.js';
import {Walker,validateLayout,type Layout} from './phase04/movement';
import {glbInventory} from './phase02';
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const hex=(c:string)=>Color3.FromHexString(c);
const hue={blue:'#2979FF',red:'#FF354D',neutral:'#8FA7AC'};
const clipNames=['Idle','Walk','Sprint','Aim','Reload','Switch','Inspect','Jump','Land','Slide'] as const;
type Clip=typeof clipNames[number];
type Team=keyof typeof hue;
type Light='sun'|'overcast'|'dusk';
type Action='Reload'|'Switch'|'Inspect'|'Land'|'Jump'|'Slide';
type Output={label:string;position:[number,number,number]};
type DustLayout=Layout&{survey?:Output[]};
type ClipRecord={g:AnimationGroup,name:Clip};
type Snapshot={material:PBRMaterial|StandardMaterial;color:Color3;emission:Color3};
const meters=(n:number)=>n.toFixed(1)+' m';
class RigState {
 active?:ClipRecord;fading?:ClipRecord;elapsed=0;queued?:Action;returnAt=0;clock=0;
 constructor(readonly clips:Map<Clip,AnimationGroup>){}
 start(name:Clip,loop:boolean,blend=.14){
   const g=this.clips.get(name);
   if(!g)return false;
   if(this.active?.g===g&&g.isPlaying)return true;
   this.fading?.g.stop();this.fading=undefined;
   const old=this.active;if(old?.g.isPlaying){this.fading=old;old.g.setWeightForAllAnimatables(1);}
   this.active={g,name};this.elapsed=0;
   g.stop();g.start(loop,1,g.from,g.to);if(this.fading&&blend>0)g.setWeightForAllAnimatables(0);
   return true;
 }
 action(name:Action,ms:number){if(!this.clips.has(name))return false;this.queued=name;this.returnAt=this.clock+ms;this.start(name,false);return true;}
 tick(dt:number,base:Clip,reduced:boolean){
   this.clock+=dt;
   if(this.queued&&(this.clock>=this.returnAt||!this.active?.g.isPlaying))this.queued=undefined;
   if(!this.queued){
     const next=this.clips.has(base)?base:'Idle';
     this.start(next,true,reduced?.06:.14);
   }
   if(this.fading&&this.active){
     this.elapsed+=dt;const mix=Math.min(1,this.elapsed/(reduced?.055:.14));
     this.active.g.setWeightForAllAnimatables(mix);this.fading.g.setWeightForAllAnimatables(1-mix);
     if(mix>=1){this.fading.g.stop();this.fading=undefined;}
   }
   return this.active?.name??'Unavailable';
 }
}
function drawMat(scene:Scene,label:string,tone:string,emit=false){const m=new StandardMaterial(label,scene);m.diffuseColor=hex(tone);m.specularColor=Color3.Black();if(emit)m.emissiveColor=m.diffuseColor.scale(.7);return m;}
export function mountPhase04(root:HTMLElement,base:string){
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#p4'+id)!;
 const canvas=get<HTMLCanvasElement>('Canvas'), viewport=get('Viewport'),open=get<HTMLButtonElement>('Open');
 const keys=new Set<string>();
 const status=(s:string,t:string)=>{root.dataset.phase04State=s;get('Status').textContent=t;};
 const note=(s:string)=>{if(get('Callout').textContent!==s)get('Callout').textContent=s;};
 let engine:Engine|undefined,scene:Scene,cam:FreeCamera,
 walker:Walker,rigState:RigState,rigMount:TransformNode,renderAll:AbstractMesh[]=[],sun:DirectionalLight,ambient:HemisphericLight,shadows:ShadowGenerator|undefined,
 pitch=0,aim=0,aimHold=false,aimToggle=false,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,
 team:Team='neutral',light:Light='sun',shadowDetail=true,fov=78,sensitivity=.90,surveyMode=false,visible=false,ready=false,focused=false,jump=false,lockedAt=-1,
 drag:{id:number,x:number,y:number}|undefined, fpsTime=0,fpsSmooth=0,clock=0,
 frames=0,scannerTone:Snapshot[]=[],scannerPresets:Snapshot[]=[],scannerMode=0,pendingMode=0,stageFrame=0,
 actorRoot:TransformNode|undefined,actorsLoaded=false,actorRange=0,survey:Output[]=[], surveyMeshes:AbstractMesh[]=[], scanned=new Set<number>();
 const sampleActorNodes:{node:TransformNode;side:'blue'|'red';ref:HTMLElement;range:number}[]=[];
 const touchCrouch=new Set<number>();
 const enabled=()=>ready&&visible&&!document.hidden;
 let layout:DustLayout;
 const req=(file:string)=>{
   const u=new URL(base+file,location.href);if(u.origin!==location.origin)throw Error('Dust Sector assets must be local.');
   return fetch(u,{redirect:'error',credentials:'same-origin'});
 };
 async function asset(path:string){
   const response=await req(path);if(!response.ok)throw Error('Missing '+path);
   const bytes=await response.arrayBuffer(),stats=glbInventory(bytes);
   const pack=await LoadAssetContainerAsync(new Uint8Array(bytes),scene,{pluginExtension:'.glb',pluginOptions:{gltf:{animationStartMode:GLTFLoaderAnimationStartMode.NONE}}});
   return {pack,stats};
 }
 const resetKeys=()=>{keys.clear();touchCrouch.clear();aimHold=false;drag=undefined;};
 function setCamera(){
   cam.position.set(walker.x,walker.y+walker.height-.053,walker.z);
   cam.rotation.set(pitch,walker.yaw,0);
   const target=(aimToggle||aimHold)&&!["Sprint","Slide","Jump"].includes(walker.motion)?1:0;
   aim+=(target-aim)*(reduced?1:Math.min(1,clock*.016+0.100));
   // Horizontal FOV setting converted to vertical FOV in landscape, remains usable in portrait.
   const a=canvas.clientWidth/Math.max(canvas.clientHeight,1);
   const baseV=2*Math.atan(Math.tan(fov*Math.PI/360)/Math.max(1.16,a));
   cam.fov=baseV*(1-.23*aim);
 }
 function moveLook(dx:number,dy:number){
   if(!ready)return;
   walker.yaw+=dx*.00208*sensitivity;
   pitch=Math.max(-1.3,Math.min(1.3,pitch+dy*.00193*sensitivity));
 }
 function captureInput(){
   if(!ready)return;
   focused=true;canvas.focus({preventScroll:true});
   if(matchMedia('(pointer:fine)').matches&&canvas.requestPointerLock){
     try{const next=canvas.requestPointerLock();if(next&&'catch' in next)void next.catch(()=>note('Pointer capture unavailable · hold and drag to look.'));}catch{note('Pointer capture unavailable · hold and drag to look.');}
   }
   root.dataset.input='focused';
   get('Start').hidden=true;
 }
 function materialRecords(geometry:AbstractMesh[],pattern:RegExp){
   const uniques=[...new Set(geometry.map(n=>n.material))];
   return uniques.filter((m):m is PBRMaterial|StandardMaterial=>(m instanceof PBRMaterial||m instanceof StandardMaterial)&&pattern.test(m.name)).map(material=>({material,color:(material instanceof PBRMaterial?material.albedoColor:material.diffuseColor).clone(),emission:material.emissiveColor.clone()}));
 }
 function applyTeam(){
   const target=hex(hue[team]).toLinearSpace();
   for(const pick of scannerTone){const {material,color,emission}=pick;const c=team==='neutral'?color.clone():target.clone();if(material instanceof PBRMaterial)material.albedoColor=c;else material.diffuseColor=c;material.emissiveColor=team==='neutral'?emission.clone():c.scale(.24);}
   root.dataset.team=team;
 }
 function applyMode(){
   const mode=['Survey','Contour'][scannerMode], tone=hex(scannerMode?'#FFD080':'#8CF4E2').toLinearSpace();
   for(const {material} of scannerPresets){material.emissiveColor=tone.scale(.56);if(material instanceof PBRMaterial)material.albedoColor=tone.scale(.45);else material.diffuseColor=tone.scale(.45);}
   get('Tool').textContent=mode+' scanner';root.dataset.scannerMode=mode.toLowerCase();
 }
 function nearest(){
   if(!survey.length)return -1;
   let best=3.0,index=-1;
   const forward=v(Math.sin(walker.yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(walker.yaw)*Math.cos(pitch));
   for(let i=0;i<survey.length;i++){
     if(scanned.has(i))continue;
     const [x,y,z]=survey[i].position, hit=v(x,y+.38,z).subtract(cam.position),r=hit.length();
     if(r>best||Vector3.Dot(hit.scale(1/Math.max(r,.01)),forward)<.43)continue;
     // Require an unobstructed survey view; don't let the scanner see through a collision box.
     let blocked=false;
     for(let t=.12;t<r-.27&&!blocked;t+=.13){
       const p=cam.position.add(hit.scale(t/r));blocked=layout.solid.some(b=>p.x>b[0]&&p.y>b[1]&&p.z>b[2]&&p.x<b[3]&&p.y<b[4]&&p.z<b[5]);
     }
     if(blocked)continue;
     best=r;index=i;
   }
   return index;
 }
 function scan(){
   if(!ready)return;
   const i=nearest();
   if(i<0){note('Move toward an amber emitter and turn toward it to scan.');return;}
   scanned.add(i);surveyMeshes[i].setEnabled(false);get('Progress').textContent=scanned.size+' / '+survey.length+' sectors registered';
   note(scanned.size===survey.length?'Survey complete. Explore the rooftops or reset the route.':'Registered: '+survey[i].label);
   get('Progress').dataset.complete=String(scanned.size===survey.length);
   rigState.action('Inspect',.78);
 }
 function act(key:string){
   if(!ready)return;
   if(key==='scan'){scan();return;}if(key==='jump'){jump=true;return;}if(key==='aim'){aimToggle=!aimToggle;return;}
   if(key==='charge'){rigState.action('Reload',1.12);return;}
   if(key==='inspect'){rigState.action('Inspect',1.38);return;}
   if(key==='switch'&&rigState.action('Switch',.77))pendingMode=stageFrame+1;
 }
 function fieldInput(){
   const f=+keys.has('KeyW')+ +keys.has('ArrowUp')- +keys.has('KeyS')- +keys.has('ArrowDown');
   const s=+keys.has('KeyD')+ +keys.has('ArrowRight')- +keys.has('KeyA')- +keys.has('ArrowLeft');
   return {side:Math.sign(s),forward:Math.sign(f),sprint:keys.has('ShiftLeft')||keys.has('ShiftRight'),
           crouch:keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight')||touchCrouch.size>0,jump};
 }
 function preset(){
   const modes={
     sun:{bg:'#99A9B8',fog:'#A0ABB5',sun:'#FFF0D5',bounce:'#D3E2FA',key:1.91,fill:.93,exp:1.13},
     overcast:{bg:'#97A2A3',fog:'#9EA9AC',sun:'#E5EEF0',bounce:'#CDDDE1',key:1.45,fill:1.50,exp:1.22},
     dusk:{bg:'#5C677A',fog:'#647187',sun:'#FFD3AA',bounce:'#A1BCFF',key:1.65,fill:1.04,exp:1.26},
   };
   const m=modes[light];scene.fogDensity=light==='sun'?.0042:light==='overcast'?.011:.0069;scene.clearColor=Color4.FromHexString(m.bg+'FF');scene.fogColor=hex(m.fog);sun.diffuse=hex(m.sun);ambient.diffuse=hex(m.bounce);
   sun.intensity=m.key;ambient.intensity=m.fill;scene.imageProcessingConfiguration.exposure=m.exp;root.dataset.lighting=light;
 }
 function makeSurvey(){
   const yellow=drawMat(scene,'Analog survey beacon','#FFC476',true);
   for(const s of survey){
     const [x,y,z]=s.position;
     const marker=MeshBuilder.CreateCylinder('Survey emitter '+s.label,{height:.26,diameterTop:.18,diameterBottom:.47,tessellation:8},scene);
     marker.position.set(x,y+.28,z);marker.material=yellow;surveyMeshes.push(marker);
   }
   get('Progress').textContent=survey.length?'0 / '+survey.length+' sectors registered':'Free exploration';
 }
 function makeScene(){
   engine=new Engine(canvas,true,{alpha:false,stencil:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
   engine.setHardwareScalingLevel(Math.max(1,devicePixelRatio/1.35));
   scene=new Scene(engine);
   scene.setRenderingAutoClearDepthStencil(2,true,true,true);
   scene.fogMode=Scene.FOGMODE_EXP;scene.fogDensity=.0075;
   scene.imageProcessingConfiguration.contrast=1.13;
   cam=new FreeCamera('Dust Sector operator',v(0,1.67,0),scene);cam.inputs.clear();cam.minZ=.025;cam.maxZ=150;
   scene.activeCamera=cam;
   sun=new DirectionalLight('Dust key',v(-.46,-.84,-.31),scene);sun.position.set(23,30,20);
   ambient=new HemisphericLight('Sky wash',v(.13,1,-.2),scene);ambient.groundColor=hex('#98785F');
   shadows=new ShadowGenerator(1024,sun);shadows.usePercentageCloserFiltering=true;shadows.darkness=.42;shadows.frustumEdgeFalloff=.35;shadows.bias=.0011;shadows.normalBias=.018;
   sun.shadowMinZ=.5;sun.shadowMaxZ=95;sun.shadowFrustumSize=64;
   rigMount=new TransformNode('Scanner first-person camera mount',scene);rigMount.parent=cam;
   new ResizeObserver(()=>engine?.resize()).observe(viewport);
   if('IntersectionObserver' in window)new IntersectionObserver(a=>{visible=Boolean(a[0]?.isIntersecting);if(!visible)resetKeys();}).observe(viewport);
   else visible=true;
   engine.runRenderLoop(()=>tick());
 }
 function filterActors(){
  if(actorRoot)actorRoot.setEnabled(surveyMode);
  for(const r of sampleActorNodes){const visible=!actorRange||r.range===actorRange;r.node.setEnabled(visible);r.ref.hidden=!visible;}
  get('Readings').hidden=!surveyMode;
 }
 function updateReadings(){
   for(const e of sampleActorNodes){const r=Vector3.Distance(cam.position,e.node.position);e.ref.textContent=e.side.toUpperCase()+' · '+meters(r); }
 }
 async function toggleActors(checkbox:HTMLInputElement){
   surveyMode=checkbox.checked;root.dataset.demonstrators=String(surveyMode);
   get<HTMLSelectElement>('ActorRange').disabled=!surveyMode;
   if(actorRoot){filterActors();return;}
   if(!surveyMode||actorsLoaded||!layout.sample?.length)return;
   actorsLoaded=true;checkbox.disabled=true;
   try{
     const {pack}=await asset('characters/recon.glb');
     actorRoot=new TransformNode('Opt-in team visibility demonstrations',scene);
     for(const [i,r] of layout.sample.entries()){
       const actor=pack.instantiateModelsToScene(n=>n,true,{doNotInstantiate:true});
       const node=new TransformNode('Non-player distance reference '+i,scene);node.parent=actorRoot;node.position.set(...r.position);node.rotation.y=r.yaw??Math.PI;
       for(const item of actor.rootNodes)item.parent=node;
       const geometry=node.getChildMeshes().filter(o=>o.getTotalVertices()>0);
       const target=hex(hue[r.side]).toLinearSpace();
       for(const {material} of materialRecords(geometry,/^(?:Clone of )?rift_team_/i)){
         if(material instanceof PBRMaterial)material.albedoColor=target.clone();else material.diffuseColor=target.clone();
         material.emissiveColor=target.scale(.29);
       }
       for(const m of geometry){
        let n:typeof m.parent=m;
        while(n){
         const name=n.name.replace(/^Clone of /i,'');if(/^IFF_Symbol_/i.test(name)){if(m.material)m.material.alpha=1;m.setEnabled(name.toLowerCase().startsWith('iff_symbol_'+r.side+'_'));break;}n=n.parent;
        }
       }
       const name=i%2===0?/_idle$/i:/_walk$/i;
       const take=actor.animationGroups.find(a=>name.test(a.name))??actor.animationGroups[0];
       if(take){take.start(true,1,take.from,take.to);take.goToFrame(take.from+(take.to-take.from)*((i*.229)%1));}
       const ref=document.createElement('span');ref.className='p4-range '+r.side;get('Readings').append(ref);
       sampleActorNodes.push({node,side:r.side,ref,range:r.range??0});
     }
     filterActors();note('Opt-in training references are animated displays, not players or bots.');
   }catch(e){console.warn('RIFT display actors unavailable',e);checkbox.checked=false;actorsLoaded=false;surveyMode=false;root.dataset.demonstrators='false';note('Team display assets could not load. Traversal is still available.');}
   finally{checkbox.disabled=false;}
 }
 function tick(){
   if(!enabled()||!engine)return;
   const dt=Math.min(.125,Math.max(.001,engine.getDeltaTime()/1000));clock=dt;
   if(focused){
     walker.update(dt,fieldInput());jump=false;setCamera();
     const motion=walker.motion;
     if(walker.jumped)rigState.action('Jump',.38);
     else if(walker.landed)rigState.action('Land',.28);
     else if(motion==='Slide'&&get('Move').textContent!=='Slide')rigState.action('Slide',.62);
     const avoidingAim=motion==='Sprint'||motion==='Slide'||motion==='Jump';
     const state=rigState.tick(dt,!avoidingAim&&(aimHold||aimToggle)?'Aim':motion,reduced);
     const move=Math.hypot(walker.vx,walker.vz), time=rigState.clock;
     const sway=reduced?0:Math.min(1,move/5)*(1-.88*aim);
     const modelScale=.845+.075*aim;
     rigMount.scaling.setAll(modelScale);
     // Compensate depth about the display center instead of scaling about the viewer.
     rigMount.position.set(Math.sin(time*7.5)*.012*sway,-.055+.032*aim+Math.cos(time*14)*.009*sway,.46*(1-modelScale));
     rigMount.rotation.set(Math.sin(time*14)*.008*sway,0,Math.sin(time*7)*.017*sway);
     get('Move').textContent=walker.crouched&&motion==='Walk'?'Crouch':motion;
     get('Clip').textContent=state==='Reload'?'Recharge':state;
     root.dataset.animation=state;root.dataset.move=motion;root.dataset.position=[walker.x,walker.y,walker.z].map(n=>n.toFixed(3)).join(',');
     root.dataset.viewAngle=walker.yaw.toFixed(4)+','+pitch.toFixed(4);root.dataset.motionReduced=String(reduced);root.dataset.grounded=String(walker.grounded);root.dataset.crouched=String(walker.crouched);
     if(pendingMode&&state!=='Switch'){scannerMode=1-scannerMode;applyMode();pendingMode=0;}
     const nearby=nearest();
     if(nearby>=0)get('Action').textContent='E / Scan '+survey[nearby].label;
     else get('Action').textContent='';
   }
   stageFrame++;scene.render();frames++;const raw=engine.getDeltaTime();
   if(raw>0&&raw<8000)fpsSmooth=fpsSmooth?fpsSmooth*.90+.10*raw:raw;
   if(performance.now()-fpsTime>500){
     fpsTime=performance.now();get('Perf').textContent=fpsSmooth?(1000/fpsSmooth).toFixed(0)+' fps':'– fps';
     root.dataset.frames=String(frames);
     if(surveyMode)updateReadings();
   }
 }
 async function setup(){
   if(ready)return;
   status('loading','Loading Dust Sector, traversal bounds, and the scanner rig…');open.disabled=true;viewport.hidden=false;
   try{
     if(!engine)makeScene();
     const data=await req('maps/dust/arena.json');if(!data.ok)throw Error('Arena collision layout unavailable');
     const body=await data.json();layout=validateLayout(body) as DustLayout;
     if(layout.survey){if(!Array.isArray(layout.survey)||layout.survey.length>8||layout.survey.some(s=>typeof s.label!=='string'||s.label.length>60||!Array.isArray(s.position)||s.position.length!==3||s.position.some(n=>typeof n!=='number'||!Number.isFinite(n))))throw Error('Invalid survey points');survey=layout.survey;}
     const [arena,rig]=await Promise.all([asset('maps/dust/arena.glb'),asset('lab/phase04/viewmodel.glb')]);
     arena.pack.addAllToScene();rig.pack.addAllToScene();
     renderAll=rig.pack.meshes.filter(n=>n.getTotalVertices()>0);
     for(const m of arena.pack.meshes.filter(n=>n.getTotalVertices()>0)){m.receiveShadows=true;shadows?.addShadowCaster(m);}
     for(const n of rig.pack.rootNodes)n.parent=rigMount;
     for(const m of renderAll){m.renderingGroupId=2;m.receiveShadows=false;m.alwaysSelectAsActiveMesh=true;}
     scannerTone=materialRecords(renderAll,/^rift_vm_team_/i);
     scannerPresets=materialRecords(renderAll,/^rift_vm_(?:screen|mode|charge|scanner_tracer)/i);
     const clips=new Map<Clip,AnimationGroup>();
     for(const g of rig.pack.animationGroups){const known=clipNames.find(name=>g.name.replace(/^.*\|/,'').toLowerCase()===name.toLowerCase());if(known)clips.set(known,g);}
     rigState=new RigState(clips);
     rigState.start('Idle',true);
     rigMount.scaling.setAll(.845);rigMount.position.set(0,-.055,.46*(1-.845));
     sun.shadowEnabled=shadowDetail;
     walker=new Walker(layout);setCamera();preset();applyTeam();applyMode();makeSurvey();
     get<HTMLInputElement>('Actors').disabled=!layout.sample?.length;
     ready=true;root.dataset.frames='0';root.dataset.demonstrators='false';root.dataset.animations=String(clips.size);
     get('Start').hidden=false;get('Settings').hidden=false;open.hidden=true;
     status('live','Dust Sector traversal · Single-person local playtest. No combat, network or bots.');
   }catch(e){
     console.warn('Dust Sector is unavailable:',e);viewport.hidden=true;status('unavailable','The live test could not start. This needs a WebGL browser and the packaged Dust Sector files.');
     if(engine)engine.dispose();engine=undefined;open.disabled=false;open.hidden=false;
   }
 }
 const keyNames=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftRight','ShiftLeft','ControlLeft','ControlRight','KeyC','Space','KeyE','KeyF','KeyR','KeyQ','KeyI']);
 window.addEventListener('keydown',e=>{
   if(!enabled()||!focused||!keyNames.has(e.code)||/^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test((e.target as HTMLElement).tagName))return;
   e.preventDefault();keys.add(e.code);if(e.repeat)return;
   const action:{[key:string]:string}={Space:'jump',KeyE:'scan',KeyR:'charge',KeyQ:'switch',KeyI:'inspect',KeyF:'aim'};
   if(action[e.code])act(action[e.code]);
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 window.addEventListener('blur',resetKeys);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)resetKeys();});
 document.addEventListener('pointerlockchange',()=>{
   if(document.pointerLockElement===canvas){lockedAt=performance.now();root.dataset.input='pointerlock';get('Start').hidden=true;}
   else if(root.dataset.input==='pointerlock'){resetKeys();focused=false;root.dataset.input='paused';get('Start').textContent='Resume exploration';get('Start').hidden=false;}
 });
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&enabled()&&performance.now()-lockedAt>90)moveLook(e.movementX,e.movementY);});
 canvas.addEventListener('pointerdown',e=>{
   if(!ready)return;if(!focused){captureInput();return;}
   if(e.button===2){aimHold=true;e.preventDefault();return;}
   if(document.pointerLockElement!==canvas){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}
 });
 canvas.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   moveLook(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 window.addEventListener('pointerup',e=>{if(e.button===2)aimHold=false;if(drag?.id===e.pointerId)drag=undefined;});
 canvas.addEventListener('pointercancel',()=>{drag=undefined;});
 canvas.addEventListener('dblclick',()=>captureInput());
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 get('Start').onclick=captureInput;open.onclick=()=>void setup();
 get('Reset').onclick=()=>{
   if(!ready)return;
   walker.reset();resetKeys();pitch=aim=0;aimToggle=false;setCamera();scanned.clear();surveyMeshes.forEach(n=>n.setEnabled(true));note('');
   get('Progress').textContent=survey.length?'0 / '+survey.length+' sectors registered':'Free exploration';get('Progress').dataset.complete='false';
 };
 get<HTMLInputElement>('Fov').oninput=e=>{fov=Number((e.currentTarget as HTMLInputElement).value);get('FovValue').textContent=fov+'°';if(ready)setCamera();};
 get<HTMLInputElement>('Sensitivity').oninput=e=>{sensitivity=Number((e.currentTarget as HTMLInputElement).value)/100;get('SensitivityValue').textContent=sensitivity.toFixed(2)+'×';};
 const rm=get<HTMLInputElement>('Reduce');rm.checked=reduced;rm.onchange=()=>{reduced=rm.checked;root.dataset.motionReduced=String(reduced);};
 get<HTMLSelectElement>('Team').onchange=e=>{team=(e.currentTarget as HTMLSelectElement).value as Team;applyTeam();};
 get<HTMLSelectElement>('Detail').onchange=e=>{shadowDetail=(e.currentTarget as HTMLSelectElement).value==='soft';if(sun)sun.shadowEnabled=shadowDetail;root.dataset.shadows=String(shadowDetail);};
 get<HTMLSelectElement>('Lighting').onchange=e=>{light=(e.currentTarget as HTMLSelectElement).value as Light;preset();};
 get<HTMLInputElement>('Actors').onchange=e=>void toggleActors(e.currentTarget as HTMLInputElement);
 get<HTMLSelectElement>('ActorRange').onchange=e=>{actorRange=Number((e.currentTarget as HTMLSelectElement).value);root.dataset.actorRange=String(actorRange);filterActors();};
 for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p4-key]')){
   const code=b.dataset.p4Key!;
   b.onpointerdown=e=>{if(!focused)captureInput();b.setPointerCapture(e.pointerId);keys.add(code);if(code==='KeyC')touchCrouch.add(e.pointerId);e.preventDefault();};
   b.onpointerup=b.onpointercancel=e=>{keys.delete(code);touchCrouch.delete(e.pointerId);};
 }
 for(const b of root.querySelectorAll<HTMLButtonElement>('[data-p4-action]'))b.onclick=()=>{if(!focused)captureInput();act(b.dataset.p4Action!);};
 const linked=()=>{if(location.hash==='#'+root.id&&!open.disabled&&!ready)open.click();};
 window.addEventListener('hashchange',linked);linked();
}

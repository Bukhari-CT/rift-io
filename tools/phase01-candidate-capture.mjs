// Isolated, loopback-only first-party Babylon evidence fixture. No account, network asset, or public deployment.
import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root=process.cwd();
const toolkit='/workspace/scratch/3f328491ae00/qissa-lab/english/lemo/toolkit/node_modules/playwright-core/index.mjs';
const packaged='/workspace/scratch/3f328491ae00/qissa-lab/english/lemo/runtime/node_modules/@sparticuz/chromium/build/index.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??pathToFileURL(toolkit).href);
const exec=process.env.CHROMIUM??await (await import(pathToFileURL(packaged).href)).default.executablePath();
const args=process.argv.slice(2);
const output=resolve(args.find(x=>x.startsWith('--out='))?.slice(6)??'../rift-phase01-sourcing/qa/babylon');
const size=Number(args.find(x=>x.startsWith('--size='))?.slice(7)??640);
assert(Number.isInteger(size)&&size>=256&&size<=1600,'Invalid screenshot size');
const ids=args.filter(x=>!x.startsWith('--'));
const wanted=ids.length?ids:['danly-suit','danly-gear','bamen'];
const assetMap=new Map();
for(const id of wanted){
 assert(/^[a-z0-9-]+$/.test(id),'Candidate id must be a local slug');
 const override=args.find(x=>x.startsWith('--model='+id+'='))?.slice(9+id.length);
 const file=resolve(override??'public/lab/phase01/'+id+'/model.glb');
 const yawOverride=args.find(x=>x.startsWith('--yaw='+id+'='))?.slice(7+id.length);
 let review;
 try{review=JSON.parse(await readFile(resolve('../rift-phase01-sourcing/qa/'+id+'/inspection.json'),'utf8'));}catch{}
 const yaw=Number(yawOverride??review?.render?.face_yaw_degrees??review?.renders?.face_yaw_degrees??0);
 assert(Number.isFinite(yaw),'Yaw must be numeric');
 try{await stat(file);}catch{console.warn('Missing input, skipped:',id);continue;}
 const bytes=await readFile(file);
 assert(bytes.readUInt32LE(0)===0x46546c67&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length&&bytes.readUInt32LE(16)===0x4e4f534a,id+' is not a valid GLB header');
 const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 assert([...(doc.buffers??[]),...(doc.images??[])].every(x=>!x.uri),id+' must be local and embedded-only');
 assert(!(doc.extensionsUsed??[]).some(x=>['KHR_draco_mesh_compression','KHR_texture_basisu','EXT_meshopt_compression','KHR_audio','MSFT_audio_emitter','KHR_interactivity'].includes(x)),id+' requires a decoder or extension not allowed in this offline fixture');
 const primitiveModes={};let triangleInstances=0;
 for(const node of doc.nodes??[]){
  if(node.mesh===undefined)continue;
  for(const p of doc.meshes[node.mesh].primitives){
   const mode=p.mode??4, count=doc.accessors[p.indices??p.attributes.POSITION].count;
   primitiveModes[mode]=(primitiveModes[mode]??0)+1;
   if(mode===4)triangleInstances+=Math.floor(count/3);
   else if(mode===5||mode===6)triangleInstances+=Math.max(0,count-2);
  }
 }
 assetMap.set(id,{file,bytes,yaw,sha256:createHash('sha256').update(bytes).digest('hex'),triangleInstances,primitiveModes,
  nodes:doc.nodes?.length??0,meshes:doc.meshes?.length??0,materials:doc.materials?.length??0,images:doc.images?.length??0,textures:doc.textures?.length??0,
  skins:(doc.skins??[]).map(x=>x.joints.length),clips:(doc.animations??[]).map((x,i)=>x.name??'clip-'+i)});
}
assert(assetMap.size,'No local candidate GLBs were supplied or available.');
const html='<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222933}canvas{display:block;width:'+size+'px;height:'+size+'px}</style><canvas id="view" width="'+size+'" height="'+size+'"></canvas><script type="module" src="/@id/phase01-capture-entry"></script>';
const code=`
import { Engine, Scene, FreeCamera, Camera, Color3, Color4, DirectionalLight, HemisphericLight, Matrix, Vector3, SceneLoader } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
const views={front:[0,0,1],side:[1,0,0],rear:[0,0,-1],three:[.698,.12,.716]};
const engine=new Engine(document.querySelector('canvas'),true,{preserveDrawingBuffer:true,alpha:false,stencil:true});
engine.setHardwareScalingLevel(1);
const gl=engine._gl, ext=gl.getExtension('WEBGL_debug_renderer_info');
const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
let scene,camera,studio;
const raf=()=>new Promise(r=>requestAnimationFrame(r));
window.openAsset=async(id,yaw)=>{
 scene?.dispose();scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor=new Color4(.051,.063,.082,1);
 scene.imageProcessingConfiguration.exposure=1.13;
 scene.imageProcessingConfiguration.contrast=1.08;
 camera=new FreeCamera('comparison',Vector3.Zero(),scene);camera.mode=Camera.ORTHOGRAPHIC_CAMERA;scene.activeCamera=camera;camera.inputs.clear();
 const hemi=new HemisphericLight('neutral studio',new Vector3(0,1,0),scene);hemi.intensity=.68;hemi.groundColor=new Color3(.58,.63,.7);
 const key=new DirectionalLight('Key',Vector3.Zero(),scene);key.diffuse=new Color3(1,.96,.91);key.intensity=2.2;
 const fill=new DirectionalLight('Fill',Vector3.Zero(),scene);fill.diffuse=new Color3(.91,.96,1);fill.intensity=.8;
 const rim=new DirectionalLight('Rim',Vector3.Zero(),scene);rim.diffuse=new Color3(.9,.95,1);rim.intensity=1.5;
 const pack=await SceneLoader.LoadAssetContainerAsync('/asset/',id+'.glb',scene,undefined,'.glb');
 pack.addAllToScene();for(const g of pack.animationGroups)g.stop();
 // Never use world bounds that include anonymous helper/non-render meshes.
 const meshes=pack.meshes.filter(m=>m.getTotalVertices()>0&&m.isEnabled());
 if(!meshes.length)throw Error('No renderable meshes');
 for(const mesh of meshes)mesh.computeWorldMatrix(true);
 const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
 for(const mesh of meshes){const b=mesh.getBoundingInfo().boundingBox;min.minimizeInPlace(b.minimumWorld);max.maximizeInPlace(b.maximumWorld);}
 const center=min.add(max).scale(.5), dimensions=max.subtract(min);
 const span=1.20*Math.max(dimensions.y,Math.hypot(dimensions.x,dimensions.z)), distance=dimensions.length()*3.20;
 if(!Number.isFinite(span)||span<=0)throw Error('Invalid mesh bounds');
 const half=span/2;camera.orthoLeft=-half;camera.orthoRight=half;camera.orthoTop=half;camera.orthoBottom=-half;
 camera.minZ=Math.max(distance*.0005,.00001);camera.maxZ=distance*10;
 studio={center,dimension:dimensions,span,distance,yaw:yaw*Math.PI/180,key,fill,rim};
 window.setAngle('front');
 await scene.whenReadyAsync();
 for(let i=0;i<7;i++){await raf();scene.render();}
 return {renderer,webGL:engine.webGLVersion,width:engine.getRenderWidth(),height:engine.getRenderHeight(),meshesWithVertices:meshes.length,
   vertices:meshes.reduce((s,m)=>s+m.getTotalVertices(),0),activeMeshes:scene.getActiveMeshes().length,
   center:center.asArray(),bounds:dimensions.asArray(),orthoSpan:span,skinJoints:pack.skeletons.map(s=>s.bones.length),
   animationGroups:pack.animationGroups.map(x=>x.name),visibleTextureObjects:pack.textures.length,readyTextureObjects:pack.textures.filter(t=>t.isReady()).length};
};
window.setAngle=(view)=>{
 const s=studio;
 const pos=Vector3.TransformNormal(Vector3.FromArray(views[view]),Matrix.RotationY(s.yaw));
 const rotation=Math.atan2(pos.x,pos.z);const az=Matrix.RotationY(rotation);
 camera.position=s.center.add(pos.scale(s.distance));camera.setTarget(s.center);
 s.key.direction=Vector3.TransformNormal(new Vector3(.8,-1.35,-1.5).normalize(),az);
 s.fill.direction=Vector3.TransformNormal(new Vector3(-1.4,-.65,-.55).normalize(),az);
 s.rim.direction=Vector3.TransformNormal(new Vector3(-.85,-1.1,1.10).normalize(),az);
 scene.render();
};
window.measure=async(n)=>{
 const frames=[], cpu=[];let prev=await raf();
 for(let i=0;i<n;i++){const ts=await raf(),start=performance.now();scene.render();cpu.push(performance.now()-start);frames.push(ts-prev);prev=ts;}
 return {samples:frames.length,frameIntervalsMs:frames,cpuRenderSubmissionMs:cpu};
};
`;
const plugin={
 name:'phase01-local-capture',
 resolveId(id){if(id==='phase01-capture-entry')return id;},
 load(id){if(id==='phase01-capture-entry')return code;},
 configureServer(v){
  v.middlewares.use((req,res,next)=>{
   const p=new URL(req.url,'http://127.0.0.1').pathname;
   if(p==='/fixture'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(html);}
   const name=/^\/asset\/([a-z0-9-]+)\.glb$/.exec(p)?.[1];
   if(!name)return next();
   const a=assetMap.get(name);if(!a){res.statusCode=404;return res.end();}
   res.setHeader('content-type','model/gltf-binary');res.end(a.bytes);
  });
 },
};
const server=await createServer({root,configFile:false,plugins:[plugin],server:{host:'127.0.0.1',port:0},optimizeDeps:{include:['@babylonjs/core','@babylonjs/loaders/glTF'],noDiscovery:true}});
await server.listen();
const browser=await chromium.launch({executablePath:exec,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--enable-gpu','--ignore-gpu-blocklist']});
const quant=(series,p)=>[...series].sort((a,b)=>a-b)[Math.floor((series.length-1)*p)];
const evidence=[];
try{
 const address=server.httpServer.address(), origin='http://127.0.0.1:'+address.port;
 for(const [id,a] of assetMap){
  const page=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
  const errors=[], warnings=[], requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push(m.text());});
  await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin||u.protocol==='data:'?r.continue():r.abort();});
  await page.goto(origin+'/fixture');
  await page.waitForFunction(()=>!!window.openAsset,{},{timeout:30000});
  const live=await page.evaluate(({id,yaw})=>window.openAsset(id,yaw),{id,yaw:a.yaw});
  const capture={};await mkdir(join(output,id),{recursive:true});
  for(const view of ['front','side','rear','three']){
   await page.evaluate(v=>window.setAngle(v),view);
   const png=await page.locator('#view').screenshot({animations:'disabled',path:join(output,id,view+'.png')});
   capture[view]={file:id+'/'+view+'.png',bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')};
  }
  assert.equal(new Set(Object.values(capture).map(x=>x.sha256)).size,4,id+' angle renders unexpectedly match');
  const raw=await page.evaluate(()=>window.measure(32));
  const {bytes,file,...inventory}=a;
  evidence.push({id,input:basename(file),bytes:bytes.length,inventory,live,capture,errors,warnings,
   softwarePerformance:{samples:raw.samples,medianFrameIntervalMs:quant(raw.frameIntervalsMs,.5),p95FrameIntervalMs:quant(raw.frameIntervalsMs,.95),medianCpuRenderSubmissionMs:quant(raw.cpuRenderSubmissionMs,.5),...raw}});
  const external=requests.filter(x=>{const u=new URL(x);return u.origin!==origin&&u.protocol!=='data:';});
  assert.deepEqual(external,[],id+' requested an external resource');
  assert.deepEqual(errors,[],id+' page errors');
  await page.close();
  console.log(id,live.renderer,inventory.triangleInstances+' triangles',live.meshesWithVertices+' visible mesh objects',a.yaw+'° yaw');
 }
 await writeFile(join(output,'babylon-evidence.json'),JSON.stringify({method:'Actual Babylon.js rest-pose orthographic screenshots; normalized framing; isolated Chromium loopback with SwiftShader; timings are fixture-only, not physical hardware or game FPS.',evidence},null,2)+'\n');
}finally{await browser.close();await server.close();}

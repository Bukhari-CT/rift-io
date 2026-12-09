import { Color3, DynamicTexture, Mesh, MeshBuilder, PointLight, Scene, ShaderMaterial, StandardMaterial, Vector3, VertexData, type AbstractMesh } from '@babylonjs/core';
export type ArenaLight='sun'|'overcast'|'dusk';
const v=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const rgb=(c:string)=>Color3.FromHexString(c);
export function applyArenaArt(scene:Scene,lowDetail=false,arenaMeshes?:readonly AbstractMesh[]){
 const base=arenaMeshes??scene.meshes.filter(m=>m.getTotalVertices()>0);
 const sky=MeshBuilder.CreateSphere('Desert atmosphere',{diameter:205,segments:20},scene);
 sky.infiniteDistance=true;sky.isPickable=false;sky.alwaysSelectAsActiveMesh=true;
 const skyShader=new ShaderMaterial('Dust horizon',scene,{
 vertexSource:`precision highp float; attribute vec3 position; uniform mat4 worldViewProjection;
 varying vec3 ray; void main(){ray=position; gl_Position=worldViewProjection*vec4(position,1.);}`,
 fragmentSource:`precision mediump float; varying vec3 ray; uniform vec3 high,low,glow,sunDir; uniform float haze,weather;
 float hash(vec2 p){return fract(sin(dot(p,vec2(31.27,73.21)))*3817.15);}
 float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.,1.)),f.x),f.y);}
 void main(){vec3 d=normalize(ray);float y=max(d.y,0.);float f=smoothstep(-.025,.61,d.y);vec3 c=mix(low,high,pow(f,.65));
 vec2 uv=d.xz/max(.085,d.y+.24);uv=uv*vec2(1.7,2.5)+vec2(2.8,8.1);
 float layer=noise(uv)*.62+noise(uv*2.4)*.25+noise(uv*5.2)*.13;
 float clouds=smoothstep(.52-.13*weather,.73,layer)*smoothstep(.025,.15,y)*(1.-smoothstep(.63,1.,y));
 c=mix(c,low*.77+glow*.22,clouds*(.26+.25*weather));
 float sun=max(dot(d,normalize(sunDir)),0.);
 c=mix(c,glow,pow(sun,11.)*haze*.45);c=mix(c,vec3(1.,.86,.63),smoothstep(.9987,.99935,sun)*(1.-weather)*.82);
 gl_FragColor=vec4(c,1.);}`
 },{attributes:['position'],uniforms:['worldViewProjection','high','low','glow','sunDir','haze','weather']});
 skyShader.backFaceCulling=false;skyShader.disableDepthWrite=true;sky.material=skyShader;
 const silhouettes:StandardMaterial[]=[];
 function ridge(id:number,radius:number,bottom:number,amplitude:number,n:number){
 const m=new Mesh('Eroded mesa ridge '+id,scene),pos:number[]=[],indices:number[]=[],norm:number[]=[],color:number[]=[];
 const h=(i:number)=>{const a=(i%n)/n*6.2831853,plate=Math.pow(Math.max(0,Math.sin(a*(3+id)+.78+id)),.44);return 1.6+amplitude*(plate*.62+.24*(.5+.5*Math.sin(a*(13+id)+id))+.14*Math.pow(Math.max(0,Math.sin(a*23.+id)),4));};
 for(let i=0;i<=n;i++){
 const a=(i%n)/n*Math.PI*2,r=radius+1.9*Math.sin(a*11+id)+1.3*Math.sin(a*17+id*.6),x=Math.sin(a)*r,z=Math.cos(a)*r+4,top=h(i),face=.84+.13*Math.sin(a*19+id)+.03*Math.cos(a*31);
 pos.push(x,bottom,z,x*.989,top*.53,z*.989,x*.971,top,z*.971);color.push(.78,.75,.75,1,face,face,face,1,Math.min(1,face+.14),Math.min(1,face+.12),Math.min(1,face+.10),1);
 if(i<n){const k=i*3;indices.push(k,k+1,k+3,k+3,k+1,k+4,k+1,k+2,k+4,k+4,k+2,k+5);}
 }
 VertexData.ComputeNormals(pos,indices,norm);
 const d=new VertexData();d.positions=pos;d.indices=indices;d.normals=norm;d.colors=color;d.applyToMesh(m);
 const mat=new StandardMaterial('Dust haze ridge '+id,scene);mat.disableLighting=true;mat.backFaceCulling=false;mat.specularColor=Color3.Black();mat.fogEnabled=false;m.material=mat;
 m.isPickable=false;m.freezeWorldMatrix();silhouettes.push(mat);return m;
 }
 ridge(0,41,-2.2,8,114);ridge(1,66,-3.2,13,134);const back=ridge(2,93,-4.2,18.5,142);
 function practical(name:string,p:Vector3,range:number,tone:string,region:[number,number,number,number]){
 const l=new PointLight(name,p,scene);l.diffuse=rgb(tone);l.specular=Color3.Black();l.range=range;l.radius=.45;
 const [x0,x1,z0,z1]=region;
 l.includedOnlyMeshes=base.filter(m=>{const b=m.getBoundingInfo().boundingBox;return b.minimumWorld.x<x1&&b.maximumWorld.x>x0&&b.minimumWorld.z<z1&&b.maximumWorld.z>z0&&b.minimumWorld.y<4.35;});if(!l.includedOnlyMeshes.length)l.setEnabled(false);return l;
 }
 const ar=practical('Archive shaded practical',v(-10.85,3.21,1.8),6.85,'#FBD3A1',[-14.7,-4.6,-5.5,11]);
 const rel=practical('Relay service practical',v(9.8,3.17,14.1),6.1,'#F9D9AB',[5.65,14.3,10,19.3]);
 // Visual-only contact masks for the original licensed props. No collision edits.
 const tex=new DynamicTexture('Dust soft contact',64,scene,false);
 const ctx=tex.getContext(),g=ctx.createRadialGradient(32,32,7,32,32,32);
 g.addColorStop(0,'rgba(44,26,13,.49)');g.addColorStop(.55,'rgba(44,26,13,.30)');g.addColorStop(1,'rgba(44,26,13,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);tex.hasAlpha=true;tex.update();
 const contacts=new StandardMaterial('Dust ambient contact',scene);contacts.diffuseTexture=tex;contacts.useAlphaFromDiffuseTexture=true;contacts.disableLighting=true;contacts.emissiveColor=rgb('#826447');contacts.specularColor=Color3.Black();contacts.backFaceCulling=false;
 const patches=[[-3.93,-7.6,3.1,2.95],[3.7,-4.62,2.25,2.5],[4.0,-5.66,2.75,2.65],[10.3,-5.8,4.45,5.2],[12.4,3.5,4.45,4.65],[-8.8,15.98,4.65,5.9],[-3.9,13.4,1.8,2.23],[3.45,14.6,2.25,2.8],[-10,-4.5,12.3,1.75],[-4.62,3.2,1.26,15.3],[8.9,9.9,7.85,1.9]];
 const beds=patches.map(([x,z,w,d],i)=>{const m=MeshBuilder.CreateGround('Dust contact '+i,{width:w,height:d},scene);m.position.set(x,.015+i*.0001,z);m.material=contacts;return m;});
 const merged=Mesh.MergeMeshes(beds,true);if(merged){merged.name='Dust terrain contact detail';merged.isPickable=false;merged.freezeWorldMatrix();}
 // Shared visual lexicon for the three navigation anchors.
 function plaque(name:string,code:string,line:string,p:Vector3,rotation:number,width:number,tone:string){
  const canvas=new DynamicTexture(name+' stencil',{width:512,height:192},scene,true);
  const c=canvas.getContext();
  c.fillStyle='#26312d';c.fillRect(0,0,512,192);
  c.fillStyle=tone;c.fillRect(0,0,17,192);c.fillRect(472,134,40,5);
  c.fillStyle='#6b7770';c.font='bold 20px monospace';c.fillText(code,40,45);
  c.fillStyle='#f5ecd4';c.font='bold 53px sans-serif';c.fillText(line,37,113,440);
  c.fillStyle='#a6b0a3';c.font='bold 18px monospace';c.fillText('DUST SECTOR / LOCAL GRID',40,155);
  canvas.update();
  const m=MeshBuilder.CreatePlane(name,{width,height:width*.375},scene);
  m.position.copyFrom(p);m.rotation.y=rotation;m.isPickable=false;
  const mat=new StandardMaterial(name+' plate',scene);mat.diffuseTexture=canvas;mat.emissiveTexture=canvas;mat.emissiveColor=rgb('#96918A');mat.disableLighting=true;mat.specularColor=Color3.Black();m.material=mat;m.freezeWorldMatrix();
 }
 plaque('Archive exterior marker','WEST / 01','ARCHIVE',v(-7.15,2.39,-5.218),0,2.36,'#71B7F9');
 plaque('Relay exterior marker','EAST / 02','RELAY HOUSE',v(8.7,3.35,10.283),0,3.61,'#FFA76C');
 plaque('Yard orientation marker','NORTH / 03','DUST GATE',v(0,3.2,23.46),0,4.09,'#CFE476');
 const formats={
 sun:{hi:'#6594C7',lo:'#D3B697',gl:'#FFE6BE',r:['#998579','#B29783','#C2A88D'],h:.77,w:.11,s:[-.48,.82,.31],a:.95,b:.85},
 overcast:{hi:'#8F9DA8',lo:'#B9B1A0',gl:'#F2D8B8',r:['#928D85','#A9A091','#ACA79D'],h:.51,w:.71,s:[-.48,.82,.31],a:1.2,b:1.08},
 dusk:{hi:'#516791',lo:'#C2A38E',gl:'#FFD2A0',r:['#746979','#8F7C83','#A98C83'],h:.96,w:.18,s:[-.82,.23,.48],a:1.9,b:1.5}};
 function setLightingMode(mode:ArenaLight='sun'){
 const f=formats[mode];skyShader.setColor3('high',rgb(f.hi));skyShader.setColor3('low',rgb(f.lo));skyShader.setColor3('glow',rgb(f.gl));
 skyShader.setFloat('haze',f.h);skyShader.setFloat('weather',f.w);skyShader.setVector3('sunDir',v(...f.s as [number,number,number]));
 silhouettes.forEach((m,i)=>m.emissiveColor=rgb(f.r[i]));ar.intensity=f.a;rel.intensity=f.b;
 }
 function setLowDetail(low:boolean){back.setEnabled(!low);}
 setLightingMode();setLowDetail(lowDetail);return {setLightingMode,setLowDetail};
}

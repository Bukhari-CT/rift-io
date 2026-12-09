import './style.css';
import {mountCandidates} from './candidates';
import {mountPhase02} from './phase02';
import {mountPhase03} from './phase03';
import {mountPhase04} from './phase04';
import {Lab,MODES,type Mode,type Team,type Angle} from './lab';
document.documentElement.dataset.riftBooted='1'; // modules loaded; later failures are reported by their own handlers
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
type Stats={bytes:number;tris:number;materials:number;meshes:number;skins:number;joints:number;animations:string[];textures:number;file:string};
type Reference={file:string;name:string;angle?:Angle;team?:Team;kind:'image'|'video'};
type Proof={models:Record<Mode,Stats>;references:Record<Mode,Reference[]>};
const preset:Proof={models:{} as Proof['models'],references:{recon:[],viewmodel:[],station:[]}};
let proof:Proof=preset,lab:Lab|undefined,mode:Mode='recon',team:Team='neutral',angle:Angle='three',playing=true,epoch=0,loaded=false;
const kits=()=>Array.from(document.querySelectorAll<HTMLInputElement>('[data-kit]'));
const choices=<K extends string>(selector:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const base=import.meta.env.BASE_URL;
void mountCandidates($('candidateReview'),base);
void mountPhase02($('phase02Review'),base);
mountPhase03($('phase03Review'),base);
mountPhase04($('phase04Review'),base);
function value(id:string,s:string){const n=$(id);if(n.textContent!==s)n.textContent=s;}
function hide(id:string,hidden:boolean){$(id).hidden=hidden;}
function teamPressed(){choices('[data-team]').forEach(b=>b.setAttribute('aria-pressed',String(team===b.dataset.team)));}
function anglePressed(){choices('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(angle===b.dataset.angle)));}
function statCard(){
 const s=proof.models[mode];const pairs=s?[['Model size',(s.bytes/1024/1024).toFixed(2)+' MB'],['Triangles',s.tris.toLocaleString()],['Mesh primitives',String(s.meshes)],['Materials / textures',s.materials+' / '+s.textures],['Skins / joints',s.skins+' / '+s.joints],['Animation clips',String(s.animations.length)]]:[['Model','Inventory unavailable']];
 $('stats').replaceChildren(...pairs.flatMap(([a,b])=>{const k=document.createElement('dt'),v=document.createElement('dd');k.textContent=a;v.textContent=b;return [k,v]}));
 const dl=$<HTMLAnchorElement>('download');if(s){dl.href=base+'lab/models/'+s.file;dl.download=s.file;dl.hidden=false;}else dl.hidden=true;
}
function stageMeta(){
 const next=MODES[mode];value('sceneTitle',next.title);value('sceneSub',next.sub);value('stageAsset',next.code);document.title=next.title+' · RIFT.io';
 choices('[data-mode]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.mode===mode)));
}
function setReference(ref:Reference){
 const pic=$<HTMLImageElement>('still'),vid=$<HTMLVideoElement>('recording');
 const route=base+ref.file;
 if(ref.kind==='video'){pic.hidden=true;vid.hidden=false;vid.src=route;vid.load();}
 else{vid.pause();vid.hidden=true;vid.removeAttribute('src');pic.src=route;pic.alt='Actual model render: '+ref.name;pic.hidden=false;}
 value('stageMode',ref.kind==='video'?'RENDERED MOTION':'BLENDER RENDER');
 value('viewHint','PRE-RENDERED FROM THE PRODUCTION MODEL');
 if(ref.team){team=ref.team;teamPressed();}
 if(ref.angle){angle=ref.angle;anglePressed();}
}
function fallback(){
 hide('fallback',false);hide('view',true);hide('loading',true);hide('cameraControls',true);
 hide('renderPanel',true);hide('kitPanel',true);hide('motionPanel',true);value('modeBadge','RENDERED REFERENCES');
 value('footerStatus','Live 3D requires WebGL');
 const refs=proof.references[mode]??[];
 const images=refs.filter(x=>x.kind==='image');
 const visibleTeam=new Set(images.map(r=>r.team).filter(Boolean));
 const hasTeams=mode==='recon'&&['blue','red','neutral'].every(t=>visibleTeam.has(t as Team));
 hide('teamPanel',!hasTeams);hide('angles',mode!=='recon'||!images.some(x=>x.angle==='front'));
 if(mode==='recon'){
   choices('[data-angle]').forEach(b=>b.hidden=!images.some(x=>x.angle===b.dataset.angle&&(x.team??'neutral')===team));
 }
 hide('fallbackPanel',!refs.length);
 const opts=$('gallery');opts.replaceChildren(...refs.map(r=>{const b=document.createElement('button');b.type='button';b.textContent=r.name;b.onclick=()=>setReference(r);return b;}));
 const initial=(mode==='recon'?images.find(x=>x.team===team&&x.angle==='three'):undefined)??images[0]??refs[0];
 if(initial){setReference(initial);value('fallbackNotice','');}
 else{hide('still',true);hide('recording',true);value('fallbackNotice','This browser has no WebGL. No pre-rendered reference is packaged for this mode. The GLB can still be downloaded.');}
}
async function selectMode(m:Mode){
 mode=m;const n=++epoch;stageMeta();statCard();
 if(!lab){fallback();return;}
 loaded=false;hide('loading',false);value('loading','Loading the '+MODES[mode].title.toLowerCase()+'…');hide('view',false);hide('fallback',true);
 value('modeBadge','BABYLON.JS / LIVE 3D');value('stageMode','LIVE 3D');value('footerStatus','Live Babylon.js review');
 hide('teamPanel',m!=='recon');hide('kitPanel',m!=='recon');hide('angles',m!=='recon');
 hide('cameraControls',false);$<HTMLButtonElement>('rotate').hidden=m==='viewmodel';
 hide('renderPanel',false);hide('fallbackPanel',true);hide('motionPanel',true);
 value('viewHint',m==='viewmodel'?'FIRST-PERSON CAMERA · USE ZOOM CONTROLS':'DRAG TO ORBIT · SCROLL TO ZOOM');
 try{
  const ok=await lab.setMode(m);if(!ok||n!==epoch)return;
  loaded=true;hide('loading',true);angle='three';anglePressed();teamPressed();
  const clips=lab.clips();const select=$<HTMLSelectElement>('motion');
  select.replaceChildren(...clips.map(name=>new Option(name.replaceAll('_',' '),name)));
  hide('motionPanel',clips.length===0);
  if(clips.length&&lab.group)select.value=lab.group.name;
 }catch(e){
  if(n!==epoch)return;console.error('Could not load GLB',m,e);fallback();value('fallbackNotice','Live 3D could not open this file. The reference below is a render of the asset.');
 }
}
choices('[data-mode]').forEach(b=>b.onclick=()=>void selectMode(b.dataset.mode as Mode));
choices('[data-team]').forEach(b=>b.onclick=()=>{
 const t=b.dataset.team as Team;if(!t)return;
 if(lab&&loaded){team=t;lab.setTeam(t);teamPressed();}
 else{
  const pic=proof.references[mode]?.find(x=>x.team===t&&x.angle==='three');
  if(pic){team=t;setReference(pic);choices('[data-angle]').forEach(x=>x.hidden=!proof.references[mode].some(a=>a.angle===x.dataset.angle&&a.team===team));}
 }
});
choices('[data-angle]').forEach(b=>b.onclick=()=>{
 const a=b.dataset.angle as Angle;if(!a)return;angle=a;anglePressed();
 if(lab&&loaded)lab.setAngle(a);
 else{const ref=proof.references[mode]?.find(x=>x.angle===a&&(x.team??'neutral')===team);if(ref)setReference(ref);}
});
kits().forEach(n=>n.oninput=()=>lab?.equipment(n.dataset.kit!,n.checked));
$('rotate').onclick=()=>{if(!lab||!loaded)return;lab.rotating=!lab.rotating;$('rotate').setAttribute('aria-pressed',String(lab.rotating));value('rotate',lab.rotating?'Orbit on':'Orbit off');};
$('reset').onclick=()=>{if(lab&&loaded){lab.reset();angle='three';anglePressed();}};
$('zoomIn').onclick=()=>lab?.zoom(.87);$('zoomOut').onclick=()=>lab?.zoom(1.14);
$<HTMLSelectElement>('motion').onchange=e=>lab?.setClip((e.currentTarget as HTMLSelectElement).value);
$<HTMLSelectElement>('speed').onchange=e=>lab?.setSpeed(Number((e.currentTarget as HTMLSelectElement).value));
$<HTMLSelectElement>('quality').onchange=e=>lab?.setQuality((e.currentTarget as HTMLSelectElement).value);
$('toggle').onclick=()=>{if(!lab||!loaded)return;playing=!playing;lab.playback(playing);value('toggle',playing?'Pause':'Play');};
$<HTMLInputElement>('scrub').oninput=e=>{if(!lab||!loaded)return;playing=false;lab.playback(false);value('toggle','Play');lab.seek(Number((e.currentTarget as HTMLInputElement).value)/1000);};
const quickProbe=document.createElement('canvas');
try{if(quickProbe.getContext('webgl2')||quickProbe.getContext('webgl'))lab=new Lab($<HTMLCanvasElement>('view'));}catch(e){console.warn('Live WebGL could not initialize',e);}
if(lab){
 const activeLab=lab, draw=activeLab.draw.bind(activeLab);
 let phase0Visible=true;
 const stageObserver=new IntersectionObserver(entries=>{phase0Visible=entries[0]?.isIntersecting??true;});
 stageObserver.observe($('stage'));
 activeLab.draw=()=>{if(phase0Visible)draw();};
 lab.position=(t,seconds)=>{const el=$<HTMLInputElement>('scrub');if(!el.matches(':active'))el.value=String(Math.round(t*1000));value('time',seconds.toFixed(2)+' s');};
 lab.tracking=x=>value('fps',x.fps.toFixed(1)+' FPS median · '+x.p95.toFixed(1)+' ms p95 · '+x.samples+' frames · '+x.draws+' active meshes');
}
try{const r=await fetch(base+'lab/asset-inventory.json');if(r.ok)proof=await r.json();}catch{}
await selectMode('recon');

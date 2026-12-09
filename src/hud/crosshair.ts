// Competitive crosshair: pure geometry + validation, plus a small SVG painter shared by the HUD and the Settings preview.
export type CrosshairMode='static'|'animated';
export interface CrosshairStyle{color:string;opacity:number;thickness:number;length:number;gap:number;outline:boolean;dot:boolean;dotSize:number;mode:CrosshairMode}
export interface Rect{x:number;y:number;w:number;h:number}
export interface CrosshairGeometry{ink:Rect[];outline:Rect[];dotInk?:Rect;dotOutline?:Rect}

/** User-adjustable ranges, in CSS pixels. */
export const CROSSHAIR_LIMITS={thickness:[1,6],length:[2,20],gap:[0,16],dotSize:[1,6],opacity:[0.3,1]} as const;
export const DEFAULT_CROSSHAIR:CrosshairStyle={color:'#f5ffaa',opacity:1,thickness:2,length:9,gap:5,outline:true,dot:true,dotSize:2,mode:'static'};
export const CROSSHAIR_STORAGE_KEY='rift-crosshair-v1';
/** Painted canvas size and center. Max extent = gap(16)+spread(MAX_SPREAD)+length(20)+outline(1) must stay inside CENTER. */
export const CROSSHAIR_VIEW=112, CENTER=CROSSHAIR_VIEW/2, MAX_SPREAD=12, OUTLINE_PX=1;
const SPREAD_BY_MOTION:Record<string,number>={Idle:0,Walk:2,Sprint:5,Jump:6,Slide:3};
const FIRE_KICK=3, AIM_FACTOR=.4, SPREAD_RATE=14;

const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const num=(v:unknown,range:readonly [number,number],fallback:number,integer=true)=>{const n=typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;return Number.isFinite(n)?clamp(integer?Math.round(n):n,range[0],range[1]):fallback;};

/** Accepts anything (corrupt storage, hand-edited JSON, old versions) and returns a valid style. */
export function sanitizeCrosshair(raw:unknown):CrosshairStyle{
 const r=(typeof raw==='object'&&raw!==null?raw:{}) as Record<string,unknown>,d=DEFAULT_CROSSHAIR,L=CROSSHAIR_LIMITS;
 return {
  color:typeof r.color==='string'&&/^#[0-9a-f]{6}$/i.test(r.color)?r.color.toLowerCase():d.color,
  opacity:Math.round(num(r.opacity,L.opacity,d.opacity,false)*100)/100,
  thickness:num(r.thickness,L.thickness,d.thickness),length:num(r.length,L.length,d.length),gap:num(r.gap,L.gap,d.gap),
  outline:typeof r.outline==='boolean'?r.outline:d.outline,dot:typeof r.dot==='boolean'?r.dot:d.dot,
  dotSize:num(r.dotSize,L.dotSize,d.dotSize),mode:r.mode==='animated'?'animated':'static'
 };
}

/** Rectangles (viewBox units = CSS px) for four arms and the optional dot; `spread` widens the gap for animated mode. */
export function crosshairGeometry(style:CrosshairStyle,spread=0):CrosshairGeometry{
 const t=style.thickness,g=style.gap+clamp(spread,0,MAX_SPREAD),l=style.length,c=CENTER,h=t/2,o=style.outline?OUTLINE_PX:0;
 const ink:Rect[]=[
  {x:c-h,y:c-g-l,w:t,h:l},{x:c-h,y:c+g,w:t,h:l},   // up, down
  {x:c-g-l,y:c-h,w:l,h:t},{x:c+g,y:c-h,w:l,h:t}    // left, right
 ];
 const grow=(r:Rect):Rect=>({x:r.x-o,y:r.y-o,w:r.w+2*o,h:r.h+2*o});
 const geo:CrosshairGeometry={ink,outline:style.outline?ink.map(grow):[]};
 if(style.dot){const s=style.dotSize,dot={x:c-s/2,y:c-s/2,w:s,h:s};geo.dotInk=dot;if(style.outline)geo.dotOutline=grow(dot);}
 return geo;
}

/** Target gap expansion for animated mode. Reduced-motion users always get 0. */
export function spreadTarget(motion:string,aiming:boolean,firing:boolean,reducedMotion:boolean):number{
 if(reducedMotion)return 0;
 const base=(SPREAD_BY_MOTION[motion]??0)+(firing?FIRE_KICK:0);
 return clamp(aiming?base*AIM_FACTOR:base,0,MAX_SPREAD);
}
/** Frame-rate independent smoothing toward `target`. */
export const smoothSpread=(current:number,target:number,dt:number)=>current+(target-current)*Math.min(1,Math.max(0,dt)*SPREAD_RATE);

export function loadCrosshair(storage:Pick<Storage,'getItem'>,legacy:Record<string,unknown>={}):CrosshairStyle{
 try{const raw=storage.getItem(CROSSHAIR_STORAGE_KEY);if(raw)return sanitizeCrosshair(JSON.parse(raw));}
 catch(e){console.warn('Crosshair settings unreadable, using defaults',e);}
 // First run after upgrade: carry over color, opacity and dot from the v0.5 reticle settings.
 return sanitizeCrosshair({color:legacy.reticleColor,opacity:typeof legacy.reticleOpacity==='string'?+legacy.reticleOpacity/100:undefined,dot:typeof legacy.markerDot==='boolean'?legacy.markerDot:undefined});
}
export function saveCrosshair(storage:Pick<Storage,'setItem'>,style:CrosshairStyle):void{
 try{storage.setItem(CROSSHAIR_STORAGE_KEY,JSON.stringify(style));}
 catch(e){console.warn('Crosshair settings could not be saved (storage blocked); they apply for this session only',e);}
}

const NS='http://www.w3.org/2000/svg',INK_COLOR_OUTLINE='#071014';
const PARTS=['o0','o1','o2','o3','dotOut','i0','i1','i2','i3','dotInk'] as const;
/** Create the SVG children once, then only update attributes. Safe to call every frame. */
export function paintCrosshair(svg:SVGSVGElement,style:CrosshairStyle,spread=0):void{
 if(svg.dataset.xhBuilt!=='1'){
  svg.setAttribute('viewBox',`0 0 ${CROSSHAIR_VIEW} ${CROSSHAIR_VIEW}`);svg.setAttribute('shape-rendering','crispEdges');svg.replaceChildren();
  for(const id of PARTS){const r=document.createElementNS(NS,'rect');r.dataset.part=id;svg.appendChild(r);}
  svg.dataset.xhBuilt='1';
 }
 const g=crosshairGeometry(style,spread),part=(id:string)=>svg.querySelector<SVGRectElement>(`[data-part="${id}"]`)!;
 const place=(id:string,r:Rect|undefined,fill:string)=>{const e=part(id);if(!r){e.setAttribute('display','none');return;}
  e.removeAttribute('display');e.setAttribute('x',String(r.x));e.setAttribute('y',String(r.y));e.setAttribute('width',String(r.w));e.setAttribute('height',String(r.h));e.setAttribute('fill',fill);};
 for(let i=0;i<4;i++){place('o'+i,g.outline[i],INK_COLOR_OUTLINE);place('i'+i,g.ink[i],style.color);}
 place('dotOut',g.dotOutline,INK_COLOR_OUTLINE);place('dotInk',g.dotInk,style.color);
 svg.style.opacity=String(style.opacity);
}

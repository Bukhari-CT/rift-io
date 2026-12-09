import type {Equipment,PlayerInput} from '../sim/sim';
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyC','Space','KeyF','KeyV','KeyR','KeyI','KeyQ','Digit1','Digit2','Tab','Escape','KeyP']);
const impulsive=new Set(['Space','KeyF','KeyR','KeyI','KeyQ','Digit1','Digit2','MouseFire']);
type Callbacks={active:()=>boolean;sensitivity:()=>number;mode:(mode:'locked'|'free'|'fallback'|'touch')=>void;pause:()=>void;board:(open:boolean)=>void;hidden:()=>void;interrupt:()=>void;coarse:boolean};
export class ArenaInput{
 yaw=0;pitch=0;lastInputAt=0;lastLookAt=0;
 private keys=new Set<string>();
 private pulses=new Set<string>();
 private aimToggle=false;private primary=false;private secondary=false;
 private lastMouse?:{x:number;y:number};private firstWindowMove=true;
 private touchLook?:{id:number;x:number;y:number};
 private stick?:{id:number;x:number;y:number;dx:number;dy:number};
 private requestPending=false;private denied=false;private locked=false;private lockChanged=0;private freshLock=false;
 private touchPrimary=new Set<number>();
 private touchCrouch=new Set<number>();
 constructor(readonly canvas:HTMLCanvasElement,readonly callbacks:Callbacks,readonly stickEl:HTMLElement,actions:HTMLElement){
  this.locked=document.pointerLockElement===canvas;
  const active=()=>callbacks.active(),start=()=>{this.lastInputAt=performance.now();};
  document.addEventListener('keydown',e=>{
   if(!active()||e.metaKey||e.altKey||!codes.has(e.code))return;
   if(e.code!=='Escape')e.preventDefault();
   if(e.code==='Escape'&&!this.locked||e.code==='KeyP'){if(!e.repeat){e.stopImmediatePropagation();callbacks.pause();}return;}
   this.keys.add(e.code);
   if(!e.repeat){
    if(impulsive.has(e.code))this.pulses.add(e.code);
    if(e.code==='KeyV')this.aimToggle=!this.aimToggle;
    if(e.code==='Tab')callbacks.board(true);
    start();
   }
  },true);
  document.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='Tab')callbacks.board(false);},true);
  document.addEventListener('pointerlockchange',()=>{
   const now=document.pointerLockElement===canvas,was=this.locked;this.locked=now;
   this.requestPending=false;this.lockChanged=performance.now();this.freshLock=now;this.lastMouse=undefined;this.firstWindowMove=true;
   if(was&&!now){this.primary=false;this.secondary=false;this.pulses.delete('MouseFire');callbacks.interrupt();}
   if(active())callbacks.mode(now?'locked':callbacks.coarse?'touch':this.denied?'fallback':'free');
  });
  document.addEventListener('pointerlockerror',()=>{if(this.requestPending)this.lockDenied();});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('mousedown',e=>{
   if(!active()||(!this.locked&&e.target!==canvas&&!(this.primary||this.secondary)))return;
   if(e.button!==0&&e.button!==2)return;
   e.preventDefault();canvas.focus({preventScroll:true});start();
   if(e.button===0){if(!this.primary)this.pulses.add('MouseFire');this.primary=true;}
   if(e.button===2)this.secondary=true;
   if(!this.locked){this.lastMouse={x:e.clientX,y:e.clientY};this.requestLook();}
  },true);
  window.addEventListener('mouseup',e=>{if(e.button===0)this.primary=false;if(e.button===2)this.secondary=false;},true);
  document.addEventListener('mousemove',e=>{
   if(!active())return;
   if(this.locked){
    const dx=e.movementX,dy=e.movementY;
    // Some browsers deliver an absolute recenter as a relative diagonal event.
    // Drop only the center-sized two-axis warp, not fast single-axis turns.
    const recenter=Math.abs(Math.abs(dx)-this.canvas.clientWidth*.5)<5&&Math.abs(Math.abs(dy)-this.canvas.clientHeight*.5)<5;
    if(this.freshLock){this.freshLock=false;if(Math.abs(dx)+Math.abs(dy)>200&&performance.now()-this.lockChanged<340)return;}
    if(recenter||Math.abs(dx)>270&&Math.abs(dy)>165)return;
    this.turn(dx,dy);return;
   }
   if(e.target!==canvas&&!this.primary&&!this.secondary){this.lastMouse=undefined;return;}
   const prev=this.lastMouse;this.lastMouse={x:e.clientX,y:e.clientY};
   if(prev){const dx=e.clientX-prev.x,dy=e.clientY-prev.y;const initial=this.firstWindowMove;this.firstWindowMove=false;if(!initial||Math.abs(dx)+Math.abs(dy)<105)this.turn(dx,dy);}
  },true);
  canvas.addEventListener('mouseenter',e=>{if(!this.locked)this.lastMouse={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('mouseleave',()=>{if(!this.primary&&!this.secondary)this.lastMouse=undefined;});
  canvas.addEventListener('pointerdown',e=>{
   if(!active()||e.pointerType!=='touch')return;
   e.preventDefault();this.touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId);}catch{}
  });
  canvas.addEventListener('pointermove',e=>{
   const p=this.touchLook;if(!active()||!p||p.id!==e.pointerId)return;
   this.turn(e.clientX-p.x,e.clientY-p.y);p.x=e.clientX;p.y=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',e=>{if(this.touchLook?.id===e.pointerId)this.touchLook=undefined;});
  document.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse'){if(this.requestPending||document.pointerLockElement===canvas)return;this.primary=false;this.secondary=false;this.pulses.delete('MouseFire');}else if(this.touchLook?.id===e.pointerId)this.touchLook=undefined;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.reset();if(active())callbacks.hidden();}});
  window.addEventListener('blur',()=>{this.reset();});
  stickEl.onpointerdown=e=>{if(!active())return;e.preventDefault();this.stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};try{stickEl.setPointerCapture(e.pointerId);}catch{}};
  stickEl.onpointermove=e=>{const p=this.stick;if(!active()||!p||p.id!==e.pointerId)return;p.dx=clamp((e.clientX-p.x)/40,-1,1);p.dy=clamp((e.clientY-p.y)/40,-1,1);(stickEl.firstElementChild as HTMLElement).style.transform='translate('+p.dx*32+'px,'+p.dy*32+'px)';};
  stickEl.onlostpointercapture=()=>{this.stick=undefined;stickEl.firstElementChild?.removeAttribute('style');};
  for(const b of actions.querySelectorAll<HTMLButtonElement>('button')){
   const act=b.dataset.do;
   b.onpointerdown=e=>{
    if(!active())return;e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch{}start();
    if(act==='fire'){this.touchPrimary.add(e.pointerId);this.pulses.add('MouseFire');}
    else if(act==='aim')this.aimToggle=!this.aimToggle;
    else if(act==='crouch')this.touchCrouch.add(e.pointerId);
    else if(act==='jump')this.pulses.add('Space');
    else if(act==='reload')this.pulses.add('KeyR');
    else if(act==='switch')this.pulses.add('KeyQ');
   };
   const drop=(e:PointerEvent)=>{this.touchPrimary.delete(e.pointerId);this.touchCrouch.delete(e.pointerId);};
   b.onlostpointercapture=drop;b.onpointerup=drop;b.onpointercancel=drop;
  }
 }
 private lockDenied(){if(this.denied&&!this.requestPending)return;this.requestPending=false;this.denied=true;this.lastMouse=undefined;this.firstWindowMove=true;if(this.callbacks.active())this.callbacks.mode('fallback');}
 requestLook(){
  if(this.callbacks.coarse||!this.callbacks.active()||this.locked||this.requestPending||this.denied)return;
  if(!this.canvas.requestPointerLock){this.lockDenied();return;}
  try{this.requestPending=true;const result=this.canvas.requestPointerLock();if(result?.catch)void result.catch(()=>this.lockDenied());}
  catch{this.lockDenied();}
 }
 releaseLook(){if(document.pointerLockElement===this.canvas)document.exitPointerLock?.();}
 begin(yaw:number,pitch:number){
  this.reset();this.yaw=yaw;this.pitch=pitch;this.denied=false;
  this.callbacks.mode(this.locked?'locked':this.callbacks.coarse?'touch':'free');this.canvas.focus({preventScroll:true});
 }
 resume(){this.reset();this.callbacks.mode(this.locked?'locked':this.callbacks.coarse?'touch':this.denied?'fallback':'free');this.canvas.focus({preventScroll:true});}
 reset(){
  this.keys.clear();this.pulses.clear();this.primary=this.secondary=this.aimToggle=false;this.stick=this.touchLook=this.lastMouse=undefined;this.firstWindowMove=true;
  this.touchPrimary.clear();this.touchCrouch.clear();this.stickEl.firstElementChild?.removeAttribute('style');this.callbacks.board(false);this.callbacks.interrupt();
 }
 // Preserve held WASD/look through a redeploy, but drop stale queued impulses.
 onRedeploy(){this.pulses.clear();}
 turn(dx:number,dy:number){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
  const s=clamp(this.callbacks.sensitivity(),.3,2.5);
  const next=this.yaw+clamp(dx,-300,300)*.0023*s;
  this.yaw=Math.atan2(Math.sin(next),Math.cos(next));this.pitch=clamp(this.pitch+clamp(dy,-300,300)*.0020*s,-1.29,1.29);this.lastLookAt=performance.now();
 }
 read(eq:Equipment):PlayerInput{
  const has=(...keys:string[])=>keys.some(k=>this.keys.has(k));
  const tap=(...keys:string[])=>keys.some(k=>this.pulses.has(k));
  return {
   moveX:clamp(+has('KeyD','ArrowRight')-+has('KeyA','ArrowLeft')+(this.stick?.dx??0),-1,1),
   moveZ:clamp(+has('KeyW','ArrowUp')-+has('KeyS','ArrowDown')-(this.stick?.dy??0),-1,1),
   yaw:this.yaw,pitch:this.pitch,
   fire:this.primary||this.touchPrimary.size>0||has('KeyF')||tap('MouseFire','KeyF'),
   aim:this.secondary||this.aimToggle,
   reload:tap('KeyR'),switchEquipment:tap('KeyQ')||(eq==='secondary'&&tap('Digit1'))||(eq==='primary'&&tap('Digit2')),
   sprint:has('ShiftLeft','ShiftRight')||Boolean(this.stick&&this.stick.dy<-.91),
   crouch:has('KeyC','ControlLeft','ControlRight')||this.touchCrouch.size>0,
   jump:tap('Space'),inspect:tap('KeyI')
  };
 }
 consume(){this.pulses.clear();}
}

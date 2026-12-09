export type Box=[number,number,number,number,number,number];
export type Marker={side:'blue'|'red';position:[number,number,number];yaw?:number;range?:number};
export type Layout={spawn:[number,number,number,number];bounds:[number,number,number,number];solid:Box[];sample?:Marker[]};
export type Input={side:number;forward:number;sprint:boolean;crouch:boolean;jump:boolean};
export type MotionState='Idle'|'Walk'|'Sprint'|'Jump'|'Slide';
export const standing=1.72,low=1.08;
const radius=.23,epsilon=.006,step=.316,gravity=13.5;
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
export function validateLayout(data:unknown):Layout{
 const x=data as Layout;
 const numbers=(y:unknown,n:number)=>Array.isArray(y)&&y.length===n&&y.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1000);
 if(!x||!numbers(x.spawn,4)||!numbers(x.bounds,4)||x.bounds[0]>=x.bounds[1]||x.bounds[2]>=x.bounds[3]||!Array.isArray(x.solid)||x.solid.length>600)throw Error('Invalid arena movement data');
 if(x.solid.some(b=>!numbers(b,6)||b[0]>=b[3]||b[1]>=b[4]||b[2]>=b[5]))throw Error('Invalid arena collider');
 if(x.sample&&(!Array.isArray(x.sample)||x.sample.length>20||x.sample.some(m=>!['blue','red'].includes(m.side)||!numbers(m.position,3)||m.yaw!==undefined&&!Number.isFinite(m.yaw))))throw Error('Invalid arena readout positions');
 return x;
}
export class Walker{
 x=0;y=0;z=0;vx=0;vz=0;vy=0;yaw=0;grounded=true;height=standing;landed=false;jumped=false;slide=0;slideX=0;slideZ=0;crouched=false;wasCrouch=false;motion:MotionState='Idle';
 constructor(readonly field:Layout){this.reset();}
 reset(){
   [this.x,this.y,this.z,this.yaw]=this.field.spawn;
   this.vx=this.vz=this.vy=this.slide=0;this.height=standing;
   this.grounded=true;this.crouched=this.wasCrouch=this.landed=this.jumped=false;
   this.motion='Idle';
 }
 private overlaps(x:number,z:number,b:Box){
   const nx=clamp(x,b[0],b[3]),nz=clamp(z,b[2],b[5]);
   return Math.hypot(nx-x,nz-z)<radius;
 }
 private blocked(x:number,y:number,z:number,h:number){
   const [x1,x2,z1,z2]=this.field.bounds;
   if(x-radius<x1||x+radius>x2||z-radius<z1||z+radius>z2)return true;
   return this.field.solid.some(b=>y+h>b[1]+epsilon&&y<b[4]-epsilon&&this.overlaps(x,z,b));
 }
 private slideAxis(x:number,z:number){
   const bumps=this.field.solid.filter(b=>this.y+this.height>b[1]+epsilon&&this.y<b[4]-epsilon&&this.overlaps(x,z,b));
   let py=this.y;
   if(bumps.length&&this.grounded){
     const top=Math.max(...bumps.map(b=>b[4]));
     if(top<=this.y+step)py=top;
   }
   if(this.blocked(x,py,z,this.height))return false;
   this.x=x;this.y=py;this.z=z;return true;
 }
 update(dt:number,input:Input){
   this.landed=this.jumped=false;
   const jump=input.jump;
   const duck=input.crouch&&!this.wasCrouch;
   this.wasCrouch=input.crouch;
   const moving=Math.hypot(input.forward,input.side)>.05;
   const velocity=Math.hypot(this.vx,this.vz);
   if(duck&&input.sprint&&velocity>3.7&&this.grounded){
    this.slide=.62;this.slideX=this.vx/velocity;this.slideZ=this.vz/velocity;
   }
   const parts=Math.max(1,Math.ceil(dt/(1/120))), d=dt/parts;
   for(let i=0;i<parts;i++){
    if(this.slide>0)this.slide=Math.max(0,this.slide-d);
    const crouch=input.crouch||this.slide>0;
    const targetHeight=crouch?low:standing;
    const newHeight=this.height+(targetHeight-this.height)*(1-Math.exp(-d*18));
    if(newHeight<=this.height||!this.blocked(this.x,this.y,this.z,newHeight))this.height=newHeight;
    this.crouched=this.height<1.37;
    const L=Math.max(1,Math.hypot(input.forward,input.side));
    const isSprint=input.sprint&&input.forward>.35&&!crouch&&!this.crouched;
    const speed=isSprint?7.0:crouch||this.crouched?2.25:4.10;
    const fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
    let vx=(input.forward*fx+input.side*fz)*speed/L;
    let vz=(input.forward*fz-input.side*fx)*speed/L;
    if(this.slide>0){const s=3.6+this.slide*6.5;vx=this.slideX*s;vz=this.slideZ*s;}
    const a=1-Math.exp(-d*(this.grounded?18:3.1));
    this.vx+=(vx-this.vx)*a;this.vz+=(vz-this.vz)*a;
    if(i===0&&jump&&this.grounded&&this.height>1.28){
      this.vy=4.7;this.grounded=false;this.slide=0;this.jumped=true;
    }
    if(!this.slideAxis(this.x+this.vx*d,this.z))this.vx=0;
    if(!this.slideAxis(this.x,this.z+this.vz*d))this.vz=0;
    const was=this.grounded;this.grounded=false;
    this.vy-=gravity*d;
    const after=this.y+this.vy*d;
    if(this.vy<=0){
      let top=0;
      for(const b of this.field.solid)if(b[4]<=this.y+epsilon&&this.overlaps(this.x,this.z,b))top=Math.max(top,b[4]);
      if(after<=top+epsilon){if(!was&&this.vy< -1.1)this.landed=true;this.y=top;this.vy=0;this.grounded=true;}
      else this.y=after;
    }else if(this.blocked(this.x,after,this.z,this.height)){this.vy=0;}
    else this.y=after;
   }
   this.motion=this.slide>0?'Slide':!this.grounded?'Jump':moving?(input.sprint&&input.forward>.35&&!this.crouched?'Sprint':'Walk'):'Idle';
 }
}

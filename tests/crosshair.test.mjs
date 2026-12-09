import test from 'node:test';
import assert from 'node:assert/strict';
const X=await import('../src/phase05/crosshair.ts');
const {DEFAULT_CROSSHAIR:D,CROSSHAIR_LIMITS:L,CENTER,CROSSHAIR_VIEW}=X;
const store=(init={})=>{const m=new Map(Object.entries(init));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),m};};

test('sanitize clamps every field to its limits and rejects non-colors',()=>{
 const s=X.sanitizeCrosshair({color:'red',opacity:9,thickness:-4,length:999,gap:'7',dotSize:0,outline:'yes',dot:null,mode:'weird'});
 assert.equal(s.color,D.color);assert.equal(s.opacity,L.opacity[1]);assert.equal(s.thickness,L.thickness[0]);
 assert.equal(s.length,L.length[1]);assert.equal(s.gap,7);assert.equal(s.dotSize,L.dotSize[0]);
 assert.equal(s.outline,D.outline);assert.equal(s.dot,D.dot);assert.equal(s.mode,'static');
 assert.deepEqual(X.sanitizeCrosshair(null),D);assert.deepEqual(X.sanitizeCrosshair('x'),D);assert.deepEqual(X.sanitizeCrosshair(undefined),D);
 assert.equal(X.sanitizeCrosshair({color:'#AABBCC'}).color,'#aabbcc');
 assert.equal(X.sanitizeCrosshair({color:'#abc'}).color,D.color,'3-digit hex rejected');
 assert.equal(X.sanitizeCrosshair({opacity:NaN}).opacity,D.opacity);
});

test('geometry is exactly centered and symmetric for every legal setting',()=>{
 for(const thickness of [1,2,3,6])for(const gap of [0,5,16])for(const length of [2,9,20]){
  const g=X.crosshairGeometry({...D,thickness,gap,length,dot:true},0);
  const [up,down,left,right]=g.ink;
  assert.equal(up.x+up.w/2,CENTER);assert.equal(down.x+down.w/2,CENTER);
  assert.equal(left.y+left.h/2,CENTER);assert.equal(right.y+right.h/2,CENTER);
  assert.equal(CENTER-(up.y+up.h),down.y-CENTER,'up/down gaps match');
  assert.equal(CENTER-(left.x+left.w),right.x-CENTER,'left/right gaps match');
  assert.equal(CENTER-(up.y+up.h),gap);
  assert.equal(g.dotInk.x+g.dotInk.w/2,CENTER);
 }
});

test('everything stays inside the painted canvas at maximum gap, length and spread',()=>{
 const g=X.crosshairGeometry({...D,gap:L.gap[1],length:L.length[1],thickness:L.thickness[1],outline:true},12);
 for(const r of [...g.ink,...g.outline]){assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=CROSSHAIR_VIEW&&r.y+r.h<=CROSSHAIR_VIEW,JSON.stringify(r));}
});

test('outline wraps each shape by one pixel and can be turned off; dot can be turned off',()=>{
 const on=X.crosshairGeometry({...D,outline:true},0),off=X.crosshairGeometry({...D,outline:false,dot:false},0);
 assert.equal(on.outline.length,4);assert.equal(on.outline[0].w,on.ink[0].w+2);assert.equal(on.dotOutline.w,on.dotInk.w+2);
 assert.equal(off.outline.length,0);assert.equal(off.dotInk,undefined);assert.equal(off.dotOutline,undefined);
});

test('spread widens the gap only; reduced motion and idle give zero; aiming tightens; always bounded',()=>{
 const base=X.crosshairGeometry(D,0).ink[0],wide=X.crosshairGeometry(D,4).ink[0];
 assert.equal(base.y-wide.y,4);assert.equal(base.h,wide.h);
 assert.equal(X.spreadTarget('Sprint',false,true,true),0);
 assert.equal(X.spreadTarget('Idle',false,false,false),0);
 assert.ok(X.spreadTarget('Sprint',true,false,false)<X.spreadTarget('Sprint',false,false,false));
 assert.ok(X.spreadTarget('Jump',false,true,false)<=X.CROSSHAIR_VIEW&&X.spreadTarget('Jump',false,true,false)<=12);
 assert.equal(X.spreadTarget('Unknown',false,false,false),0);
 let s=0;for(let i=0;i<300;i++)s=X.smoothSpread(s,5,1/60);assert.ok(Math.abs(s-5)<.01,'converges');
 assert.equal(X.smoothSpread(0,5,0),0);assert.ok(X.smoothSpread(0,5,10)<=5,'huge dt cannot overshoot');
});

test('persistence round-trips, survives corrupt data and blocked storage, and migrates the old reticle',()=>{
 const st=store();const custom={...D,color:'#00ff88',gap:3,length:12,thickness:4,outline:false,mode:'animated'};
 X.saveCrosshair(st,custom);assert.deepEqual(X.loadCrosshair(st),custom);
 assert.deepEqual(X.loadCrosshair(store({[X.CROSSHAIR_STORAGE_KEY]:'{not json'})),D);
 const blocked={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');}};
 const warn=console.warn;console.warn=()=>{};try{assert.deepEqual(X.loadCrosshair(blocked),D);X.saveCrosshair(blocked,custom);}finally{console.warn=warn;}
 const migrated=X.loadCrosshair(store(),{reticleColor:'#ff0000',reticleOpacity:'80',markerDot:false,reticleSize:'44'});
 assert.equal(migrated.color,'#ff0000');assert.equal(migrated.opacity,.8);assert.equal(migrated.dot,false);assert.equal(migrated.gap,D.gap);
});

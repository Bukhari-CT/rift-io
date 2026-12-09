// Original synthesized effects. No external sound packs or recordings.
type Cue='primary'|'secondary'|'reload'|'switch'|'step'|'jump'|'land'|'slide'|'hit'|'out'|'spawn'|'win'|'loss'|'click';
export class ArenaAudio{
 ctx?:AudioContext;bus?:GainNode;noise?:AudioBuffer;wind?:GainNode;reactor?:GainNode;private level=.55;
 async open(){if(!this.ctx){const c=this.ctx=new AudioContext(),b=this.bus=c.createGain();b.gain.value=this.level*.48;b.connect(c.destination);const noise=this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=noise.getChannelData(0);let s=0;for(let i=0;i<a.length;i++){s=s*.71+(Math.random()*2-1)*.29;a[i]=s;}}if(this.ctx.state==='suspended')await this.ctx.resume();}
 set levelValue(n:number){this.level=Math.max(0,Math.min(1,n));if(this.ctx&&this.bus)this.bus.gain.setTargetAtTime(this.level*.48,this.ctx.currentTime,.03);}
 ambience(on:boolean,station=false){
  if(!this.ctx||!this.bus||!this.noise)return;const c=this.ctx;
  if(!this.wind){
   const buffer=c.createBufferSource(),low=c.createBiquadFilter();buffer.buffer=this.noise;buffer.loop=true;low.type='lowpass';low.frequency.value=250;
   this.wind=c.createGain();this.wind.gain.value=0;buffer.connect(low).connect(this.wind).connect(this.bus);buffer.start();
   this.reactor=c.createGain();this.reactor.gain.value=0;this.reactor.connect(this.bus);
   for(const f of [48,71.7,96.4]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;o.type=f<60?'triangle':'sine';g.gain.value=f<60?.50:.25;o.connect(g).connect(this.reactor);o.start();}
  }
  this.wind.gain.setTargetAtTime(on?(station?.018:.052):0,c.currentTime,.23);
  this.reactor?.gain.setTargetAtTime(on&&station?.055:0,c.currentTime,.21);
 }
 cue(name:Cue,pan=0,volume=1){if(!this.ctx||!this.bus||!this.noise||volume<.012)return;const c=this.ctx,t=c.currentTime,p=c.createStereoPanner();p.pan.value=Math.max(-.95,Math.min(.95,pan));p.connect(this.bus);let last=.15;
  const tone=(hz:number,to:number,len:number,v:number,shape:OscillatorType='sine',delay=0)=>{const o=c.createOscillator(),g=c.createGain(),at=t+delay;o.type=shape;o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(to,at+len);g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(v*volume,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g).connect(p);o.start(at);o.stop(at+len+.01);last=Math.max(last,len+delay+.02);};
  const texture=(hz:number,len:number,v:number,delay=0)=>{const b=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),at=t+delay;b.buffer=this.noise!;f.type='bandpass';f.frequency.value=hz;f.Q.value=.68;g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(v*volume,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+len);b.connect(f).connect(g).connect(p);b.start(at,Math.random()*.55);b.stop(at+len+.01);last=Math.max(last,len+delay+.02);};
  switch(name){
   case 'primary':tone(235,52,.18,.31,'triangle');texture(930+Math.random()*320,.11,.46);texture(380,.18,.22);tone(915,178,.075,.075,'triangle');break;
   case 'secondary':tone(392,100,.135,.34,'triangle');texture(1600,.09,.46);tone(1060,410,.055,.092);break;
   case 'reload':texture(1750,.10,.29);texture(820,.14,.33,.27);tone(460,190,.12,.11,'triangle',.53);texture(1250,.105,.27,.54);break;
   case 'switch':texture(1300,.125,.29);tone(580,340,.09,.065,'triangle',.065);break;
   case 'step':texture(320+Math.random()*250,.135,.25);tone(76+Math.random()*19,48,.075,.12);break;
   case 'jump':texture(680,.14,.21);break;
   case 'land':texture(340,.22,.32);tone(98,40,.17,.18);break;
   case 'slide':texture(650,.33,.34);break;
   case 'hit':tone(1200,830,.10,.27,'triangle');break;
   case 'out':tone(450,210,.23,.26,'triangle');tone(780,500,.135,.13,'sine',.045);break;
   case 'spawn':tone(600,810,.18,.12);tone(900,1040,.22,.10,'sine',.12);break;
   case 'win':for(const [i,h] of [293,392,493,587].entries())tone(h,h,.26,.15,'triangle',i*.11);break;
   case 'loss':for(const [i,h] of [392,294,220].entries())tone(h,h*.9,.32,.14,'triangle',i*.14);break;
   case 'click':tone(750,560,.075,.09);break;
  }window.setTimeout(()=>p.disconnect(),last*1000+30);
 }
}

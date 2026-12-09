from pathlib import Path
import struct,json,re
root=Path(__file__).resolve().parents[1]; pub=root/'public'/'lab'; pub_root=root/'public'
files={'recon':'recon.glb','viewmodel':'viewmodel-rift.glb','station':'rift-station-sector.glb'}
def glb(p):
 raw=p.read_bytes();m,ver,l=struct.unpack_from('<4sII',raw);assert m==b'glTF' and ver==2 and l==len(raw),p
 n,tag=struct.unpack_from('<I4s',raw,12);assert tag==b'JSON'
 return len(raw),json.loads(raw[20:20+n])
def count(p):
 size,d=glb(p);accessors=d.get('accessors',[])
 primitives=[pr for me in d.get('meshes',[]) for pr in me['primitives']]
 tris=0
 for s in primitives:
  mode=s.get('mode',4)
  if mode!=4:continue
  a=s.get('indices',s['attributes'].get('POSITION'));tris+=accessors[a].get('count',0)//3
 assert not [i for i in d.get('images',[]) if not ('bufferView' in i or (i.get('uri') or '').startswith('data:'))],p
 assert not [i for i in d.get('buffers',[]) if i.get('uri') and not i['uri'].startswith('data:')],p
 return dict(bytes=size,tris=tris,materials=len(d.get('materials',[])),textures=len(d.get('textures',[])),meshes=len(primitives),skins=len(d.get('skins',[])),joints=max((len(s['joints']) for s in d.get('skins',[])),default=0),animations=[a.get('name','') for a in d.get('animations',[])],file=p.name)
models={}
for k,f in files.items():
 p=pub/'models'/f
 if p.is_file(): models[k]=count(p)
refs={k:[] for k in files}
candidates=[('recon','recon-neutral.png','Neutral ¾','three','neutral'),('recon','recon-blue.png','Blue ¾','three','blue'),('recon','recon-red.png','Red ¾','three','red'),('recon','recon-front.png','Front','front','neutral'),('recon','recon-side.png','Side','side','neutral'),('recon','recon-back.png','Rear','back','neutral'),('station','station-beauty.png','Reactor sector',None,None),('viewmodel','viewmodel-preview.png','Hands and pulse equipment',None,None),('recon','recon-motion.mp4','Animated RECON reel',None,None),('viewmodel','viewmodel-motion.mp4','Animated arms',None,None)]
for cat,name,label,ang,team in candidates:
 found=next((p for p in [pub/'previews'/name,pub/'models'/name] if p.is_file()),None)
 if found:
  row=dict(file=str(found.relative_to(pub_root)),name=label,kind='video' if name.endswith('.mp4') else 'image')
  if ang:row['angle']=ang
  if team:row['team']=team
  refs[cat].append(row)
out=dict(models=models,references=refs)
(pub/'asset-inventory.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps(out,indent=2))

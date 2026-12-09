"""Rebuild Metro's artist-authored GLB and corresponding Babylon LH collision data."""
import bpy, sys, json, math, zipfile, hashlib, collections
from pathlib import Path
from mathutils import Vector, Matrix
in_dir, tex, out, blend = map(Path,sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True);blend.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
packs={
 'houses':'kenney_city-kit-suburban_20.zip',
 'cars':'kenney_car-kit.zip',
 'shops':'kenney_city-kit-commercial_2.1.zip',
 'roads':'kenney_city-kit-roads.zip',
 'apartments':'kenney_modular-buildings.zip'
}
zips={k:zipfile.ZipFile(in_dir/v) for k,v in packs.items()}
used=collections.Counter()
source={}
images={}
materials={}
matNames={}
groups=collections.defaultdict(list)
solids=[[-25,-.5,-25,25,0,25]]
def canonical(mat):
 if not mat: return None
 for node in mat.node_tree.nodes if mat.use_nodes else ():
  if node.type=='TEX_IMAGE' and node.image:
   if not node.image.packed_file:node.image.pack()
   key=hashlib.sha256(node.image.packed_file.data).hexdigest()
   if key in images:node.image=images[key]
   else:images[key]=node.image
 key=(mat.name.split('.')[0],tuple(node.image.name for node in mat.node_tree.nodes if node.type=='TEX_IMAGE' and node.image)) if mat.use_nodes else (mat.name,())
 if key not in materials:materials[key]=mat
 return materials[key]
def asset(pack,name,x,z,width,max_height=None,angle=0,base=0,obstacle=False,band='core'):
 key=pack,name
 if key not in source:
  full='Models/GLB format/'+name+'.glb'
  root=blend.parent/'import-cache'/pack
  folder=root/'Textures'
  folder.mkdir(parents=True,exist_ok=True)
  atlas=folder/'colormap.png'
  if not atlas.exists():atlas.write_bytes(zips[pack].read('Models/GLB format/Textures/colormap.png'))
  temp=root/(name+'.glb')
  temp.write_bytes(zips[pack].read(full))
  old=set(bpy.data.objects)
  bpy.ops.import_scene.gltf(filepath=str(temp))
  new=set(bpy.data.objects)-old
  mesh=[(o.data,o.matrix_world.copy()) for o in new if o.type=='MESH']
  coords=[m@v.co for d,m in mesh for v in d.vertices]
  mn=Vector(tuple(min(v[i] for v in coords) for i in range(3)))
  mx=Vector(tuple(max(v[i] for v in coords) for i in range(3)))
  for d,m in mesh:
   for slot,mat in enumerate(d.materials):
    c=canonical(mat)
    if c: d.materials[slot]=c
  for o in new:bpy.data.objects.remove(o,do_unlink=True)
  source[key]=mesh,mn,mx
 mesh,mn,mx=source[key]
 dim=mx-mn
 s=width/max(dim.x,dim.y)
 h=min(s,max_height/dim.z) if max_height and dim.z else s
 origin=Vector(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z))
 transform=Matrix.Translation((-x,-z,base))@Matrix.Rotation(math.radians(angle),4,'Z')@Matrix.Diagonal((s,s,h,1))@Matrix.Translation(-origin)
 corners=[transform @ Vector((i,j,k)) for i in (mn.x,mx.x) for j in (mn.y,mx.y) for k in (mn.z,mx.z)]
 for d,m in mesh:
  o=bpy.data.objects.new(name,d)
  scene.collection.objects.link(o);o.matrix_world=transform@m
  mids=tuple(a.name for a in d.materials if a)
  groups[band,mids].append(o)
 if obstacle:
  # Blender->glTF->Babylon default LH flips x and exports Blender -Y as game Z.
  pts=[(-p.x,p.z,-p.y) for p in corners]
  b=[round(min(p[i] for p in pts),3) for i in range(3)]+[round(max(p[i] for p in pts),3) for i in range(3)]
  if all(b[i]<b[i+3] for i in range(3)): solids.append(b)
 used[pack,name]+=1
def pbr(name,color,rough=.8,source_id=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough
 if source_id:
  for key,socket in {'Color':'Base Color','NormalGL':'Normal','Roughness':'Roughness'}.items():
   file=tex/f'{source_id}_1K-JPG_{key}.jpg'
   if not file.exists():raise FileNotFoundError(file)
   image=n.new('ShaderNodeTexImage');image.image=bpy.data.images.load(str(file),check_existing=True)
   if key!='Color':image.image.colorspace_settings.name='Non-Color'
   if key=='NormalGL':
    normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.38
    l.new(image.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs[socket])
   else:l.new(image.outputs['Color'],p.inputs[socket])
 return m
asphalt=pbr('Asphalt 012 / ambientCG',(.044,.048,.050),.84,'Asphalt012')
paving=pbr('Paving Stones 092 / ambientCG',(.37,.34,.30),.82,'PavingStones092')
curb=pbr('Warm concrete curb',(.405,.395,.36))
turf=pbr('Planted area',(.13,.17,.11))
cream=pbr('Restrained white road paint',(.65,.62,.49))
gold=pbr('Ochre centerline',(.62,.36,.063))
concrete=pbr('Neutral footpath apron',(.28,.28,.26))
base_mat=pbr('District foundation',(.255,.26,.238))
def plane(name,x,z,w,d,y,mat,repeat=2.2):
 vs=[(-a,-b,y) for a,b in ((x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2))]
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],[(0,1,2,3)]);me.update()
 uv=me.uv_layers.new()
 for loop in me.loops:
  vx,vy,_=vs[loop.vertex_index];uv.data[loop.index].uv=(vx/repeat,vy/repeat)
 o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);me.materials.append(mat);groups['surfaces',(mat.name,)].append(o)
 return o
plane('outer ground',0,0,125,125,-.065,base_mat)
# Clearly readable orthogonal street edges. PBR surface sits over the native tile road bed.
asset('roads','road-crossroad',0,0,8,base=-.16,band='roads')
for t in (-24,-16,-8,8,16,24):
 asset('roads','road-straight',0,t,8,base=-.16,band='roads')
 asset('roads','road-straight',t,0,8,angle=90,base=-.16,band='roads')
plane('asphalt avenue',0,0,6.8,57,.018,asphalt)
plane('asphalt cross street',-15.95,0,25.1,6.8,.018,asphalt)
plane('asphalt cross street',15.95,0,25.1,6.8,.018,asphalt)
for a in (-1,1):
 for b in (-1,1):
  x=14.9*a;z=14.9*b
  plane('sidewalk and apron',x,z,22.8,22.8,.037,concrete)
  plane('paved frontage',x,z,20.7,20.7,.045,paving,1.55)
  plane('avenue curb',a*3.65,z,.5,22.8,.064,curb)
  plane('cross street curb',x,b*3.65,22.8,.5,.064,curb)
  plane('interior planter lawn',a*18.7,b*16.4,8.1,6.1,.057,turf)
for t in (-24,-20,-16,-12,-8,8,12,16,20,24):
 plane('broken ochre line Z',0,t,.085,1.34,.028,gold)
 plane('broken ochre line X',t,0,1.34,.085,.028,gold)
for flip in (-1,1):
 for i in range(-5,6):
  q=i*.49
  plane('zebra north south',q,flip*4,.26,1.32,.031,cream)
  plane('zebra east west',flip*4,q,1.32,.26,.031,cream)
 for t in (-22.5,-16.4,-11.5,11.5,16.4,22.5):
  plane('lane edge',flip*3.13,t,.06,2.65,.031,cream)
  plane('lane edge',t,flip*3.13,2.65,.06,.031,cream)
# Building colors and fenestration come from the supplied authored models.
for pack,name,x,z,w,h,rot in [
 ('shops','building-a',-10.1,-11.4,10.2,11,90),
 ('shops','building-k',-16.8,10.7,10.9,11,-90),
 ('apartments','building-sample-tower-a',12.4,10.8,10.1,17.5,-90),
 ('apartments','building-sample-house-c',20.2,18.9,8.8,10,180),
 ('houses','building-type-a',14.1,-12.5,9.4,7.2,90),
 ('houses','building-type-p',18.9,-21.2,7.5,7.0,180),
 ('shops','building-f',-18.5,-20,9.1,15,0),
 ('houses','building-type-j',-19.8,19.4,8,7,0)]:
 asset(pack,name,x,z,w,h,rot,.055,True,'architecture')
for pack,name,x,z,w,h,rot in [
 ('apartments','building-sample-tower-c',-16,-33,12,18,0),
 ('shops','building-f',0,-38,14,23,0),
 ('apartments','building-sample-tower-d',13,31,14,26,0),
 ('shops','building-d',-20,31,15,23,0),
 ('shops','building-a',33,4,13,17,-90),
 ('apartments','building-sample-tower-b',-34,-6,15,19,90)]:
 asset(pack,name,x,z,w,h,rot,0,False,'skyline')
for x,z,name,rot,w in [
 (2.52,-12.15,'sedan',0,4.55),(-2.52,-6.85,'van',180,4.6),(-2.32,16.8,'delivery',180,5.7),
 (11.7,-2.4,'sedan-sports',90,4.55),(-13.6,2.56,'suv',-90,4.7),
 (20.5,7.0,'delivery',90,5.25),(-7.8,8,'sedan',0,4.55)]:
 asset('cars',name,x,z,w,None,rot,.024,True,'vehicles')
for x,z in [(5.2,-19),(5.4,-9),(-5.4,-18),(-22,-6.1),(-21,5.6),(21.8,5.2),(23.4,19.8),(-6.7,17.7),(-6.1,9.6),(8.7,17.3),(19,11.1),(8.7,-22.7),(-12.7,21.5)]:
 asset('houses','tree-large' if round(x+z)%2 else 'tree-small',x,z,2.1,None,(x+z)*18,.05,False,'landscape')
for s in (-1,1):
 for t in (-20,-7,7,20):
  asset('roads','light-curved',s*4.42,t,1.55,5.2,90*s,.042,False,'street props')
 for t in (-16,16):
  asset('roads','road-sign-street',t,s*4.2,.87,2.6,180 if s>0 else 0,.05,False,'street props')
asset('roads','dumpster',-6.7,-17.4,1.8,1.3,-90,.044,True,'street props')
asset('roads','dumpster',5.9,13.1,1.65,1.3,90,.044,True,'street props')
# Wayfinding at sidewalk scale. Convert modeled letters so the shipping build needs no font file.
def sign(name,subtitle,x,z,y,heading,color):
 back=pbr(name+' enamel',color,.6)
 lettering=pbr(name+' painted lettering',(.70,.76,.68),.81)
 frame=Matrix.Translation((-x,-z,y))@Matrix.Rotation(math.radians(heading),4,'Z')@Matrix.Rotation(math.pi/2,4,'X')
 def panel(local,w,h):
  vs=[frame@Vector(v) for v in [(local-w/2,-h/2,0),(local+w/2,-h/2,0),(local+w/2,h/2,0),(local-w/2,h/2,0)]]
  me=bpy.data.meshes.new(name);me.from_pydata(vs,[],[(0,1,2,3)]);me.update()
  o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);me.materials.append(back);groups['identity',(back.name,)].append(o)
 panel(0,2.32,.59)
 for line,lift,scale in [(name,.014,.196),(subtitle,-.175,.089)]:
  t=bpy.data.curves.new(name+' text','FONT');t.body=line;t.align_x='CENTER';t.align_y='CENTER';t.size=scale;t.resolution_u=4
  o=bpy.data.objects.new(name+' type',t);scene.collection.objects.link(o)
  o.matrix_world=frame@Matrix.Translation((0,lift,.004));t.materials.append(lettering)
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
  bpy.ops.object.convert(target='MESH');groups['identity',(lettering.name,)].append(bpy.context.object)
sign('BRICKLINE MARKET','EST. 1986  /  FOOD & COFFEE',-5.0,-10.3,2.64,-90,(.035,.082,.083))
sign('NORTH COURT','METRO DISTRICT  /  BLOCK 03',7.46,8.7,2.58,90,(.10,.10,.068))
sign('PARKSIDE','LOCAL SERVICES',-12.2,5.17,2.43,180,(.09,.053,.046))

# Adjacent lot fences are street dressing; keep them outside the play rectangle.
for x in (-12,-8,-4,4,8,12):
 for z in (-25.9,25.9):
  asset('houses','fence-1x4',x,z,3.92,1.48,0,.03,False,'street props')
layout={'schema':'rift-metro/street-slice-v1','axis':'Babylon LH metres','spawn':[.76,0,-20.4,0],
        'bounds':[-24,24,-24,24],
        'solid':solids,'spawns':{'blue':[[.76,0,-20.4],[3.7,0,-17.7],[-2.0,0,-20.4],[5.1,0,-14.7],[-4.1,0,-15.5]],
                                  'red':[[.76,0,20.4],[3.5,0,18.4],[-2.0,0,21.5],[5.5,0,18.6],[-5.3,0,15.8]]}}
layout['nodes']=[[round(x,2),0,round(z,2)] for x,z in [(x,z) for x in range(-23,24,4) for z in range(-23,24,4)]
                  if not any(v[1]<1.7 and v[4]>.1 and v[0]-.42<x<v[3]+.42 and v[2]-.42<z<v[5]+.42 for v in solids)]
(out/'arena.json').write_text(json.dumps(layout,indent=2)+'\n')
audit={'placements':[{ 'archive':packs[p],'glb':i+'.glb','count':n,'bytes':zips[p].getinfo('Models/GLB format/'+i+'.glb').file_size} for (p,i),n in sorted(used.items())],
 'packs':{k:{'file':v,'sha256':hashlib.sha256((in_dir/v).read_bytes()).hexdigest(),'license':zips[k].read('License.txt').decode('utf-8-sig').strip()} for k,v in packs.items()},
 'surfaces':['ambientCG Asphalt012 1K JPG','ambientCG PavingStones092 1K JPG'],
 'collision_boxes':len(solids),'nav_seeds':len(layout['nodes'])}
(out/'asset-evidence.json').write_text(json.dumps(audit,indent=2)+'\n')
# Editable scene keeps all named structures, vehicles, routes and surfaces.
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
# Batch by district role and material set. Bake object transforms into unique copies.
for i,((label,mids),objects) in enumerate(groups.items()):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.data=o.data.copy();o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0]
 if len(objects)>1:bpy.ops.object.join()
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 objects[0].name=f'Metro | {label} | {i:02}'
bpy.ops.export_scene.gltf(filepath=str(out/'arena.glb'),export_format='GLB',export_image_format='AUTO',export_animations=False,export_cameras=False,export_lights=False,export_tangents=True)
print('METRO_EXPORT',len(groups),len(used),len(solids),len(layout['nodes']))

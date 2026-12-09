"""Keep the acquired maps intact; compact separate copies for Blender export."""
from pathlib import Path
from sys import argv
from PIL import Image
original, target=map(Path,argv[1:])
target.mkdir(parents=True,exist_ok=True)
for asset in ('Asphalt012','PavingStones092'):
 for channel in ('Color','NormalGL','Roughness'):
  name=f'{asset}_1K-JPG_{channel}.jpg'
  im=Image.open(original/name)
  if channel=='Roughness':
   im=im.convert('L').resize((512,512),Image.Resampling.LANCZOS)
  elif channel=='NormalGL':
   im=im.convert('RGB')
  else:
   im=im.convert('RGB')
  im.save(target/name,quality=94 if channel=='NormalGL' else 87,subsampling=0 if channel=='NormalGL' else 2)

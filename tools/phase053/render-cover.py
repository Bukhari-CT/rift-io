"""Render the authored district for its menu cover using Blender Cycles CPU."""
import bpy, sys
from mathutils import Vector
scene=bpy.context.scene
def aimed(obj,target):
 obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.4,24.5,8.0))
cam=bpy.context.object;cam.data.lens=31;aimed(cam,(-1.0,-6.0,2.9));scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(18,27,39))
light=bpy.context.object;light.data.energy=2.1;light.data.color=(1,.91,.81);light.data.angle=.09;aimed(light,(0,0,0))
world=bpy.data.worlds.new('Metro daylight');scene.world=world;world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.53,.68,.84,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.58
scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=False
scene.render.resolution_x=1120;scene.render.resolution_y=630;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=89
scene.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)

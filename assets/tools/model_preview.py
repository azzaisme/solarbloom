"""Renders a finished model's preview again (Blender 5.0, background): <name>.png beside <name>.glb, from the game
camera (pitch 40 degrees, yaw 45 degrees), lit and framed as meshy_finish.py does it. For a model whose texture was
repainted after Meshy (klad_tram_sign.sh), so its mesh is not decimated a second time.

    timeout 180 blender -b -P model_preview.py -- model.glb [out.png]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model_io import load  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:]
src = argv[0]
out = argv[1] if len(argv) > 1 else os.path.splitext(src)[0] + ".png"
parts = load(src)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = scene.render.resolution_y = 512
scene.render.film_transparent = True
scene.eevee.taa_render_samples = 16
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("w")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.88, 0.84, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
scene.world = world
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(50), 0, math.radians(30))
scene.collection.objects.link(sun)
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
for o in parts:
    for v in o.data.vertices:
        w = o.matrix_world @ v.co
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
mid = (lo + hi) / 2
r = max((hi - lo).length / 2, 0.05)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = r * 2.3
pitch, yaw = math.radians(40), math.radians(45)
d = r * 6
cam.location = mid + Vector((math.sin(yaw) * math.cos(pitch) * d, -math.cos(yaw) * math.cos(pitch) * d, math.sin(pitch) * d))
cam.rotation_euler = (math.radians(90) - pitch, 0, yaw)
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print("PREVIEW", out)

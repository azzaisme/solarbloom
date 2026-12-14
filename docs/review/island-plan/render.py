"""Blender 4.3 headless blockout. Run from the project root."""
import bpy
import sys
import random
from math import radians, cos, sin, pi
from mathutils import Vector
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from study import root, scales, views, surfaces, data, lift, boom

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 960,540
scene.render.resolution_percentage = 100
scene.render.use_persistent_data = True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Daylight')
scene.world.use_nodes = True
scene.view_settings.exposure = -.55
nodes = scene.world.node_tree.nodes
connect = scene.world.node_tree.links.new
sky = nodes.new('ShaderNodeTexCoord')
sep = nodes.new('ShaderNodeSeparateXYZ')
ramp = nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (1.45,1.75,1.93,1)
ramp.color_ramp.elements[1].color = (.12,.53,1.25,1)
ramp.color_ramp.elements[1].position = .19
connect(sky.outputs['Normal'],sep.inputs[0])
flip = nodes.new('ShaderNodeMath')
flip.operation = 'MULTIPLY'
flip.inputs[1].default_value = -1
connect(sep.outputs['Z'],flip.inputs[0])
connect(flip.outputs[0],ramp.inputs[0])
mix = nodes.new('ShaderNodeMixRGB')
mix.inputs[1].default_value = (.24,.3,.44,1)
connect(nodes.new('ShaderNodeLightPath').outputs[0],mix.inputs[0])
connect(ramp.outputs[0],mix.inputs[2])
connect(mix.outputs[0],nodes['Background'].inputs[0])
bpy.ops.object.light_add(type='SUN',rotation=(.62,-.72,-.23))
sun = bpy.context.object.data
sun.energy, sun.angle, sun.color = 3.8,.09,(1,.79,.52)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.lens = 27
cam.data.clip_end = 900
bpy.ops.import_scene.gltf(filepath=str(Path('assets/raw/bloombot/bloombot.glb').resolve()))
bot = bpy.data.objects['Armature']
bot.animation_data_create()
bot.animation_data.action = bpy.data.actions['idle_Armature']
scene.frame_set(4)
holder = bpy.data.objects.new('Bloombot',None)
scene.collection.objects.link(holder)
bot.parent = holder
holder.scale = (.95,)*3

# Reuse one batched mesh per blockout for terrain, massing and scale markers.
palette = ['167d94','40b8bc','ebc07c','88b94d','6ea346','548a43','54785b',
           '8d8871','d8bd91','ffe7b6','a25927','ffac29','146266','194e3c','368643','92bb34','e96a66','765846','dc9951']
materials = []
for color in palette:
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = [pow(i/255,2.2) for i in bytes.fromhex(color)] + [1]
    shader.inputs['Roughness'].default_value = .58 if len(materials)<2 else .84
    shader.inputs['Emission Color'].default_value = shader.inputs['Base Color'].default_value
    shader.inputs['Emission Strength'].default_value = .24
    materials.append(m)


def face(ids, color):
    faces.append(ids)
    colors.append(color)


def column(x,z,y,r,r2,height,color,n=10):
    i = len(verts)
    for radius,alt in [(r,y),(r2,y+height)]:
        for k in range(n):
            t = 2*pi*k/n
            verts.append((x+radius*cos(t),-z+radius*sin(t),alt))
    for k in range(n):
        a,b = i+k,i+(k+1)%n
        face((a,b,b+n,a+n),color)
    face(tuple(range(i+n,i+2*n)),color)


def blockout(scale):
    rand = random.Random(85)
    road = set()
    if scale == 'tiles':
        from tiles import geometry
        H,L,W,road = geometry(verts,face)
    else:
        H,L,W = surfaces(scale)
        for j in range(208):
            for i in range(208):
                verts.append((i-96,96-j,H[j,i]))
        for j in range(207):
            for i in range(207):
                a = j*208+i
                if data['deck'][j,i]:
                    col = 10
                elif not L[j,i]:
                    col = 0
                elif W[j,i]:
                    col = 1
                else:
                    band = data['h'][j,i] if scale else H[j,i]*2
                    col = 2 if band<1 else min(8,3+int((band+rand.uniform(-.16,.16))/2.8))
                face((a,a+208,a+209),col)
                face((a,a+209,a+1),col)
    level = lambda x,z: H[z+96,x+96]
    a = len(verts)
    verts.extend([(-450,-450,-.02),(450,-450,-.02),(450,450,-.02),(-450,450,-.02)])
    face((a,a+1,a+2,a+3),0)
    # Fixed silhouettes, in tile units. Cylinder at the fountain, two northern beacons.
    y = level(8,8)
    for dy,r,r2,d,c in [(-.15,.95,.95,.35,9),(.2,.82,.82,.03,1),(.22,.23,.14,.61,9),
                         (.82,.22,.54,.16,9),(.98,.54,.54,.055,11),(1,.08,.02,.34,11)]:
        column(8,8,y+dy,r,r2,d,c,24)
    for x,z,t in [(-50,-66,7),(60,-66,5),(18,-26,4),(64,4,4),(6,-52,3)]:
        y = level(x,z)
        column(x,z,y-.45,1.25,.7,t,9)
        column(x,z,y+t-.45,.9,.9,.22,11)
        column(x,z,y+t-.23,1,.1,1.5,12)
    for x in [7,9]:
        for z in [45,47]:
            column(x,z,0,.09,.09,.55,10)
            column(x,z,.55,.1,.1,.09,11)
    for _ in range(1350):
        x,z = rand.randrange(-92,105),rand.randrange(-90,105)
        t,c = rand.uniform(.7,2.3), rand.choice([13,14,14,15,16])
        if (x,z) in road:
            continue
        if not (data['land'][z+96,x+96] and not data['sea'][z+96,x+96]) or W[z+96,x+96]:
            continue
        if any((x-u)**2+(z-v)**2 < 64 for u,v,*_ in views.values()):
            continue
        y = level(x,z)
        column(x,z,y-.3,.11,.075,.3+t*.57,10,6)
        column(x,z,y+t*.34,.2*t,.35*t,.32*t,c,7)
        column(x,z,y+t*.66,.35*t,.09*t,.43*t,c,7)
    return H


args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
variants = {'tiles':'tiles'} if args and args[0]=='tiles' else scales
for name,scale in variants.items():
    if args and name != args[0]:
        continue
    verts,faces,colors = [],[],[]
    H = blockout(scale)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for m in materials:
        mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',colors)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    for label,(x,z,yaw,pitch) in views.items():
        if len(args)>1 and label != args[1]:
            continue
        yaw = radians(yaw)
        holder.location = (x,-z,H[z+96,x+96]+.016)
        holder.rotation_euler.z = pi-yaw
        cam.location = holder.location + Vector((-boom*sin(yaw),-boom*cos(yaw),lift))
        cam.rotation_euler = (pi/2-radians(pitch),0,-yaw)
        scene.render.filepath = str(root/'frames'/f'{name}-{label}.png')
        bpy.ops.render.render(write_still=True)
    if name=='tiles':
        for title,x,z,yaw in [('ascent',56,-48,0),('court',10,11,28),('river',38,-48,45)]:
            theta = radians(yaw)
            holder.location = (x,-z,H[z+96,x+96]+.016)
            holder.rotation_euler.z = pi-theta
            cam.data.type = 'ORTHO'
            cam.data.ortho_scale = 26
            cam.location = holder.location+Vector((17,-26,24))
            aim = holder.location+Vector((0,5,3) if title=='ascent' else (0,3,0))
            cam.rotation_euler = (aim-cam.location).to_track_quat('-Z','Y').to_euler()
            scene.render.filepath = str(root/'frames'/f'tiles-{title}.png')
            bpy.ops.render.render(write_still=True)
        cam.data.type = 'PERSP'
    if len(args) < 2:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = 245
        cam.location = (8,-278,225)
        cam.rotation_euler = (radians(51),0,0)
        scene.render.filepath = str(root/"frames"/f"{name}-island.png")
        bpy.ops.render.render(write_still=True)
        cam.data.type = "PERSP"
    bpy.data.objects.remove(obj,do_unlink=True)

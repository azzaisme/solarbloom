"""Generate the three garden insect rigs. Run with Python 3, NumPy and SciPy.

Author in millimetres, Y up, +Z forward. Wing cells are actual double-sided
cambered surfaces. Each pair pivots at the thorax, the outer membrane lags
behind the spar, and the abdomen counterbalances the changing wing load.
"""
import json
import struct
from math import cos, sin, pi, exp
from pathlib import Path

import numpy as np
from enamel import BLACK, GLINT, GLOSS
from scipy.spatial.transform import Rotation

OUT = Path(__file__).resolve().parents[2] / 'raw/models/visitors'
DARK, INK, GOLD, WHITE = '28231f', '15141f', 'f4bd37', 'fff5cc'
TAU = 2*pi


def smooth(t):
    x = min(1, max(0, t))
    return x*x*(3-2*x)


def color(hexcode):
    if isinstance(hexcode, tuple):
        return np.asarray(hexcode)
    return np.array([int(hexcode[i:i+2], 16)/255 for i in (0, 2, 4)])**2.2


class Insect:
    def __init__(self, species):
        self.name = species
        self.bee = species == 'bumblebee'
        self.swallow = species == 'swallowtail'
        self.glb = dict(asset=dict(version='2.0', generator='Solarbloom insect studio'),
                        scenes=[dict(nodes=[0])], scene=0, animations=[], accessors=[], bufferViews=[],
                        nodes=[dict(name='rig', children=[])], materials=[dict(name=species, doubleSided=True,
                        pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.68))])
        self.bin = bytearray()
        self.pivots = {}
        self.vertices, self.faces, self.eye_faces = [], [], []
        self.glb['materials'].append(dict(name='polished eyes', doubleSided=True,
                                         pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=GLOSS)))
        self.bone('root', (0, 0, 0), 'rig')
        self.body()
        for side in [-1, 1]:
            self.wing(side, False)
            self.wing(side, True)

    def bone(self, name, pos, parent='spine'):
        nodes = self.glb['nodes']
        base = next(n for n in nodes if n['name'] == parent)
        base.setdefault('children', []).append(len(nodes))
        origin = np.array(pos, dtype=float)
        translation = (origin - self.pivots.get(parent, 0))/1000
        nodes.append(dict(name=name, translation=translation.tolist()))
        self.pivots[name] = origin
        return name

    def vertex(self, pos, norm, pigment, bone, tip=None, weight=0):
        names = list(self.pivots)
        joint = names.index(bone)
        self.vertices.append((np.array(pos)/1000, norm, pigment,
                              [joint, names.index(tip) if tip else 0, 0, 0],
                              [1-weight, weight, 0, 0]))
        return len(self.vertices)-1

    def oval(self, center, scale, pigment, bone, axis=None, n=10, rows=6):
        # The long axis of each segment is local Z.
        rot = Rotation.identity()
        if axis is not None:
            v = axis / np.linalg.norm(axis)
            rot = Rotation.from_rotvec(np.arccos(v[2])*np.array([-v[1],v[0],0])/max(1e-9,np.linalg.norm(v[:2])))
        rings = []
        for j in range(rows+1):
            angle = pi*(j/rows-.5)
            ring = []
            for k in range(n):
                a = TAU*k/n
                unit = np.array([cos(angle)*cos(a), cos(angle)*sin(a), sin(angle)])
                normal = unit/scale
                col = color(pigment) * (.86+.14*unit[1])
                ring.append(self.vertex(center + rot.apply(unit*scale), rot.apply(normal/np.linalg.norm(normal)), col, bone))
            if j:
                prev = rings[-1]
                for k in range(n):
                    if j > 1:
                        self.faces.append([prev[k-1],prev[k],ring[k]])
                    if j < rows:
                        self.faces.append([prev[k-1],ring[k],ring[k-1]])
            rings.append(ring)

    def rod(self, a, b, r, pigment, bone):
        delta = np.array(b) - a
        self.oval(a + delta*.5, [r,r,np.linalg.norm(delta)*.56], pigment, bone, delta, 6, 4)

    def striped_body(self, y):
        # One soft turned abdomen with crisp colour breaks and continuous normals.
        n = 20
        zones = [(-53,-41,DARK), (-41,-29,GOLD), (-29,-17,DARK), (-17,-4,GOLD), (-4,9,DARK)]
        for lo, hi, paint in zones:
            for z in np.linspace(lo,hi,6):
                z0 = (z+22)/31
                radius = max(0,1-z0*z0)**.5
                ring = []
                for i in range(n):
                    a = TAU*i/n
                    normal = np.array([cos(a)*radius/25, sin(a)*radius/25, z0/31])
                    pos = (25*cos(a)*radius, y+25*sin(a)*radius, z)
                    ring.append(self.vertex(pos,normal/np.linalg.norm(normal),color(paint)*(.91+.09*sin(a)), 'abdomen'))
                if z != lo:
                    for i in range(n):
                        if prev_z > -53:
                            self.faces.append([prev[i-1],prev[i],ring[i]])
                        if z < 9:
                            self.faces.append([prev[i-1],ring[i],ring[i-1]])
                prev, prev_z = ring, z

    def body(self):
        bee = self.bee
        y = 32 if bee else 10
        z = 21 if bee else 12
        self.bone('spine', (0,y,0), 'root')
        self.bone('head', (0,y,z))
        self.bone('abdomen', (0,y,-6))
        if bee:
            self.striped_body(y)
            self.oval([0,y,8], [24,25,22], '533223', 'spine', n=22, rows=14)
            self.oval([0,y+3,31], [26,25,23], 'ffbd38', 'head', n=22, rows=14)
        else:
            self.oval([0,y,4], [3.8,4,9.5], DARK, 'spine')
            self.oval([0,y,-12], [2.6,2.8,13], INK, 'abdomen')
            for i in range(5):
                self.oval([0,y,-6-i*3.4], [2.9-.22*i,3.1-.23*i,1.7], 'a76b29' if self.swallow else '643e28','abdomen')
            self.oval([0,y,13], [3.5,3.5,4], DARK, 'head')
        for side in (-1, 1):
            suffix = 'L' if side < 0 else 'R'
            # Rounded compound eyes with an enamel catchlight.
            ex, ey, ez, r = (13, 38, 49, 7.3) if bee else (2.4, 10.5, 14.8, 1.96)
            ex -= .14*r
            ez -= .13*r
            mark = len(self.faces)
            self.oval([side*ex,ey,ez], [r,r*1.17,r*.86], BLACK, 'head', n=15, rows=10)
            self.oval([side*ex-r*.32,ey+r*.45,ez+r*.72], [r*.245]*3,GLINT,'head',n=8,rows=5)
            self.oval([side*ex+r*.21,ey-r*.24,ez+r*.82], [r*.105]*3,WHITE,'head',n=6,rows=4)
            self.eye_faces.extend(self.faces[mark:])
            del self.faces[mark:]
            if bee:
                self.oval([side*16,28,47], [5.5,2.3,2.1],'ea7737','head',n=10,rows=5)
                self.rod((0,29,53), (side*4,31,53),.8,DARK,'head')
            antenna = (side*ex*.46,ey+r,ez)
            tip = (side*18,74,52) if bee else (side*10.5,19,29)
            middle = (side*9,68,44) if bee else (side*5,18,24)
            bone = self.bone('antenna'+suffix, antenna, 'head')
            radius = 1.45 if bee else .38
            self.rod(antenna,middle,radius,INK,bone)
            self.rod(middle,tip,radius,INK,bone)
            self.oval(tip,[radius*2.1]*3,DARK if bee else GOLD,bone,n=6,rows=4)
            for leg in [-1,0,1]:
                x = side*(17 if bee else 4)
                z0 = leg*(15 if bee else 6)
                hip = (x*.6, y*.74, z0)
                knee = (x*1.51, y*.55, z0*1.22)
                foot = (x*1.13, y*.045, z0*1.65)
                bone = self.bone('leg'+suffix+str(leg+1),hip)
                self.rod(hip, knee,y*.066,DARK,bone)
                self.rod(knee, foot,y*.048,INK,bone)
                self.rod(foot, (foot[0],y*.045,foot[2]+y*.27),y*.045,INK,bone)
                if bee and leg == -1:
                    self.oval([x*1.38,y*.37,-23],[5,7,5],'ef9427',bone)

    def wing(self, side, hind):
        suffix = ('Hind' if hind else 'Fore')+('L' if side < 0 else 'R')
        bee, swallow = self.bee, self.swallow
        x0, y0, z0 = (11,54,(-5 if hind else 12)) if bee else (2,12,(1 if hind else 7))
        root = self.bone('wing'+suffix, (side*x0,y0,z0))
        tip = self.bone('tip'+suffix, (side*29,y0,z0), root)
        # X/Z silhouette of successive distal vein ends from leading to trailing edge.
        if bee:
            edge = [(29,9),(50,4),(58,-2),(60,-8),(58,-13),(51,-16),(33,-16),(17,-8)]
            if hind:
                edge = [(25,-6),(40,-13),(46,-22),(42,-30),(34,-33),(23,-30),(17,-16)]
        elif swallow:
            edge = [(12,17),(35,32),(47,35),(50,32),(47,25),(44,17),(40,9),(36,3),(31,-1),(19,-5)]
            if hind:
                edge = [(29,1),(36,-8),(37,-14),(34,-19),(31,-23),(29,-25),(28,-35),(29,-40),(26,-42),(25,-38),(25,-27),(19,-28),(13,-27),(8,-23),(5,-15)]
        else:
            edge = [(13,17),(29,27),(40,29),(45,25),(44,18),(41,11),(36,5),(31,0),(20,-4)]
            if hind:
                edge = [(21,0),(30,-3),(33,-10),(32,-17),(28,-22),(22,-25),(16,-26),(10,-24),(6,-15)]
        ink = color('e2e1cf' if bee else '2e1c26' if swallow else '402225')
        light = color('fffdf4' if bee else 'ffda4a' if swallow else 'ff9622')
        for k,(a,b) in enumerate(zip(edge,edge[1:])):
            inn = .13 if not swallow else .28
            outer = .91 if bee else .73 if swallow else .82
            tail = swallow and hind and 5 <= k <= 9
            # Share each vein edge with its neighbour. No decals, no z-fighting.
            rows = []
            for v in [0, inn, outer-.06,outer,.87,.94,1] if not bee else [0,.3,.85,.94,1]:
                row = []
                for u in [0,.12,.49,.88,1]:
                    # A cubic contour passes smoothly through each vein tip.
                    prev = np.array(edge[max(0,k-1)])
                    nxt = np.array(edge[min(len(edge)-1,k+2)])
                    start, end = np.array(a), np.array(b)
                    outer_edge = (start + .5*u*(end-prev+u*(2*prev-5*start+4*end-nxt+
                                  u*(3*(start-end)+nxt-prev))))
                    x = x0 + (outer_edge[0]-x0)*v
                    z = z0 + (outer_edge[1]-z0)*v
                    y = y0 + (x-x0)*(.10 if bee else .045) + (2.4 if bee else 1.4)*sin(pi*v) - (1.6*v if hind else 0)
                    c = ink
                    if 0 < u < 1 and not tail:
                        if inn <= v < outer:
                            c = light*(.77+.23*v)
                        if v == .87 and u == .49:
                            c = color('48c8df' if swallow and hind else WHITE if swallow else 'ffb137')
                            if swallow and hind and k in (3,12):
                                c = color('ff501d')
                        if bee and v < .94:
                            c = light
                    if bee:
                        c = c*.44 + light*.56
                    row.append(self.vertex((side*x,y,z),(-side*.06, .9982,0),c,root,tip,smooth((x-16)/28)))
                if rows:
                    prev = rows[-1]
                    for i in range(1,len(row)):
                        for tri in [[prev[i-1],row[i-1],row[i]],[prev[i-1],row[i],prev[i]]]:
                            if len(set(tuple(self.vertices[j][0]) for j in tri)) > 2:
                                self.faces.append(tri[::side])
                rows.append(row)

    def pose(self, phase, t):
        # t is normalised clip progress. Loop phase modulation preserves the seam.
        moving = phase in ('follow','climb')
        landing = phase == 'climb'
        bee, swallow = self.bee, self.swallow
        q = TAU*t
        beats = (8 if bee else 3) if landing else (18 if bee else 6 if swallow else 9)
        stroke = beats*q + (.18 if bee else .65)*sin(q)
        drive = 1-smooth((t-.44)/.54) if landing else float(moving)
        if swallow and phase == 'follow':
            # Swallowtails punctuate powerful beats with a stretched glide.
            drive *= 1-.94*exp(-((t-.55)/.126)**4)
        if phase == 'follow' and not bee and not swallow:
            drive *= .9+.1*sin(q*2)
        rest = (18 + 44*(.5-.5*cos(q))**1.6 + 6*sin(2*q)) if swallow else (61 + 9*sin(q)-41*(.5-.5*cos(q))**4)
        if phase == 'idle':
            rest = 20+17*sin(q)+23*(.5-.5*cos(3*q))**7
        if bee:
            rest = 34+3*sin(q)+14*max(0,cos(q*3))**16
        if swallow and moving:
            rest = 10
        if landing:
            rest = 35 if bee else 18 if swallow else 61
        for side in [-1,1]:
            suffix = 'L' if side < 0 else 'R'
            for hind in [False,True]:
                key = ('Hind' if hind else 'Fore') + suffix
                a = stroke-(.11 if hind else 0)
                # +Z roll raises the right wing. Spanwise torsion trails the root.
                amplitude = 37 if bee else 48 if swallow else 51
                wave = sin(a)+.09*sin(2*a)
                lift = (rest-4*hind)*(1-drive) + (22 + amplitude*wave + 2*side*sin(q))*drive
                sweep = (33 if bee else 2)*(1-drive) + (19 if bee else 5)*drive*cos(a)
                twist = (10 if bee else 5)*drive*cos(a)
                yield 'wing'+key, (twist,side*sweep,side*lift)
                yield 'tip'+key, (-.5*twist,0,-side*(2+drive*(10*cos(a)-1.7*sin(a))))
            # Each antenna samples the air separately.
            twitch = max(0,sin(q*3 + side*1.3))**8
            yield 'antenna'+suffix, (6*sin(q*2+side),side*(6+8*twitch),side*5*cos(q+side))
            for i in range(3):
                yield 'leg'+suffix+str(i), ((35-9*i)*drive, 0, -side*drive*18)
        nod = max(0,sin(q*2))**8
        yield 'head', (3*drive*cos(stroke)+nod*(1-drive)*8, (1-drive)*9*sin(q) + 2*sin(q*2), (1-drive)*5*sin(3*q))
        yield 'abdomen', (-drive*(11 + 5*cos(stroke-.6)) + 3*sin(q*2),3*sin(q),0)
        flare = 11*sin(pi*t)**3 if landing else 0
        yield 'spine', (-flare-drive*(4+3*sin(stroke-.75)), 0, 3*sin(q)*drive)

    def put(self, values, kind, dtype='f4', bounds=False):
        data = np.asarray(values,dtype='<'+dtype)
        doc = self.glb
        self.bin += b'\0'*(-len(self.bin)%4)
        view = dict(buffer=0,byteOffset=len(self.bin),byteLength=data.nbytes)
        self.bin += data.tobytes()
        desc = dict(bufferView=len(doc['bufferViews']), type=kind, count=len(data),
                    componentType={'f4':5126,'u2':5123,'u1':5121}[dtype])
        if bounds:
            desc.update(min=data.reshape(len(data),-1).min(0).tolist(),max=data.reshape(len(data),-1).max(0).tolist())
        if dtype == 'u1' and kind == 'VEC3':
            desc['normalized'] = True
        doc['bufferViews'].append(view)
        doc['accessors'].append(desc)
        return len(doc['accessors'])-1

    def clip(self, phase):
        flying = phase == 'follow'
        # A 17 Hz sampled buzz reads clearly even at browser frame rates.
        seconds = .48 if phase == 'climb' else (1.08 if self.bee else 1.25) if flying else 4.3 if phase == 'idle' else 5.2
        frames = 48 if phase == 'climb' else (144 if self.bee else 96) if flying else 60
        channels, samplers = [], []
        times = self.put(np.linspace(0, seconds, frames+1),'SCALAR',bounds=True)
        samples = [dict(self.pose(phase,i/frames)) for i in range(frames+1)]
        for bone in samples[0]:
            rotations = Rotation.from_euler('xyz',[s[bone] for s in samples],degrees=True).as_quat()
            if phase != 'climb':
                assert np.allclose(rotations[0],rotations[-1],atol=1e-5)
                rotations[-1] = rotations[0]
            node = list(self.pivots).index(bone)+1
            channels.append(dict(sampler=len(samplers), target=dict(node=node,path='rotation')))
            samplers.append(dict(input=times, output=self.put(rotations,'VEC4')))
        self.glb['animations'].append(dict(name=phase,channels=channels,samplers=samplers))

    def write(self):
        doc = self.glb
        pos, norm, col, joints, weights = zip(*self.vertices)
        prims = []
        for mat, faces in enumerate([self.faces, self.eye_faces]):
            take, indices = np.unique(np.array(faces).flatten(),return_inverse=True)
            skin = np.where(np.array(weights)>0, joints, 0)
            attrs = dict(POSITION=self.put(np.array(pos)[take],'VEC3',bounds=True),
                         NORMAL=self.put(np.array(norm)[take],'VEC3'),
                         COLOR_0=self.put(np.array(col)[take],'VEC3'),
                         JOINTS_0=self.put(skin[take],'VEC4','u1'),
                         WEIGHTS_0=self.put(np.array(weights)[take],'VEC4'))
            for i in attrs.values():
                doc['bufferViews'][i]['target'] = 34962
            elem = self.put(indices,'SCALAR','u2')
            doc['bufferViews'][elem]['target'] = 34963
            prims.append(dict(attributes=attrs,indices=elem,material=mat))
        doc['meshes'] = [dict(name=self.name,primitives=prims)]
        inv = np.repeat(np.eye(4)[None], len(self.pivots),axis=0)
        inv[:,3,:3] = -np.array(list(self.pivots.values()))/1000
        doc['skins'] = [dict(name='rig',joints=list(range(1,len(inv)+1)),skeleton=1,
                             inverseBindMatrices=self.put(inv,'MAT4'))]
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=self.name,mesh=0,skin=0))
        for clip in ['idle','follow','sit','climb']:
            self.clip(clip)
        doc['buffers'] = [dict(byteLength=len(self.bin))]
        js = json.dumps(doc,separators=(',',':')).encode()
        js += b' '*(-len(js)%4)
        content = struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin
        (OUT/(self.name+'.glb')).write_bytes(struct.pack('<4sII',b'glTF',2,len(content)+12)+content)
        print(self.name, len(self.faces)+len(self.eye_faces),'triangles', len(content)//1024,'KiB')


if __name__ == '__main__':
    for insect in ['bumblebee','butterfly','swallowtail']:
        Insect(insect).write()

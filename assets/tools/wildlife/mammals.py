"""Re-skin the four ground visitors and bake their poses in place.

Run with Python 3, NumPy and SciPy. The original body vertices and fur colours are
kept together with the new eye and paw meshes. Bind pivots and gait lengths are measured in millimetres,
Y up, +Z forward. This can also be run again on the generated files.
"""
from pathlib import Path
from math import sin, cos, pi, atan2, hypot
import struct
import subprocess
import json
import numpy as np
from enamel import BLACK, GLINT, GLOSS
from scipy.spatial.transform import Rotation

MODELS = Path(__file__).resolve().parents[2] / 'raw/models/visitors'
# Croup, head, ear inset and inner/outer tail pivot, then the legs. The fawn
# isn't symmetric in its bind pose. Measure its left and right hooves separately.
ANATOMY = {
    'fox': ((0,140,21), (0,190,84), (47,300,72), (0,128,-63), (0,139,-124),
            [(-32,122,87), (32,122,87), (-43,122,-32), (43,122,-32)]),
    'fawn': ((0,148,-30), (6,211,47), (37,263,24), (0,183,-113), (0,176,-139),
             [(-21,151,31), (33,151,19), (-51,157,-108), (26,157,-97)]),
    'otter': ((0,95,3), (0,146,69), (55,213,60), (0,61,-68), (0,30,-114),
              [(-40,93,72), (40,93,72), (-48,79,-39), (48,79,-39)]),
    'badger': ((0,82,-19), (0,94,57), (43,130,62), (0,51,-91), (0,33,-122),
               [(-34,73,41), (34,73,41), (-39,74,-62), (39,74,-62)]),
}
# Period, touchdown times FL FR HL HR, stance share, sweep, height.
# Fox: loping diagonal pairs. Fawn: hind first, then a diagonal pair and
# a high leading forefoot. Otter: two nearly simultaneous bounds. Badger:
# compact rolling diagonal steps with a long support phase.
GAIT = {
    'fox': (.31, (0,.5,.466,.966), .37, 111, 35),
    'fawn': (.36, (.35,.19,0,.17), .29, 124, 51),
    'otter': (.29, (.44,.49,0,.057), .29, 48, 24),
    'badger': (.32, (.02,.52,.42,.92), .43, 45, 15),
}
LIMBS = ('legFL','legFR','legHL','legHR')


def smooth(a,b,x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3-2*t)


def cue(t, start, up, release, end):
    return smooth(start,up,t)*smooth(end,release,t)


def skeleton(animal):
    centre, neck, ear, tail, brush, hips = ANATOMY[animal]
    bones = {'root': (None,(0,0,0)), 'spine': ('root',centre), 'head': ('spine',neck),
             'tail': ('spine',tail), 'brush': ('tail',brush)}
    for side, sign in [('L',-1), ('R',1)]:
        bones['ear'+side] = ('head', (sign*ear[0], *ear[1:]))
    for i, (x,y,z) in enumerate(hips):
        name = LIMBS[i]
        bones[name] = ('spine', (x,y,z))
        # Straight legs fold back through the carpus and forward through the hock.
        bones[name+'2'] = (name,(x, y*.52, z))
        bones[name+'Paw'] = (name+'2',(x, y*.13, z))
    for side,centre in zip(('L','R'),EYES[animal][:2]):
        bones['eye'+side] = ('head',centre)
    return {n:(p,np.array(v,dtype=float)) for n,(p,v) in bones.items()}


def weights(animal, bones, xyz, eyes):
    """Skin by landmark envelopes, preserving seams between colour islands."""
    x,y,z = xyz.T
    _,neck,ear,tail,brush,hips = ANATOMY[animal]
    weights = {}
    if eyes:
        weights['head'] = np.ones_like(x)
    else:
        if animal == 'badger':
            h = smooth(30,84,z) * smooth(34,68,y)
        elif animal == 'otter':
            h = smooth(104,160,y) * smooth(-9,36,z)
        elif animal == 'fawn':
            h = np.maximum(smooth(187,226,y)*smooth(-27,10,z), smooth(56,92,z) * smooth(139,170,y))
        else:
            h = smooth(165,206,y) * smooth(-10,36,z)
        if animal == 'fox':
            e = smooth(285,339,y) * smooth(9,40,abs(x))
        elif animal == 'fawn':
            e = smooth(238,283,y) * smooth(9,37,abs(x)) * smooth(99,65,z)
        else:
            e = smooth(ear[1]-7,ear[1]+8,y) * smooth(ear[0]-9,ear[0]+4,abs(x)) * smooth(30,9,abs(z-ear[2]))
        weights['head'] = h*(1-e)
        weights['earL'],weights['earR'] = h*e*(x<0),h*e*(x>=0)
        t = smooth(tail[2]+8,tail[2]-23,z)*(1-h)
        if animal == 'fox':
            t = smooth(-36,-109,z)*(1-h)
        if animal == 'fawn':
            t *= smooth(137,164,y) * smooth(36,10,abs(x))
        if animal in ('otter','badger'):
            t *= smooth(60,26,abs(x))
        tip = smooth(tail[2]-6,brush[2]-12,z)
        weights['tail'],weights['brush'] = t*(1-tip),t*tip
        body = 1-h-t
        front = smooth((hips[0][2]+hips[2][2])*.5-15,(hips[0][2]+hips[2][2])*.5+15,z)
        left = smooth(8,-8,x)
        for i, name in enumerate(LIMBS):
            hip = hips[i]
            height = hip[1]
            leg = smooth(1.16,.47,y/height) * (front if i<2 else 1-front) * (left if i%2 == 0 else 1-left)
            if animal in ('otter','badger'):
                # These two have low bellies between their short, wide paws.
                leg *= smooth(48,20,abs(z-hip[2])) * smooth(4,20,abs(x)) if i<2 else 0
            elif animal == 'fawn':
                leg *= smooth(54,29,abs(z-hip[2]))
            else:
                leg *= smooth(44,22,abs(z-hip[2])) * smooth(2,22,abs(x))
            knee = smooth(.73,.32,y/height)
            paw = smooth(.24,.09,y/height)
            weights[name] = leg*body*(1-knee)
            weights[name+'2'] = leg*body*(knee-paw)
            weights[name+'Paw'] = leg*body*paw
        weights['spine'] = np.maximum(0,1-sum(weights.values()))
    full = np.stack([weights.get(n,np.zeros_like(x)) for n in bones],axis=1)
    joints = np.argsort(-full,axis=1,kind='stable')[:,:4]
    w = np.take_along_axis(full,joints,axis=1)
    return joints.astype('u1'), (w/w.sum(1,keepdims=True)).astype('<f4')


def stance(u, duty, sweep, lift):
    """A constant velocity stance followed by a smooth return, with toe roll."""
    if u < duty:
        return sweep*(.5-u/duty), 0., 0.
    t = (u-duty)/(1-duty)
    arc = sin(pi*t)**2
    return sweep*(smooth(0,1,t)-.5), lift*arc, 22*sin(2*pi*t)*arc


def pose(animal, bones, clip, t):
    w = t*2*pi
    _, strikes, duty, sweep, lift = GAIT[animal]
    bend = nod = look = tilt = yaw = lean = wag = tail_up = tip = 0.
    body_y = side = advance = tuck = jump = 0.
    ear = [0., 0.]
    moving = clip == 'follow'
    if moving:
        if animal == 'fox':
            body_y = -6-6*cos(2*w-2.2)
            bend, nod, tilt = 3*sin(2*w), -3*sin(2*w-.3), -2*sin(w)
            yaw, lean, side = 3*sin(w), 3*cos(w), 4*sin(w-.2)
            wag, tip, tail_up = -13*sin(w-.4), -14*sin(w-1.6), 5*cos(2*w)
            ear = [6+6*sin(2*w-.4), 8+6*sin(2*w-.6)]
        elif animal == 'fawn':
            body_y = 25*cue(t,.56,.8,.82,1.)-9*sin(pi*t)**2
            bend = 7*sin(w-1.9)
            nod = -bend*.55 + 4*sin(w)
            tilt, side = -3*sin(w), 4*sin(w)
            tail_up, wag = 24+10*cos(w), 10*sin(w)
            ear = [14+10*sin(w), 15+10*sin(w-.4)]
        elif animal == 'otter':
            body_y = 18+17*cue(t,.64,.84,.86,1)
            bend = 6-10*sin(w+.12)
            nod = -bend*.55
            wag, tip, tail_up = 8*sin(w), 9*sin(w-1), 13+7*sin(w-1.7)
            lean, side = 2*cos(w), 3*cos(w)
        else:
            body_y = 18-3*cos(2*w-1.8)
            bend, nod, tilt = 2*sin(2*w), 4*sin(2*w-.7), -3*sin(w)
            yaw, lean, side = 4*sin(w), 4*cos(w), 4*sin(w-.2)
            wag, tip, tail_up = -10*sin(w-.4), -9*sin(w-1.6), 5*cos(2*w)
    elif clip == 'climb':
        gather = cue(t,0,.15,.17,.27)
        land = cue(t,.64,.74,.76,1)
        jump = sin(pi*np.clip((t-.2)/.51,0,1))**2
        body_y = bones['legFL'][1][1]*(.78*jump-.13*gather-.14*land)
        bend, nod = -11*sin(2*pi*t)*jump+6*land, -8*jump-5*land
        tail_up, wag = 8*jump, 14*jump
        ear = [16*jump, 13*jump]
    else:
        sit = clip == 'sit'
        # Each gesture has an anticipation, a held fixation and a slower release.
        glance = cue(t,.06,.115,.26,.345)
        listen = cue(t,.52,.62,.8,.94)
        sniff = cue(t,.29,.41,.49,.61)
        pulse = cos(9*w)*sniff
        breath = sin(2*w) + .35*sin(3*w-.2)
        bend, body_y = -.85*breath, 1.6*breath
        if animal == 'fox':
            tuck = 1 if sit else 0
            body_y -= 19*tuck
            bend -= 14*tuck
            advance = -9*tuck
            nod = 13*tuck + 15*sniff + 2*pulse - 6*listen
            look, tilt = 23*glance-17*listen, 10*listen - 4*glance
            wag, tip = 20*tuck+9*sin(w), 22*tuck + 11*sin(w-.85)+5*listen
            tail_up = 17*tuck+4*breath
            ear = [22*cue(t,.03,.07,.11,.15), 28*cue(t,.49,.56,.59,.7)]
        elif animal == 'fawn':
            feed = cue(t,.19,.42,.69,.92) if sit else 0
            bend += 14*feed
            body_y -= 13*feed
            nod = 42*feed + 4*pulse - 7*glance + 9*sniff
            look = 13*glance-16*listen*(1-feed)
            tilt = -6*glance
            wag = 33*cue(t,.035,.067,.08,.16)-22*cue(t,.14,.17,.18,.24)
            tail_up = 13*glance
            ear = [28*cue(t,.05,.08,.23,.31), 34*cue(t,.69,.72,.79,.86)]
        elif animal == 'otter':
            bend -= 10 if sit else 0
            nod, look, tilt = 12*sniff-10*glance, 18*listen-16*glance, 14*listen
            wag, tip = 6*sin(w), 11*sin(w-1)
            body_y += 5 + (5 if sit else 0)
            side = 4*sin(w)
            tail_up = 9 if sit else 5
        else:
            bend += 3*sniff
            nod = (9 if sit else 3) + 13*sniff + 5*pulse + 5*listen
            look, tilt = 19*listen-14*glance, 5*glance
            wag, tip = 9*glance, 8*sin(2*w)
            body_y += 6 if sit else 12
            side = 3*sin(w)

    if animal in ('otter', 'badger') and clip == 'climb':
        body_y += 14
    angles = {'spine': (bend,yaw,lean), 'head': (nod,look,tilt),
              'tail': (tail_up,wag,0), 'brush': (0,tip,0),
              'earL': (-ear[0],-ear[0],ear[0]*.6), 'earR': (-ear[1],ear[1],-ear[1]*.6)}
    offsets = {'root': np.array([side,body_y,advance])}
    spine = Rotation.from_euler('xyz', angles['spine'], degrees=True)
    centre = bones['spine'][1]
    for i,name in enumerate(LIMBS):
        hip = bones[name][1]
        ankle = bones[name+'Paw'][1]
        u = (t-strikes[i])%1
        dz,dy,roll = stance(u,duty,sweep,lift) if moving else (0.,0.,0.)
        if jump:
            dz += (sweep*.35 if i<2 else -sweep*.35)*jump
            dy += jump*(lift+hip[1]*.78)
        if i>=2:
            dz += 19*tuck
        if animal in ('otter','badger') and moving and i>=2:
            dy += 4 * sin(pi*u)**2
        if animal == 'fawn' and moving:
            dy += body_y*.8 if body_y>0 else 0.
        # Solve the knee in the sagittal plane. The contact target is specified
        # in ground space. The paw counter-rotates against the lower limb.
        origin = offsets['root'] + centre + spine.apply(hip-centre)
        target = ankle + [0,dy,dz]
        delta = target-origin
        theta = atan2(delta[2],-delta[1])
        height = hip[1]-ankle[1]
        reach = hypot(delta[2],delta[1])
        fold = np.clip(1-reach/height,0,.54)
        flex = (1 if i<2 else -1)*np.arccos(1-fold)
        if animal in ('otter','badger'):
            flex *= .55
        thigh = Rotation.from_rotvec([flex-theta,0,0])
        shin = Rotation.from_rotvec([-flex-theta,0,0])
        knee = (origin + target)*.5 + thigh.apply([0,-height*.25,0])-shin.apply([0,-height*.25,0])
        rotations = [spine.inv()*thigh, thigh.inv()*shin, shin.inv()*Rotation.from_euler('x',roll,degrees=True)]
        for joint,rotation in zip([name,name+'2',name+'Paw'],rotations):
            angles[joint] = rotation.as_euler('xyz',degrees=True)
        offsets[name+'2'] = thigh.inv().apply(knee-origin) - (bones[name+'2'][1]-hip)
        offsets[name+'Paw'] = shin.inv().apply(target-knee) - (ankle-bones[name+'2'][1])
    return angles,offsets


def array(g, data, index):
    a = g['accessors'][index]
    view = g['bufferViews'][a['bufferView']]
    dtype = {5121:'u1', 5123:'<u2', 5126:'<f4'}[a['componentType']]
    size = {'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    start = view.get('byteOffset',0) + a.get('byteOffset',0)
    return np.frombuffer(data,dtype,count=a['count']*size,offset=start).reshape(-1,size)


def read(path, original=False):
    raw = subprocess.check_output(['git','show','68eb7f65:assets/raw/models/visitors/'+path.name]) if original else path.read_bytes()
    length = struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+length]),bytearray(raw[28+length:])


def write(path,g,data):
    g['buffers'] = [{'byteLength':len(data)}]
    meta = json.dumps(g,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    path.write_bytes(struct.pack('<4sIIII', b'glTF',2,28+len(meta)+len(data),len(meta),0x4e4f534a)
                     + meta + struct.pack('<II',len(data),0x004e4942) + data)


def hind_paws(animal, bones, g, data):
    """The two crouched sculpts have a continuous haunch down to the ground.
    Give them independent tapered hocks with forward-swept toes for running.
    Seven ring profiles per side, 204 extra triangles total.
    """
    p = g['meshes'][0]['primitives'][0]
    if 'hind_paws' in p.get('extras', {}):
        return
    arrays = [array(g,data,i).copy() for i in range(12)]
    fur = np.median(arrays[2][arrays[0][:,1]<.02],axis=0)
    paw = []
    normal = []
    colors = []
    joints = []
    weights = []
    faces = []
    for limb in LIMBS[2:]:
        x,_,z = bones[limb][1]
        j = [list(bones).index(n) for n in (limb,limb+'2',limb+'Paw')]+[0]
        start = len(arrays[0])+len(paw)
        profile = [
            (75,0,18,21, [1,0,0,0]),
            (51,-4,20,23,[.79,.21,0,0]),
            (36,-7,15,17,[.32,.68,0,0]),
            (21,-6,14,17,[0,.89,.11,0]),
            (14,5,17,27,[0,.17,.83,0]),
            (6,8,17,30,[0,0,1,0]),
            (0,7,13,24,[0,0,1,0])]
        for i,(h,dz,rx,rz,w) in enumerate(profile):
            for u in range(8):
                a = u*pi/4
                paw.append([x+rx*cos(a),h,z+dz+rz*sin(a)])
                colors.append(fur*(.76+.24*smooth(8,40,h)))
                norm = np.array([cos(a),[-.05,-.18,-.25,.18,.5,-.22,-1.4][i],sin(a)])
                normal.append(norm/np.linalg.norm(norm))
                joints.append(j)
                weights.append(w)
                if i:
                    left = start+(i-1)*8+u
                    right = start+(i-1)*8+(u+1)%8
                    faces.extend([left,right,left+8, right,right+8,left+8])
        for u in range(1,7):
            faces.extend([start+48,start+48+u,start+49+u])
    attrs = [np.asarray(paw)*.001, normal, colors, joints, weights, np.array(faces)[:,None]]
    for idx, value in enumerate(attrs):
        arrays[idx] = np.vstack((arrays[idx],np.asarray(value,dtype=arrays[idx].dtype)))
    data.clear()
    for i, arr in enumerate(arrays):
        data.extend(bytes(-len(data)%4))
        g['bufferViews'][i].update(byteOffset=len(data),byteLength=arr.nbytes)
        data.extend(arr.tobytes())
        g['accessors'][i]['count'] = len(arr)
    p['extras'] = {'hind_paws':len(paw)}


# Eye placement follows the sculpt's tilt and yaw, particularly the otter.
# Positions are measured separately on the two sides of each face.
EYES = {
    'fox': ((-34,264,142),(32,264,142),18),
    'fawn': ((-21,226,106),(46,235,110),16),
    'badger': ((-34,103,112),(30,104,113),14),
    'otter': ((-56,194,104),(2,195,134),13),
}


def polish_eyes(animal, bones, g, data):
    """Replace the old faceted beads with round eyes and two warm pin lights."""
    attrs = [[] for _ in range(6)]
    n = list(bones).index
    for side,centre in zip(('L','R'),EYES[animal][:2]):
        radius = EYES[animal][2]
        outward = -.40 if side=='L' else .40
        if animal=='otter':
            outward -= .4
        elif animal=='fawn':
            outward += .16
        basis = Rotation.from_euler('y',outward)
        c = np.array(centre) - radius*basis.apply([0,0,.21])
        for rel,r,lat,lon in [((0,0,0),1.,10,18), ((-.26,.37,.87),.245,6,10), ((.29,.10,.944),.105,5,8)]:
            first = len(attrs[0])
            for j in range(lat+1):
                h = pi*j/lat
                for u in range(lon):
                    a = 2*pi*u/lon
                    v = np.array([sin(h)*cos(a),cos(h),sin(h)*sin(a)])
                    normal = basis.apply(v)
                    pos = c + radius*basis.apply(np.array(rel)+r*v)
                    tint = GLINT if r < 1 else BLACK
                    attrs[0].append(pos*.001)
                    attrs[1].append(normal)
                    attrs[2].append(tint)
                    attrs[3].append([n('eye'+side),0,0,0])
                    attrs[4].append([1.,0.,0.,0.])
                    left = first+j*lon+u
                    right = first+j*lon+(u+1)%lon
                    if j<lat:
                        if j:
                            attrs[5].extend([left,right,left+lon])
                        if j<lat-1:
                            attrs[5].extend([right,right+lon,left+lon])
    # Primitives are independent so the fur palette is untouched.
    del data[g['bufferViews'][6]['byteOffset']:]
    for i, values in enumerate(attrs,6):
        a = g['accessors'][i]
        dtype = {5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']]
        arr = np.array(values,dtype=dtype)
        a['count'] = len(arr)
        if i == 6:
            a.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        data.extend(bytes(-len(data)%4))
        g['bufferViews'][i].update(byteOffset=len(data),byteLength=arr.nbytes)
        data.extend(arr.tobytes())
    g['materials'][1]['pbrMetallicRoughness']['roughnessFactor'] = GLOSS


def rebuild(path):
    g, data = read(path, original=True)
    animal = path.stem
    bones = skeleton(animal)
    names = list(bones)
    # Retain the two primitives (coat and eyes) and their attribute buffers.
    primitives = g['meshes'][0]['primitives']
    assert len(primitives)==2 and [m['indices'] for m in primitives]==[5,11]
    g['accessors'] = g['accessors'][:12]
    g['bufferViews'] = g['bufferViews'][:12]
    end = max(v['byteOffset']+v['byteLength'] for v in g['bufferViews'])
    data = data[:end]
    for i,p in enumerate(primitives):
        attr = p['attributes']
        n = g['accessors'][attr['POSITION']]['count'] - p.get('extras',{}).get('hind_paws',0)
        xyz = array(g,data,attr['POSITION'])[:n]*1000
        joints, w = weights(animal,bones,xyz,i==1)
        array(g,data,attr['JOINTS_0'])[:n] = joints
        array(g,data,attr['WEIGHTS_0'])[:n] = w

    if animal in ('otter','badger'):
        hind_paws(animal,bones,g,data)

    polish_eyes(animal,bones,g,data)

    def add(values, kind):
        values = np.asarray(values,dtype='<f4')
        data.extend(bytes(-len(data)%4))
        g['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':values.nbytes})
        data.extend(values.tobytes())
        a = {'bufferView':len(g['bufferViews'])-1,'type':kind,'count':len(values),'componentType':5126}
        if kind=='SCALAR':
            a.update(min=[float(values.min())],max=[float(values.max())])
        g['accessors'].append(a)
        return len(g['accessors'])-1

    g['nodes'] = []
    inverse = []
    for i, (name,(parent,pivot)) in enumerate(bones.items()):
        local = pivot-bones[parent][1] if parent else pivot
        g['nodes'].append({'name':name, 'translation':(local*.001).tolist()})
        if parent:
            g['nodes'][names.index(parent)].setdefault('children',[]).append(i)
        inv = np.eye(4)
        inv[3,:3] = -pivot*.001 # GLTF packs matrices in column-major order.
        inverse.append(inv)
    g['nodes'].append({'name':animal,'mesh':0,'skin':0})
    g['nodes'].append({'name':'rig','children':[len(bones),0]})
    g['scenes'][0]['nodes'] = [len(bones)+1]
    g['skins'] = [{'inverseBindMatrices':add(inverse,'MAT4'),'joints':list(range(len(bones))),'name':'rig'}]
    g['animations'] = []
    for clip,duration,steps in [('idle',5.6,96),('follow',GAIT[animal][0],24),('sit',6.2,96),('climb',.85,28)]:
        anim = {'name':clip,'channels':[],'samplers':[]}
        g['animations'].append(anim)
        samples = [pose(animal,bones,clip,i/steps) for i in range(steps+1)]
        if clip != 'climb':
            samples[-1] = samples[0]
        times = np.linspace(0,duration,steps+1)
        key_times = {}

        def track(idx, prop, vals, tolerance):
            # Uniform sampling during authoring, then sparse linear keys, including
            # constants so PlayCanvas can blend all channels between actions.
            keys = [0]
            def reduce(i,j):
                if j-i>1:
                    line = np.linspace(vals[i],vals[j],j-i+1)
                    errors = np.linalg.norm(vals[i:j+1]-line,axis=1)
                    n = i+int(errors.argmax())
                    if errors[n-i]>tolerance:
                        reduce(i,n)
                        reduce(n,j)
                        return
                keys.append(j)
            reduce(0,len(vals)-1)
            key = tuple(keys)
            if key not in key_times:
                key_times[key] = add(times[keys], 'SCALAR')
            out = add(vals[keys], 'VEC4' if prop=='rotation' else 'VEC3')
            anim['channels'].append({'sampler':len(anim['samplers']),'target':{'node':idx,'path':prop}})
            anim['samplers'].append({'input':key_times[key],'output':out,'interpolation':'LINEAR'})

        for idx,name in enumerate(names):
            if name.startswith('eye'):
                blink = []
                for t in np.linspace(0,1,steps+1):
                    closed = 0
                    if clip in ('sit','idle'):
                        for mark in (.33,.82):
                            closed += cue(t,mark-.013,mark,mark+.004,mark+.024)
                    blink.append([1,1-.92*closed,1])
                track(idx,'scale',np.array(blink),.002)
            elif name != 'root':
                q = Rotation.from_euler('xyz',[r[name] for r,_ in samples],degrees=True).as_quat()
                for i in range(1,len(q)):
                    if q[i-1] @ q[i] < 0:
                        q[i] *= -1
                track(idx,'rotation',q,.0016)
            if name in samples[0][1]:
                pos = np.array(g['nodes'][idx]['translation']) + np.array([o[name] for _,o in samples])*.001
                track(idx,'translation',pos,.00025)
    write(path,g,data)


if __name__ == '__main__':
    for animal in ANATOMY:
        path = MODELS/(animal+'.glb')
        rebuild(path)
        print(animal, path.stat().st_size)

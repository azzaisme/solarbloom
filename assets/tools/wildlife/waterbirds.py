"""Rebuild the three birds from their original, painted mesh blobs.

Run from the repository root with Python, NumPy and SciPy. Bind positions are
in glTF metres, Y up, beak pointing down +Z. The resting silhouette determines
in-game size, so even the long heron primaries are bound folded.
"""
import json
import struct
import subprocess
from math import cos, sin, pi
from pathlib import Path

import numpy as np
from enamel import BLACK, GLINT, GLOSS
from scipy.spatial.transform import Rotation

SOURCES = {
    "visitors/heron": "2081e779837662b4d88395ce71d0428f564b65a9",
    "fauna/duck": "867aa2e912277b5ed2b81e32916f7de632578838",
    "fauna/pigeon": "a7b782cc6570496d0c3ffa3801609082c9d5aa24",
}
SIDES = [(-1, "L"), (1, "R")]
TAU = 2 * pi


def smooth(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def event(t, start, peak, release, end):
    return smooth((t-start)/(peak-start)) * smooth((end-t)/(end-release))


def rot(x=0, y=0, z=0):
    return Rotation.from_euler("xyz", [x, y, z], degrees=True)


def pose(turn=None, offset=(0, 0, 0), size=(1, 1, 1)):
    return turn if turn is not None else rot(), np.array(offset), np.array(size)


class Rig:
    def __init__(self, path):
        self.file = Path("assets/raw/models") / (path + ".glb")
        raw = subprocess.check_output(["git", "cat-file", "blob", SOURCES[path]])
        end = 20 + struct.unpack_from("<I", raw, 12)[0]
        self.src = json.loads(raw[20:end])
        self.data = raw[end+8:]
        self.index = {}
        self.origin = {}
        self.transforms = {}
        self.positions = {}
        self.binary = bytearray()
        self.doc = dict(asset={"version": "2.0", "generator": "Solarbloom waterbirds"},
                        scenes=[{"nodes": [0]}], scene=0, materials=self.src["materials"],
                        accessors=[], bufferViews=[], nodes=[dict(name="rig", children=[])],
                        meshes=[dict(name=self.file.stem, primitives=[])], animations=[])

    def read(self, i):
        a = self.src["accessors"][i]
        v = self.src["bufferViews"][a["bufferView"]]
        dtype = {5123: "<u2", 5126: "<f4"}[a["componentType"]]
        return np.frombuffer(self.data, dtype, offset=v.get("byteOffset", 0),
                             count=v["byteLength"]//np.dtype(dtype).itemsize).reshape(a["count"], -1)

    def put(self, data, kind, component=5126, limits=False):
        arr = np.array(data, dtype={5121: "u1", 5123: "<u2", 5126: "<f4"}[component])
        n = len(self.doc["accessors"])
        self.doc["bufferViews"].append(dict(buffer=0, byteOffset=len(self.binary), byteLength=arr.nbytes))
        self.binary.extend(arr.tobytes())
        self.binary.extend(bytes(-len(self.binary) % 4))
        a = dict(bufferView=n, componentType=component, count=len(arr), type=kind)
        if limits:
            a.update(min=arr.reshape(len(arr), -1).min(0).tolist(), max=arr.reshape(len(arr), -1).max(0).tolist())
        self.doc["accessors"].append(a)
        return n

    def joint(self, name, parent, location, bind=pose()):
        self.index[name] = len(self.index)
        parent_node = self.index[parent]+1 if parent else 0
        self.doc["nodes"][parent_node].setdefault("children", []).append(len(self.doc["nodes"]))
        self.positions[name] = np.array(location)
        self.origin[name] = self.positions[name] - self.positions.get(parent, 0)
        r, ofs, s = bind
        tr = self.origin[name] + ofs
        m = np.eye(4)
        m[:3, :3] = r.as_matrix() * s
        m[:3, 3] = tr
        self.transforms[name] = self.transforms.get(parent, np.eye(4)) @ m
        self.doc["nodes"].append(dict(name=name, translation=tr.tolist(),
                                      rotation=r.as_quat().tolist(), scale=s.tolist()))

    def mesh(self, xyz, normals, colours, triangles, weights, mat):
        joints = np.zeros((len(xyz), 4), np.uint8)
        gains = np.zeros((len(xyz), 4))
        for i, row in enumerate(weights):
            for j, (name, value) in enumerate(sorted(row.items(), key=lambda pair: -pair[1])[:4]):
                joints[i, j], gains[i, j] = self.index[name], value
        gains /= gains.sum(axis=1, keepdims=True)
        attrs = dict(POSITION=self.put(xyz, "VEC3", limits=True),
                     NORMAL=self.put(normals, "VEC3"), COLOR_0=self.put(colours, "VEC3"),
                     JOINTS_0=self.put(joints, "VEC4", 5121), WEIGHTS_0=self.put(gains, "VEC4"))
        index = self.put(np.ravel(triangles), "SCALAR", 5123)
        self.doc["meshes"][0]["primitives"].append(dict(attributes=attrs, indices=index, material=mat))

    def eyes(self, a):
        """Round the old low-poly eyes, keeping the painted sockets in place."""
        centres = self.read(a["POSITION"])
        colour = self.read(a["COLOR_0"])
        heron = self.file.stem == "heron"
        self.doc["materials"][1]["pbrMetallicRoughness"]["roughnessFactor"] = GLOSS
        self.doc["materials"].append({
            "name": "daylight", "emissiveFactor": [.72, .71, .62],
            "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .18},
        })
        shapes = ([], [])
        for side, suffix in SIDES:
            src = centres[(centres[:,0]*side > 0) & (colour[:,0] < .04)]
            centre = np.mean(src, axis=0)
            r = .56*np.ptp(src, axis=0).max()
            if heron:
                # The source puts a second pair of eyes on the bill. Use the
                # sockets painted on the actual skull instead.
                centre = np.array([.040 if side > 0 else -.024,.452,.049])
                r = .014
            centre -= r * np.array([side*.16, 0, .09])
            name = "eye"+suffix
            self.joint(name, "head", centre)
            shapes[0].append((name, centre, r))
            for dx, dy, dz, size in [(.64,.45,.58,.246),(.32,-.21,.91,.095)]:
                shapes[1].append((name, centre+r*np.array([side*dx,dy,dz]), size*r))
        for material, instances in enumerate(shapes,1):
            p,n,c,faces,w = [],[],[],[],[]
            rings, sides = (14,20) if material == 1 else (7,10)
            for name, centre, radius in instances:
                for i in range(rings+1):
                    a = pi*i/rings
                    for k in range(sides):
                        b = TAU*k/sides
                        normal = np.array([sin(a)*cos(b),cos(a),sin(a)*sin(b)])
                        p.append(centre+radius*normal)
                        n.append(normal)
                        w.append({name: 1})
                        c.append(GLINT if material == 2 else BLACK)
                        if i:
                            j = len(p)-1
                            h = j+1 if k+1 < sides else j+1-sides
                            if i > 1:
                                faces.append((j-sides,h-sides,h))
                            if i < rings:
                                faces.append((j-sides,h,j))
            self.mesh(p,n,c,faces,w,material)

    def original(self, skin):
        for p in self.src["meshes"][0]["primitives"]:
            a = p["attributes"]
            if p["material"] == 1:
                self.eyes(a)
                continue
            xyz = self.read(a["POSITION"])
            w = [skin(*v) for v in xyz]
            self.mesh(xyz, self.read(a["NORMAL"]), self.read(a["COLOR_0"]),
                      self.read(p["indices"]), w, p["material"])

    def animate(self, name, seconds, n, fn):
        times = self.put(np.linspace(0, seconds, n+1), "SCALAR", limits=True)
        frames = [fn(i/n) for i in range(n+1)]
        if name != "climb":
            frames[-1] = frames[0]
        clip = dict(name=name, samplers=[], channels=[])
        for joint, idx in self.index.items():
            rs, ts, ss = zip(*(f.get(joint, pose()) for f in frames))
            if joint.startswith("eye") and name in ("idle", "sit"):
                t = np.linspace(0,1,n+1)
                blink = event(t,.036,.052,.056,.081) + event(t,.739,.752,.762,.79)
                ss = [(1,1-.91*b,1) for b in blink]
            q = np.array([r.as_quat() for r in rs])
            for i in range(1, len(q)):
                if np.dot(q[i], q[i-1]) < 0:
                    q[i] *= -1
            for key, values in [("rotation", q), ("translation", ts+self.origin[joint]), ("scale", np.array(ss))]:
                # Every clip explicitly resets a joint that another clip moves.
                if key == "scale" and not joint.startswith(("wing", "eye", "ankle")):
                    continue
                if key == "translation" and joint not in ("root", "spine", "head", "legL", "legR", "neck"):
                    continue
                output = self.put(values, "VEC4" if key == "rotation" else "VEC3")
                clip["channels"].append(dict(sampler=len(clip["samplers"]), target=dict(node=idx+1, path=key)))
                clip["samplers"].append(dict(input=times, output=output))
        self.doc["animations"].append(clip)

    def save(self):
        ibm = np.linalg.inv(list(self.transforms.values())).transpose(0, 2, 1)
        self.doc["skins"] = [dict(name="rig", inverseBindMatrices=self.put(ibm, "MAT4"),
                                   joints=list(range(1, len(ibm)+1)), skeleton=1)]
        self.doc["nodes"][0]["children"].append(len(self.doc["nodes"]))
        self.doc["nodes"].append(dict(name=self.file.stem, mesh=0, skin=0))
        self.doc["buffers"] = [dict(byteLength=len(self.binary))]
        text = json.dumps(self.doc, separators=(",", ":"), allow_nan=False).encode()
        text += b" " * (-len(text) % 4)
        head = struct.pack("<4sIII4s", b"glTF", 2, 28+len(text)+len(self.binary), len(text), b"JSON")
        self.file.write_bytes(head + text + struct.pack("<I4s", len(self.binary), b"BIN") + self.binary)


class Plumage:
    """Rows of cambered feathers. Each vane tapers to a rounded point and
    curves away from the leading edge, with overlapping coverts above it."""
    def __init__(self, rig):
        self.rig = rig
        self.p, self.n, self.c, self.f, self.w = [], [], [], [], []

    def feather(self, joint, a, b, width, tint, sweep=0, outward=(0, 1, 0)):
        m = self.rig.transforms[joint]
        a = np.array(a)
        v = b-a
        across = np.cross(v, outward)
        across /= np.linalg.norm(across)
        up = np.cross(across, v)
        up /= np.linalg.norm(up)
        rows = 8
        for i in range(rows+1):
            t = .5 - .5*cos(pi*i/rows)
            radius = width * (.003 + (4*t*(1-t))**.42 * (1.09-.20*t))
            centre = a + t*v + (t*t-t)*sweep*across + .22*radius*up
            for k in range(7):
                phi = TAU*k/7
                pt = centre + radius*(cos(phi)*across + .20*sin(phi)*up)
                pt = pt-self.rig.positions[joint]
                self.p.append(m[:3,:3] @ pt + m[:3,3])
                n = np.linalg.solve(m[:3,:3].T, .2*cos(phi)*across + sin(phi)*up)
                self.n.append(n/np.linalg.norm(n))
                self.c.append(np.array(tint) * (.72 + .25*t + .10*sin(phi)))
                self.w.append({joint: 1})
                if i:
                    h = len(self.p)-1
                    j = h+1 if k != 6 else h-6
                    self.f.extend([(h-7, h, j), (j, j-7, h-7)])

    def finish(self):
        self.rig.mesh(self.p, self.n, self.c, self.f, self.w, 0)


def mix(row, name, k):
    if k <= 0:
        return row
    return {**{joint: weight*(1-k) for joint, weight in row.items()}, name: k}


def heron_skin(x, y, z):
    side = "R" if x > 0 else "L"
    w = {"spine": 1.}
    if y < .20:
        leg = (1-smooth((y-.135)/.052)) * max(smooth((z+.095)/.035), 1-smooth((y-.055)/.045))
        w = mix(w, "leg"+side, leg)
        w = mix(w, "ankle"+side, 1-smooth((y-.018)/.011))
        w = mix(w, "spur"+side, (1-smooth((y-.018)/.012)) * (1-smooth((z+.049)/.025)))
    w = mix(w, "tail", smooth((-z-.111)/.066) * (1-smooth((y-.14)/.097)))
    # Follow the S of the neck, keeping the slate back attached to the chest.
    throat = smooth((z+.019)/.056) * smooth((y-.198)/.082)
    w = mix(w, "neck", throat)
    w = mix(w, "nape", smooth((y-.299)/.062) * max(throat, smooth((y-.335)/.035)))
    return mix(w, "head", smooth((y-.355)/.043))


def wing_pose(side, open_ratio, phase, pitch, brake):
    # Humerus sweeps first. The wrist lags on the way up, opening late
    # before the power stroke fans the outer flight feathers.
    v = open_ratio
    stroke = 37*sin(phase) + 6*sin(2*phase)
    recovery = (1+cos(phase))*.5
    adduction = 83*(1-v) + v*(6+9*recovery)
    flap = v*(stroke+8+18*brake)
    wing = (rot(x=-pitch*v-31*(1-v)) * rot(z=side*flap) *
            rot(y=side*adduction) * rot(x=-70*(1-v) + v*(8-16*recovery-25*brake)))
    elbow = rot(z=side*v*(8*sin(phase-.68)-7*recovery), y=-side*v*(14+13*recovery))
    wrist = rot(z=side*v*(17*sin(phase-1.35)-11*recovery), y=side*v*(14+29*recovery))
    return (pose(wing, size=(.55+.45*v, .77+.23*v, .47+.53*v)), pose(elbow), pose(wrist))


def heron_feathers(plumes, side, suffix):
    def add(bone, a, b, width, colour, sweep=.01):
        x, y, z = a
        u, v, w = b
        plumes.feather(bone+suffix, (side*x, y, z), (side*u, v, w), width, colour, sweep*side)

    for i, joint in enumerate(("wing", "elbow", "wrist")):
        # A broad leading edge bridges the joints, including the folded pose.
        x, end = [(.037, .18), (.134, .29), (.249, .39)][i]
        add(joint, (x,.291,.014), (end,.279,.018), .049, (.31,.396,.54))
    for i in range(11):
        f = i/10
        add("wrist", (.265+.052*f,.281-.008*f,.022), (.292+.185*sin(f*1.83),.267-.022*f,-.143+.143*f**1.8),
            .028-.012*f, (.035+.02*f,.057+.025*f,.123+.03*f), .038)
    for i in range(14):
        f = i/13
        x = .059+.20*f
        joint = "wing" if i < 7 else "elbow"
        add(joint, (x,.281-.005*f,.024), (x+.045*f,.281-.009*f,-.084-.056*sin(pi*f*.60)), .023,
            (.075,.127,.223), .021)
    for row in range(2):
        for i in range(16):
            f = i/15
            x = .052+.266*f
            joint = "wing" if i < 6 else "elbow" if i < 12 else "wrist"
            z = -.071 - .027*sin(f*pi) + .035*row + .034*f**4
            val = .67 + .25*row + .07*cos(i*2.0)
            add(joint, (x,.288+.006*row-.005*f,.037), (x+.012+.054*f**2,.291+.008*row-.005*f,z),
                .023, np.array([.34,.44,.62])*val, .014)


def heron_frame(mode, t):
    fly = mode == "follow"
    land = mode == "climb"
    u = TAU*t
    open_ratio = 1. if fly else 1-smooth((t-.44)/.56) if land else 0.
    airborne = 1. if fly else 1-smooth((t-.08)/.65) if land else 0.
    brake = event(t, .02, .33, .47, .81) if land else 0
    stroke = u if fly else u*1.12 + .96
    # A held gaze, slow stalking lean, quick jab and a swallow.
    stalk = event(t,.12,.35,.52,.71) if mode == "idle" else 0.
    catch = event(t,.43,.474,.486,.58) if mode == "idle" else 0.
    gulp = event(t,.57,.64,.66,.72) if mode == "idle" else 0.
    gaze = (event(t,.02,.08,.16,.21)*29 - event(t,.72,.77,.89,.965)*37
            if mode in ("idle", "sit") else 0.)
    breath = sin(u*2) if mode in ("idle", "sit") else 0.
    pitch = 30*airborne + 6*stalk + .75*breath - 4*brake + 2*airborne*sin(stroke-.7)
    compression = event(t,.58,.76,.78,.96) if land else 0.
    neck = 15*airborne+7*stalk+24*catch-5*gulp-1.3*breath
    nape = 6*airborne+9*stalk+17*catch+3*gulp
    head = -pitch-neck-nape-15*airborne+28*stalk+49*catch-22*gulp-2*brake
    d = {
        "spine": pose(rot(x=pitch), (0,-.009*airborne*sin(stroke-.7)-.013*compression,.009*stalk)),
        "neck": pose(rot(x=neck)),
        "nape": pose(rot(x=nape)),
        "head": pose(rot(head,gaze,4*sin(u)*abs(gaze)/30)),
        "tail": pose(rot(-.44*pitch-5*brake,-.24*gaze,-1.8*breath)),
    }
    for side, suffix in SIDES:
        trail = (1. if fly else 1-smooth(t/.57) if land else 0.)
        d["leg"+suffix] = pose(rot(x=(91+side*2)*trail - 16*brake))
        d["ankle"+suffix] = pose(rot(x=95*trail+10*brake), size=(1-.4*trail,1,1.17*trail+(1-trail)))
        d["spur"+suffix] = pose(rot(x=-56*trail))
        for name, frame in zip(("wing","elbow","wrist"), wing_pose(side, open_ratio, stroke, pitch, brake)):
            d[name+suffix] = frame
    return d


def heron(rig):
    rig.joint("root", None, [0,0,0])
    rig.joint("spine","root",[0,.23,-.033])
    rig.joint("neck","spine",[0,.209,.014])
    rig.joint("nape","neck",[0,.312,.073])
    rig.joint("head","nape",[0,.398,.019])
    rig.joint("tail","spine",[0,.173,-.126])
    plumes = Plumage(rig)
    for side, suffix in SIDES:
        rig.joint("leg"+suffix,"root",[side*.032,.172,-.03])
        rig.joint("ankle"+suffix,"leg"+suffix,[side*.03,.019,-.029])
        rig.joint("spur"+suffix,"leg"+suffix,[side*.03,.019,-.029])
        arm, elbow, wrist = wing_pose(side,0,0,0,0)
        rig.joint("wing"+suffix,"spine",[side*.071,.283,.014],arm)
        rig.joint("elbow"+suffix,"wing"+suffix,[side*.157,.283,.009],elbow)
        rig.joint("wrist"+suffix,"elbow"+suffix,[side*.267,.283,.021],wrist)
        heron_feathers(plumes,side,suffix)
    rig.original(heron_skin)
    plumes.finish()
    for mode, duration, n in [("idle",6.8,100),("sit",4.6,58),("follow",.555,22),("climb",.68,27)]:
        rig.animate(mode,duration,n,lambda t: heron_frame(mode,t))


def small_skin(x, y, z, duck):
    side = "R" if x > 0 else "L"
    w = {"spine": 1.}
    if duck:
        w = mix(w, "wing"+side, smooth((abs(x)-.055)/.033)*smooth((y-.06)/.036)*(1-smooth((y-.146)/.04)))
        w = mix(w, "tail", smooth((-z-.091)/.036))
        w = mix(w, "leg"+side, 1-smooth((y-.036)/.026))
        w = mix(w, "ankle"+side, 1-smooth((y-.022)/.021))
        w = mix(w, "neck", smooth((y-.145)/.048)*smooth((z+.06)/.038))
        return mix(w, "head", smooth((y-.17)/.033)*smooth((z+.069)/.026))
    w = mix(w, "wing"+side, smooth((abs(x)-.039)/.033)*smooth((y-.033)/.055)*(1-smooth((y-.14)/.03)))
    w = mix(w, "tail", smooth((-z-.05)/.039))
    w = mix(w, "leg"+side, (1-smooth((y-.025)/.028))*smooth((z+.053)/.027))
    w = mix(w, "ankle"+side, (1-smooth((y-.014)/.018))*smooth((z+.053)/.027))
    w = mix(w, "neck", smooth((y-.121)/.052)*smooth((z+.04)/.033))
    return mix(w, "head", smooth((y-.156)/.035)*smooth((z+.029)/.042))


def duck_frame(mode, t):
    # The game places the feet at water level. Immerse them to the waterline,
    # opposing the body's yaw as each web closes on its recovery stroke.
    u = TAU*t
    moving = mode == "follow"
    idle = mode == "idle"
    stroke = u if moving else 2*u
    drive = 1 if moving else .20
    dabble = event(t,.095,.193,.273,.378) if idle else 0.
    shakes = event(t,.37,.41,.54,.61) if idle else 0.
    look = (event(t,.64,.71,.8,.86)*44 - event(t,.86,.90,.94,1.)*15 if idle else 0)
    tilt = 3.5*drive*sin(stroke)
    pitch = 1.3*drive*sin(stroke*2-.5) + 50*dabble + 1.25*sin(u)
    d = {
        "root": pose(offset=(0,-.096+.003*sin(stroke*2)-.024*dabble,0)),
        "spine": pose(rot(pitch, tilt, -tilt*.55)),
        "neck": pose(rot(20*dabble-.55*pitch, .36*look, 1.2*sin(u))),
        "head": pose(rot(-.51*pitch+42*dabble+3*dabble*sin(u*12), .64*look-tilt+18*shakes*sin(u*13), tilt*.45-5*shakes)),
        "tail": pose(rot(7*sin(stroke*2-.8)*drive-10*dabble, 9*drive*sin(stroke-.6)+17*shakes*sin(u*10))),
    }
    for side, suffix in SIDES:
        phase = stroke + (.5*TAU if side < 0 else 0)
        recover = (1-cos(phase))*.5
        d["leg"+suffix] = pose(rot(20+drive*48*sin(phase),side*11*recover,side*7),
                              (0, drive*.012*recover, -.009*drive*sin(phase)))
        d["ankle"+suffix] = pose(rot(61+drive*(21*cos(phase)-30*sin(phase))),
                                  size=(1-drive*.46*recover,1,1))
        d["wing"+suffix] = pose(rot(-3*drive*sin(phase)+9*shakes*sin(u*9),0,
                                     side*(3*drive+shakes*16*(1+sin(u*8)))))
    return d


def pigeon_frame(mode, t):
    moving = mode == "follow"
    resting = mode == "sit"
    u = TAU*t
    # Two quick grains, a pause to watch, and a second solitary peck.
    peck = 0.
    glance = 0.
    if mode == "idle":
        peck = (event(t,.025,.085,.097,.15) + event(t,.143,.191,.202,.265)
                + event(t,.54,.60,.621,.71))
        glance = 41*event(t,.30,.34,.444,.497) - 37*event(t,.745,.79,.88,.93)
    # Hold the head still relative to the world during stance, then flick
    # it forwards to the next eye fixation. Two fixations per stride.
    lead = (t*2) % 1
    nod = smooth((lead-.53)/.47) - lead if moving else 0
    swing = sin(u) if moving else 0
    pitch = 2*sin(2*u) if moving else 45*peck+.94*sin(2*u)
    dip = .005*cos(2*u) if moving else -.014*peck-.021*resting
    d = {
        "spine": pose(rot(pitch,3*swing,2.7*swing), (.003*swing,dip,.004*peck)),
        "neck": pose(rot(27*peck+nod*19,glance*.33), (0,-.009*peck,nod*.026)),
        "head": pose(rot(-pitch+62*peck-nod*19,glance*.67-3*swing, .10*glance-2.2*swing),
                     (0,-dip*.55,nod*.016)),
        "tail": pose(rot(-15*peck-pitch*.2, -5*swing+3*sin(u),0)),
    }
    for side, suffix in SIDES:
        phase = (t + .5*(side < 0)) % 1
        # The planted foot travels at -.5m/s in rig space. On the return,
        # keep that tangent through toe-off and touchdown.
        travel = (.045 - .18*phase + .18*smooth((phase-.5)*2)) if moving else 0
        lift = sin(TAU*phase)**2 if moving and phase > .5 else 0
        d["leg"+suffix] = pose(offset=(0,.024*lift,travel))
        d["ankle"+suffix] = pose(rot(13*lift*sin(TAU*phase*2)))
        d["wing"+suffix] = pose(rot(-2*swing,0,side*(2*peck+1.5*swing)))
    return d


def smaller(rig, duck):
    rig.joint("root", None, [0,0,0])
    rig.joint("spine","root",[0,.12,-.018] if duck else [0,.104,.021])
    rig.joint("neck","spine",[0,.152,.032] if duck else [0,.125,.046])
    rig.joint("head","neck",[0,.198,.032] if duck else [0,.18,.055])
    rig.joint("tail","spine",[0,.118,-.095] if duck else [0,.062,-.061])
    plumes = Plumage(rig)
    for side, suffix in SIDES:
        rig.joint("leg"+suffix, "root", [side*.034,.058,-.016] if duck else [side*.022,.041,.016])
        rig.joint("ankle"+suffix, "leg"+suffix, [side*.034,.024,-.016] if duck else [side*.021,.014,.02])
        rig.joint("wing"+suffix,"spine",[side*.082,.143,-.015] if duck else [side*.066,.134,.012])
        # Thin rows of flight feathers tucked along the flank.
        for layer in range(2):
            for i in range(6):
                f = i/5
                if duck:
                    x = .091+.017*sin(f*pi)+.008*layer
                    y = .089+.054*f+.009*layer
                    z = -.110-.018*f+.04*layer
                    tint = [.77,.65,.45] if layer == 0 else [.92,.84,.59]
                else:
                    x = .066+.019*sin(f*pi)+.008*layer
                    y = .09+.056*f+.012*layer
                    z = -.088-.026*f+.039*layer
                    tint = [.037,.067,.138] if layer == 0 else [.314,.397,.533]
                plumes.feather("wing"+suffix,(side*x,y,.025),
                               (side*x*.66,y-(.064 if not duck else .023),z),
                               .013,np.array(tint)*(.90+.09*cos(4*f)),outward=(side,0,0))
    rig.original(lambda x,y,z: small_skin(x,y,z,duck))
    plumes.finish()
    frame = duck_frame if duck else pigeon_frame
    for name, duration, n in [("idle",4.5 if duck else 3.4,84),("follow",.815 if duck else .36,24),
                              ("climb",.65,16),("sit",3.2,36)]:
        rig.animate(name,duration,n,lambda t: frame(name,t))


if __name__ == "__main__":
    for path in SOURCES:
        rig = Rig(path)
        if path == "visitors/heron":
            heron(rig)
        else:
            smaller(rig, path == "fauna/duck")
        rig.save()

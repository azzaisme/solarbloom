"""High-relief study with discrete tile tops. Indices match the Old City snapshot."""
from study import data, np

STEP = 1.2
# Each run starts with a flat landing. Keys are offsets to the first inclined tile.
# The walk bends around the fountain, crosses the saddle and ends on the summit.
runs = [
    ((8,45),(0,-1),34,0,{2:3,10:3,30:3}),
    ((10,11),(0,-1),59,3,{16:3,24:3,32:3,47:3,55:3}),
    ((10,-48),(1,0),46,8,{6:-3,32:3,39:3,43:3}),
    ((56,-48),(0,-1),15,10,{1:2,3:2,5:2,8:2,10:2,12:2}),
]


def terraces():
    land = data['land'] | data['deck']
    wet = data['stream'].copy()
    levels = np.rint(data['h'])
    levels[data['deck']] = np.rint(data['current'][data['deck']]/STEP)
    road = set()
    slopes = {}
    for (x,z),(dx,dz),length,start,changes in runs:
        for k in range(length+1):
            level = start
            tilt = 0
            for offset,n in changes.items():
                if k >= offset + abs(n):
                    level += np.sign(n)
                elif k >= offset:
                    tilt = 1/n
                    level += (k-offset+.5)*tilt
            for width in range(2):
                u,v = x+dx*k-dz*width,z+dz*k+dx*width
                assert land[v+96,u+96]
                levels[v+96,u+96] = level
                road.add((u,v))
                if tilt:
                    slopes[u,v] = dx*tilt,dz*tilt
    for z in [10,11]:
        for x in range(8,12):
            road.add((x,z))
            levels[z+96,x+96] = 3
    # Level the fountain court. Widen the switch from the saddle onto the final stairs.
    levels[96+5:96+11,96+5:96+10] = 3
    levels[96-48:96-46,96+56:96+58] = 10
    for x in (56,57):
        road.add((x,-47))
    # Verify an uninterrupted lane by testing the two heights on each shared edge.
    for (x,z),(dx,dz),length,_,_ in runs:
        for k in range(length):
            for side in (0,1):
                u,v = x+dx*k-dz*side,z+dz*k+dx*side
                a,b = slopes.get((u,v),(0,0))
                c,d = slopes.get((u+dx,v+dz),(0,0))
                assert abs(levels[v+96,u+96]+(a*dx+b*dz)/2 -
                           levels[v+dz+96,u+dx+96]+(c*dx+d*dz)/2)<1e-6, (u,v)
    return levels*STEP,land,wet,road,slopes


def geometry(verts,face):
    H,L,W,road,slopes = terraces()
    # Clockwise in X/Z (counter-clockwise in Blender XY).
    corners = [(-.5,.5),(.5,.5),(.5,-.5),(-.5,-.5)]
    def quad(points,c):
        i = len(verts)
        verts.extend(points)
        face((i,i+1,i+2,i+3),c)

    for j,i in np.argwhere(L).tolist():
        x,z = i-96,j-96
        a,b = slopes.get((x,z),(0,0))
        y = H[j,i]
        path = (x,z) in road
        water = W[j,i] and not path
        deck = data['deck'][j,i] or (path and W[j,i])
        c = 2 if y<1.3 else min(8,3+int(y/3.4))
        if water:
            c = 1
        elif deck:
            c = 10
        elif path:
            c = 18 if a or b else 9
        elif 5<=x<10 and 5<=z<11:
            c = 8
        # Match heights along the whole ramp. Thin bevels make individual tiles legible.
        gap = 0 if water else .016 if path else .009
        def top(u,v):
            return y+STEP*(a*u+b*v)
        rim = [(x+u,-z-v,top(u,v)-gap) for u,v in corners]
        inner = [(x+u,-z-v,top(u,v)) for u,v in
                 [(u*(1-2*gap),v*(1-2*gap)) for u,v in corners]]
        if a or b:
            # ChunkRenderer draws two treads per stair tile and three per ramp
            # tile. Height.ts uses their underlying incline for movement.
            count = round(1/abs(a+b))
            for n in range(count):
                offset = (n+.5)/count-.5
                height = y+STEP*offset*(a+b)
                tread = [(x+(offset+u/count if a else u),
                          -z-(offset+v/count if b else v),height) for u,v in corners]
                quad(tread,9)
                for k in range(4):
                    p,q = tread[k],tread[(k+1)%4]
                    for low,high,shade in [(-.65,-.045,17),(-.045,0,18)]:
                        quad([(p[0],p[1],height+low),(q[0],q[1],height+low),
                              (q[0],q[1],height+high),(p[0],p[1],height+high)],shade)
        else:
            quad(inner,c)
        for k,(dx,dz) in enumerate([(0,1),(1,0),(0,-1),(-1,0)]):
            m = (k+1)%4
            p,q = rim[k],rim[m]
            if gap and not (a or b):
                quad([p,q,inner[m],inner[k]],17 if path else c)
            na,nb = slopes.get((x+dx,z+dz),(0,0))
            base = H[j+dz,i+dx] if 0<=i+dx<208 and 0<=j+dz<208 and L[j+dz,i+dx] else -.04
            bottom = [base+STEP*(na*(u-dx)+nb*(v-dz))-.02 for u,v in (corners[k],corners[m])]
            if (na or nb) and not (a or b):
                # Close the last half-riser where stepped geometry meets a flat landing.
                bottom = [v-.16 for v in bottom]
            if max(p[2]-bottom[0],q[2]-bottom[1])<.025:
                continue
            # Basalt, a narrow weathered band and the grassy lip above it.
            bands = [(1,0,1)] if water else [(1,.19,17),(.19,.085,7),(.085,0,10 if path else 5)]
            for lo,hi,color in bands:
                def edge(t):
                    return [(v[0],v[1],v[2]+t*(f-v[2])) for v,f in zip((p,q),bottom)]
                if a or b:
                    quad([(v[0],v[1],v[2]-.2) for v in edge(lo)+edge(hi)[::-1]],17)
                else:
                    quad(edge(lo)+edge(hi)[::-1],color)
    return H,L,W,road


def verify():
    from collections import deque
    h,land,wet,road,slopes = terraces()
    # Follow only the demonstration lane, respecting ramp sides and equal edge heights.
    start = (8,45)
    steps = {start:0}
    queue = deque([start])
    while queue:
        x,z = queue.popleft()
        for dx,dz in ((1,0),(-1,0),(0,1),(0,-1)):
            u,v = x+dx,z+dz
            if (u,v) not in road or (u,v) in steps:
                continue
            a,b = slopes.get((x,z),(0,0))
            c,d = slopes.get((u,v),(0,0))
            if (a*dz or b*dx or c*dz or d*dx) and (a,b)!=(c,d):
                continue
            delta = h[v+96,u+96]-h[z+96,x+96]
            if abs(delta-STEP*((a+c)*dx+(b+d)*dz)/2) < 1e-6:
                steps[u,v] = steps[x,z]+1
                queue.append((u,v))
    assert steps.keys()==road
    assert h[-63+96,56+96]==16*STEP
    print('Landing to summit',steps[56,-63],'moves across',len(road),'connected road cells')
    print('Ramp and stair cells',len(slopes),'bridge cells',sum(bool(wet[z+96,x+96]) for x,z in road))
    from numpy.lib.stride_tricks import sliding_window_view
    dry = land & ~wet & ~data['deck']
    for x,z in road:
        dry[z+96,x+96] = False
    flat = np.ptp(sliding_window_view(h,(4,4)),axis=(-2,-1))==0
    print('Flat dry 4x4 windows outside the route', (flat & sliding_window_view(dry,(4,4)).all(axis=(-2,-1))).sum())


if __name__ == '__main__':
    verify()

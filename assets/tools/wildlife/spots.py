"""Run after finish.py to paint soft ivory dapples into the fawn's coat."""
import numpy as np
from mammals import MODELS, array, read, write


def spots(path):
    g, data = read(path)
    assert g['asset']['extras']['softShell']
    if g['asset']['extras'].get('dappled'):
        return
    pos, norm, color, joints, weights, indices = [array(g, data, i) for i in range(6)]
    faces = indices.reshape(-1, 3)
    # Stagger the rows from the rump toward the shoulders, leaving a
    # cinnamon stripe down the spine. Anchor each spot to the nearest surface.
    anchors = []
    radii = []
    for sign in [-1, 1]:
        for x,y,z,r in [(24,196,-95,7), (21,207,-66,9), (25,201,-36,7),
                        (48,173,-104,6), (53,182,-81,10), (50,181,-50,8),
                        (46,175,-24,7), (58,157,-70,6), (52,154,-38,5)]:
            target = [sign*x, y, z+sign*2]
            anchors.append(pos[np.argmin(np.linalg.norm(pos*1000-target, axis=1))]*1000)
            radii.append(r)

    def distance(points):
        delta = (points[:,None,:]*1000 - anchors)*[1,1,.89]
        return (np.linalg.norm(delta,axis=2)-radii).min(axis=1)

    # Bisect long edges near the paint with both faces sharing the same
    # midpoint. This keeps the markings flush even through a running stride.
    skin = np.zeros((len(pos), int(joints.max())+1))
    np.add.at(skin, (np.arange(len(pos))[:,None], joints), weights)
    for _ in range(7):
        edges = np.sort(faces[:,[[0,1],[1,2],[2,0]]],axis=2).reshape(-1,2)
        unique, ids = np.unique(edges, axis=0, return_inverse=True)
        a,b = unique.T
        length = np.linalg.norm(pos[a]-pos[b],axis=1)*1000
        near = np.abs(distance((pos[a]+pos[b])*.5)) < 2+length*.5
        split = near & (length > 4.8)
        if not split.any():
            break
        mids = np.full(len(unique), -1)
        mids[split] = len(pos)+np.arange(split.sum())
        a,b = unique[split].T
        pos,norm,color,skin = [np.vstack((v,(v[a]+v[b])*.5)) for v in (pos,norm,color,skin)]
        revised = []
        for face, mid in zip(faces,mids[ids].reshape(-1,3)):
            ring = [v for pair in zip(face,mid) for v in pair if v>=0]
            # With two split edges, fan from a midpoint opposite the intact edge.
            if len(ring)==6:
                a,d,b,e,c,f = ring
                revised.extend([(a,d,f),(d,b,e),(f,e,c),(d,e,f)])
            else:
                if len(ring)>3:
                    k = ring.index(mid[mid>=0][0])
                    ring = ring[k:]+ring[:k]
                    if len(ring)==5 and ring[3] in mid:
                        ring = ring[3:]+ring[:3]
                revised.extend((ring[0],ring[j],ring[j+1]) for j in range(1,len(ring)-1))
        faces = np.array(revised)
    alpha = np.clip(.5-distance(pos)[:,None]/4,0,1)
    color = color*(1-alpha)+alpha*[1,.905,.714]
    norm /= np.linalg.norm(norm,axis=1,keepdims=True)
    joints = np.argsort(-skin, axis=1)[:,:4]
    weights = np.take_along_axis(skin,joints,axis=1)
    weights /= weights.sum(axis=1,keepdims=True)
    joints[weights == 0] = 0
    assert len(pos)<65535
    buf = bytearray()
    values = [pos,norm,color,joints,weights,faces.reshape(-1,1)]
    for i,v in enumerate(g['bufferViews']):
        offset = v.get('byteOffset',0)
        chunk = data[offset:offset+v['byteLength']]
        if i<len(values):
            assert g['accessors'][i]['bufferView']==i
            chunk = values[i].astype(array(g,data,i).dtype).tobytes()
            g['accessors'][i]['count'] = len(values[i])
        v.update(byteOffset=len(buf),byteLength=len(chunk))
        buf.extend(chunk)
        buf.extend(bytes(-len(buf)%4))
    g['asset']['extras']['dappled'] = True
    write(path,g,buf)


if __name__ == '__main__':
    spots(MODELS/'fawn.glb')

"""Repeatable geometric checks. No navigation or physics simulation."""
import json
import sys
from study import scales, views, surfaces, boom, lift, data
from scipy.ndimage import map_coordinates
from numpy.lib.stride_tricks import sliding_window_view
import numpy as np

# Design transects for comparative grade tests, including a steep cross-valley climb.
routes = {
    'Landing to fountain': [(8,45),(8,11)],
    'Fountain to summit': [(8,11),(8,-1),(8,-33),(33,-48),(56,-63)],
    'West river bank to Observatory': [(43,21),(49,8),(60,-15),(60,-40),(56,-63)],
}
with open(sys.argv[1]) as source:
    regions = json.load(source)["regions"]

for name, scale in scales.items():
    h,land,water = surfaces(scale)
    valid = land & ~water & ~data['deck']
    dry = sliding_window_view(valid,(4,4)).all(axis=(-2,-1))
    spread = np.ptp(sliding_window_view(h,(4,4)),axis=(-2,-1))
    print(name, '4x4 spots within .20 / exact / dry', (dry & (spread <= .2)).sum(),
          (dry & (spread == 0)).sum(),dry.sum())

    def sample(x,z):
        return map_coordinates(h,[z+96,x+96],order=1)

    for route, nodes in routes.items():
        path = np.array(nodes)
        d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
        s = np.linspace(0,d[-1],int(np.ceil(d[-1]*4))+1)
        heights = sample(*(np.interp(s,d,col) for col in path.T))
        dy = np.diff(heights)
        up = dy.clip(min=0).sum()
        print(route,'run, ascent, 3D length, uphill ramp cells, run over 40% grade',
              *(round(v,2) for v in (d[-1],up,np.hypot(dy,np.diff(s)).sum(),
                  np.ceil(up/.4-1e-9),np.diff(s)[abs(dy)>.400001*np.diff(s)].sum())))
    for label,(x,z,yaw,_) in views.items():
        # Sweep 72 boom directions, plus the exact render heading.
        angle = np.radians(np.r_[np.arange(0,360,5),yaw])[:,None]
        t = np.linspace(0,1,85)
        foot = h[z+96,x+96]+.016
        ground = sample(x-np.sin(angle)*boom*t,z+np.cos(angle)*boom*t)
        clearance = (foot+.45+(lift-.45)*t-ground).min(axis=1)
        print(label, 'terrain strikes / 72, rendered clearance', (clearance[:-1]<=0).sum(),
              round(clearance[-1],3))
    # Largest cut/fill range across each authored patch.
    ranges = []
    for region in regions:
        p = region['patch']
        x,z = p['x']+96,p['z']+96
        heights = h[z:z+p['d'],x:x+p['w']]
        ranges.append(np.ptp(heights))
    print('Patch ranges', np.round(ranges,2), 'within tolerance',sum(v<=.2 for v in ranges))

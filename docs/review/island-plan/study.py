"""Common inputs for Blender and the clearance/grade checks. Coordinates are cell indices."""
from pathlib import Path
import numpy as np

root = Path(__file__).parent
data = dict(np.load(root/'study.npz'))
scales = {'existing': None, 'low': .30, 'middle': .60, 'high': 1.20}
# Player cell, heading clockwise from north, downward pitch
views = {'landing': (8,45,0,12), 'fountain': (8,11,3,12),
         'valley': (43,21,16,12), 'summit': (56,-63,213,18)}
boom = 4.2
lift = 1.93


def surfaces(scale):
    if scale is None:
        land, wet, h = ~data['sea'], data['wet'], data['current']
    else:
        land, wet, h = data['land'], data['stream'], data['h']*scale
    # Small clearance for surfaces at sea level. Retain the jetty and causeway.
    return np.where(data['deck'], np.maximum(.14, data['current']),
                    np.where(land, np.maximum(.07,h),0)), land | data['deck'], wet

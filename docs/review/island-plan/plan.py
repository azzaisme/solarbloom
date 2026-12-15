"""Render the design plates and audit tile centres. See README for inputs."""
import csv
import json
import sys
from pathlib import Path
import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patheffects as fx
from matplotlib.path import Path as Polygon
from matplotlib.patches import Rectangle
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import distance_transform_edt as distance, gaussian_filter
from scipy.spatial import cKDTree

out = Path(__file__).parent
data = json.load(open(sys.argv[1]))
sea, wet, levels, special, *extra = np.array(data['rows'], dtype=object).transpose(2, 0, 1)
sea, wet, levels = sea.astype(bool), wet.astype(bool), levels.astype(int)
regions = data['regions']
Z, X = np.mgrid[-95.5:112, -95.5:112]
points = np.c_[X.ravel(), Z.ravel()]


def curve(nodes, loop=False):
    p = np.array(nodes + nodes[:1] if loop else nodes)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return CubicSpline(t, p, bc_type='periodic' if loop else 'natural')(np.linspace(0, t[-1], int(t[-1]*6)))


coast = curve([(-89,-47),(-78,-68),(-72,-85),(-53,-92),(-35,-84),(-21,-88),(-4,-75),
               (14,-71),(30,-80),(41,-78),(55,-90),(74,-85),(78,-70),(95,-55),
               (88,-36),(101,-24),(98,-8),(107,6),(103,17),(92,21),(84,36),
               (94,51),(88,65),(79,70),(74,92),(53,105),(36,98),(31,79),
               (40,66),(32,51),(19,44),(9,46),(3,46),(-13,45),(-28,51),(-46,39),
               (-64,45),(-82,35),(-76,19),(-88,6),(-82,-13),(-71,-21),(-85,-32)], True)
land = Polygon(coast).contains_points(points).reshape(X.shape)
for x,z,w,d in [(-85,48,5,3),(-74,53,2,2),(-90,-76,3,6),(95,73,3,5),
                (98,66,2,2),(8.5,55.5,4,2.5),(22.5,54.5,2.5,2.5)]:
    land |= ((X-x)/w)**2 + ((Z-z)/d)**2 < 1
c = data['causeway']
deck = (X >= c['x0']) & (Z >= c['z0']) & (Z < c['z1']+1)
j = data['jetty']
deck |= (X>=j['x']) & (X<j['x']+j['w']) & (Z>=j['z']) & (Z<j['z']+j['d'])
west = curve([(-31,-59),(-29,-42),(-39,-24),(-34,1),(-28,12),(-32,28),(-26,51)])
east = curve([(44,-60),(39,-47.5),(40,-31),(36,-15),(49,8),(45,22),
              (41,33.5),(50,41),(68,46),(62,59),(68,73),(58,89),(59,105)])
divides = [curve(nodes) for nodes in [
    [(-54,-92),(-52,-67),(-61,-39),(-53,-16),(-55,12),(-46,39)],
    [(-6,-76),(4,-59),(-7,-31),(-12,-11),(-9,14),(-14,31),(-12,45)],
    [(55,-90),(62,-65),(57,-36),(68,-12),(78,13),(76,38),(79,57),(73,78),(74,92)]]]


def proximity(line):
    return cKDTree(line).query(points)[0].reshape(X.shape)


# Relative relief only. Carve gently descending beds along the two streams.
shore = distance(land)
h = 1.8 + np.clip((23-Z)/19,0,5)
for x,z,w,d,a in [(-53,-67,21,19,7),(62,-66,21,21,10),(5,-55,19,14,4),
                  (-58,-8,17,25,5),(17,-24,11,12,3),(67,3,20,24,5),
                  (-18,1,14,15,2),(78,69,11,24,4),(44,83,10,12,2)]:
    h += a*np.exp(-((X-x)/w)**2-((Z-z)/d)**2)
h += .33*np.sin(X/5+np.cos(Z/4))*np.cos(Z/7)
h *= np.minimum(1, shore/(6+np.clip(Z/6,0,10)))**.65
stream = np.zeros_like(land)
for line,source in [(west,8),(east,11)]:
    dist, index = cKDTree(line).query(points)
    dist = dist.reshape(X.shape)
    bed = np.interp(index/(len(line)-1), [0,.35,.65,1], [source,4,1.6,0]).reshape(X.shape)
    h = np.minimum(h, bed + .43*dist)
    stream |= dist < 1.25
h = np.clip(gaussian_filter(h,.85),0,16)*land
stream &= land
if len(sys.argv) == 3 and sys.argv[2] == '--blockout':
    np.savez(out/'study.npz', current=extra[0].astype(float)*1.2, sea=sea,
             wet=wet, h=h, land=land, stream=stream, deck=deck)
    sys.exit()
# One row per potentially displaced surface, including the complete gate footprints.
anchors = {}
def pin(x,z,name):
    anchors.setdefault((x,z), []).append(name)
def rect(r,name):
    for x in range(r['x'],r['x']+r['w']):
        for z in range(r['z'],r['z']+r['d']):
            pin(x,z,name)
for r in regions:
    l = r['landmark']
    rect(dict(l,w=2,d=2),l['name'])
    rect(r['patch'],r['patch']['name'])
    for x,z in r['gate']:
        pin(x,z,r['name']+' gate')
rect(dict(x=7,z=7,w=2,d=2),'Fountain')
rect(j,'Jetty')
for i,k in np.argwhere(deck | (special!='')):
    pin(k-96,i-96,special[i,k] or 'Deck')
lost = ~sea & ~land & ~deck
assert not any(lost[z+96,x+96] for x,z in anchors)
with (out/'review.csv').open('w',newline='') as f:
    writer = csv.writer(f,lineterminator='\n')
    writer.writerow(['x','z','current_level','existing_region_water','review','anchor'])
    for i,k in np.argwhere(lost | (stream & ~sea)):
        x,z = k-96,i-96
        writer.writerow([x,z,levels[i,k],int(wet[i,k]),'sea' if lost[i,k] else 'channel',
                         ' / '.join(anchors.get((x,z),[]))])
assert {a for (x,z),v in anchors.items() if stream[z+96,x+96] for a in v} == {
    'Cistern Basin gate', 'Clock Plaza gate', 'Glasshouse Gardens gate'}
assert not (lost | stream)[96:112,96:112].any()
assert not (lost | stream)[96+int(data['spawn'][1]),96+int(data['spawn'][0])]
print('Coast / channel / new land',lost.sum(),(stream & ~sea).sum(),(land & sea).sum())
print('Channel overlaps',sorted({a for (x,z),v in anchors.items() if stream[z+96,x+96] for a in v}))

# Proposed district seams, keyed to gate centres. Unmarked outer land stays hinterland.
edges = {
    'Ridge': ('#9e442c', [
        [(-71,-21),(-54,-29),(-39,-24),(-23,-32),(-16,-49),(-21,-88)],
        [(-23,-32),(-8,-36),(8.5,-32.5),(21,-37),(38,-33)],
        [(33.5,-47.5),(38,-33),(55,-24),(69,-29),(88,-36)],
        [(33.5,-47.5),(28,-63),(30,-80)]]),
    'Ravine': ('#693f86', [
        [(-39,-24),(-34,1),(-28,12),(-32,28),(-26,51)],
        [(-23,-32),(-19,-21),(-9,-16),(-6,-6)],
        [(-6,-6),(-3,0),(-.5,8),(-6,15),(-14,20),(-32,28)],
        [(41,33.5),(59,29),(72,33),(84,36)]]),
    'Street': ('#745116', [
        [(-6,-6),(2,-3),(8,-.5),(17,-2),(28,-10),(36,-15)],
        [(17,-2),(16.5,8),(19,16),(17,26),(23,45)],
        [(-6,15),(6,18),(19,16)],
        [(-14,20),(-9,29),(-2,37),(0,46)],
        [(17,26),(28,27),(41,33.5)]]),
    'River': ('#007bb1', [])
}
ink, paper = '#173945','#fcf8eb'
relief = mpl.colors.LinearSegmentedColormap.from_list('terrain',
    ['#ffe3a0','#bfd981','#77b67b','#489678','#44867e','#ac9b6c','#d3af7e','#eacda3','#fff9ea'])
depth = mpl.colors.LinearSegmentedColormap.from_list('sea',['#a8edce','#45c7bf','#198da6','#166685','#164767'])
rgb = relief(h/16)[...,:3]
dz,dx = np.gradient(h)
rgb *= np.clip(1+.35*(dx+dz),.62,1.23)[...,None]
rgb = np.where(land[...,None],rgb,depth(np.minimum(1,distance(~land)/32)**.64)[...,:3])
rgb = rgb.clip(0,1)


def label(x,z,s,size=10,color=ink,halo=paper,**kw):
    a.text(x,z,s,ha='center',va='center',color=color,fontsize=size,zorder=12,
           path_effects=[fx.withStroke(linewidth=2.7,foreground=halo)],**kw)


def trace(line,color,width=2,under=None,style='-',zorder=5):
    if under:
        a.plot(*line.T,color=under,lw=width+1.8,zorder=zorder-.1)
    a.plot(*line.T,color=color,lw=width,ls=style,zorder=zorder)


def note(y,s,size=11,color=ink,**kw):
    key.text(.035,y,s,fontsize=size,color=color,va='center',**kw)


def swatch(y,col,text,style='-'):
    if col == 'white':
        key.add_patch(Rectangle((.035,y-.012),.13,.024,fc='#427877'))
    key.plot([.04,.16],[y,y],lw=2.8,ls=style,color=col)
    key.text(.2,y,text,fontsize=11,va='center',color=ink)


for overlay in [False,True]:
    fig = plt.figure(figsize=(16,12),facecolor=paper)
    a = fig.add_axes([.045,.055,.657,.876])
    key = fig.add_axes([.723,.055,.263,.876],xlim=(0,1),ylim=(0,1))
    key.axis('off')
    fig.text(.045,.956,'SOLARBLOOM    /    OLD CITY ISLAND                                     TERRAIN STUDY     •     01.1',color=ink,fontsize=13,weight='bold')
    a.imshow(rgb*(.55 if overlay else 1)+(.45 if overlay else 0),extent=(-96,112,112,-96),interpolation='bilinear')
    a.contour(X,Z,h,np.arange(2,16,2),colors=ink,linewidths=.65,alpha=.14 if overlay else .4)
    a.contour(X,Z,land.astype(int),[.5],colors=paper,linewidths=2)
    if overlay:
        a.contour(X,Z,sea.astype(int),[.5],colors='#bc2553',linewidths=1.8,linestyles='dashed')
        for r in regions:
            b = r['chunks']
            a.add_patch(Rectangle((16*b['x0'],16*b['z0']),16*(1+b['x1']-b['x0']),16*(1+b['z1']-b['z0']),
                                  fill=False,ec=ink,lw=1,alpha=.52,ls=':'))
        for name,(col,paths) in edges.items():
            for nodes in paths:
                if nodes[0] == (-39,-24):
                    trace(west[west[:,1] >= -24],col,4.5,paper,zorder=3)
                else:
                    trace(curve(nodes),col,2.5,paper)
    else:
        for line in divides:
            trace(line,'#fff7dc',1.75,None,'--')
        for x,z,t in [(-68,-43,'WEST\nSCARP'),(-26,-8,'ELDER\nVALLEY'),(14,12,'FOUNTAIN\nVALE'),(78,-16,'EAST\nBLUFFS')]:
            label(x,z,t,10,weight='bold')
        for x,z,t in [(-52,-67,'Solar Spire'),(60,-66,'Observatory'),(7,-52,'The Terraces'),(56,50,'Cistern')]:
            label(x,z-5,t,11,weight='bold')
            a.scatter(x,z,c=ink,s=92,marker='^',edgecolor=paper,zorder=8)
        for x,z,t in [(-69,39,'Sea arch'),(-2,40,'Saltwind'),(53,94,'South cape')]:
            label(x,z,t,10,style='italic')
    for line in [east,west]:
        trace(line,'#007bb1',2.5,paper,zorder=4)
        if not overlay:
            for p in [.25,.6,.9]:
                m = int(p*len(line))
                a.annotate('',line[m+16],line[m-16],arrowprops=dict(arrowstyle='-|>',lw=1.8,color=paper),zorder=7)
    for x,z,w,d in [(104,7,43,2),(7,45,3,4)]:
        a.add_patch(Rectangle((x,z),w,d,fc='#ffc358',ec=ink,lw=1.1,zorder=7))
    label(92,2,'Long Causeway →',10,weight='bold')
    label(7,51,'Landing',9)
    label(-36,75,'S O U T H W E S T   B A Y',14,paper,'#196383',style='italic')
    if overlay:
        for i,r in enumerate(regions,1):
            p,l = r['patch'],r['landmark']
            a.add_patch(Rectangle((p['x'],p['z']),p['w'],p['d'],fc='#ffda60',ec=ink,zorder=7))
            x,z = np.mean(r['gate'],axis=0)+.5
            a.scatter(x,z,c='#192e43',s=230,edgecolor=paper,zorder=9)
            a.text(x,z,str(i),ha='center',va='center',color='white',weight='bold',zorder=10)
            a.scatter(l['x']+1,l['z']+1,s=110,marker='D',color='#fffef1',edgecolor=ink,lw=1.6,zorder=9)
        a.add_patch(Rectangle((0,0),16,16,fill=False,ec='#ffcc31',lw=2.6,zorder=6))
        a.scatter(8,8,marker='D',s=110,color=paper,edgecolor=ink,zorder=9)
        places = [(13,-13),(30,6),(-3,26),(-18,9),(58,38),(68,-5),(5,-62),(-53,-17),(59,-59),(-51,-74)]
        for r,(x,z) in zip(regions,places):
            label(x,z,r['name'],10,weight='bold')
        label(8,13,'Park',9,weight='bold')
    a.set(xticks=range(-96,113,16),yticks=range(-96,113,16),xlim=(-96,112),ylim=(112,-96))
    a.grid(color=ink,alpha=.12,lw=.65)
    a.tick_params(colors=ink,labelsize=9,length=0,pad=6)
    for sp in a.spines.values():
        sp.set_color(ink)
    label(-86,84,'N',13,weight='bold')
    a.fill([-86,-89,-86,-83],[87,96,94,96],color=paper,ec=ink)
    a.plot([-86,-70],[102,102],lw=4,color=ink)
    a.plot([-86,-78],[102,102],lw=4,color=paper)
    label(-78,107,'16 cells',9)
    note(.975,'02    /    FOOTPRINTS' if overlay else '01    /    LANDFORMS',12,'#ae5834',weight='bold')
    note(.922,'Keeping our places' if overlay else 'From peaks to sea',21,weight='bold')
    note(.875,'208 × 208 cells    /    +X east    /    +Z south')
    if overlay:
        swatch(.817,'#bc2553','Current shore incl. decks','--')
        swatch(.78,'white','Proposed shore')
        swatch(.743,ink,'Current district bounds',':')
        for n,(name,(col,_)) in enumerate(edges.items()):
            swatch(.69-.034*n,col,name+' edge' if name!='River' else 'River and river edge')
        note(.52,'◆   Landmark     /     numbered gates',11,weight='bold')
        note(.485,'Gold plots mark build patches. The outline\nmarks Fountain Park. Centre diamond = fountain.',10)
        for i,r in enumerate(regions,1):
            note(.448-i*.036,f"{i:02}    {r['landmark']['name']}",11,weight='bold')
        note(.025,'Gate numbers identify destinations, not unlock order.',9)
    else:
        note(.808,'RELATIVE ELEVATION',11,weight='bold')
        for n in range(9):
            y=.763-.035*n
            key.add_patch(Rectangle((.04,y-.016),.105,.032,fc=relief(1-n/8)))
            key.text(.19,y,str(16-2*n)+{0:'    Observatory crown',2:'    High shelves',5:'    Uplands',7:'    Coastal flats',8:'    Sea level'}.get(n,''),va='center',color=ink,fontsize=11)
        swatch(.393,'#007bb1','Watercourse to sea')
        swatch(.35,'white','Catchment divide','--')
        note(.28,'DRAINAGE',11,weight='bold')
        note(.205,'West scarp  →  open coast\nElder Valley  →  southwest bay\nFountain Vale  →  Cistern and south cape\nEast bluffs  →  eastern coves',11,linespacing=1.75)
        note(.065,'Contours every two bands. Heights are\nconceptual. Decks continue at existing cells.',10,linespacing=1.5)
    fig.savefig(out/('anchors.png' if overlay else 'terrain.png'),dpi=150)
    plt.close(fig)

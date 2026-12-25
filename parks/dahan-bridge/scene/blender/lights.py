import bpy, math, json, os
from layout import *
import around
from mathutils import Vector
# (light group, watts, colour); data/light_fit.json holds the powers fitted against the footage (tools/fit_light.py)
POWER = dict(flood0=(150, (1, .90, .78)), flood1=(150, (1, .90, .78)), flood2=(150, (1, .90, .78)), blue=(60, (.25, .45, 1.0)), blueW=(160, (.04, .22, 1.0)), east=(60, (.9, .95, 1.0)), warm=(50, (1, .78, .5)), cold=(150, (.7, .85, 1.0)), omni=(60, (1, .87, .74)), sideS=(300, (1, .85, .7)), sideN=(300, (.8, .85, 1)), sky=(.012, (.55, .6, .85)))
_f = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'light_fit.json')
if os.path.exists(_f): POWER.update({k: (v[0], tuple(v[1])) for k, v in json.load(open(_f))['power'].items()})
def make():
    sc = bpy.context.scene; vl = bpy.context.view_layer
    for g in POWER: vl.lightgroups.add(name=g) if hasattr(vl.lightgroups, 'add') else None
    def add(kind, p, g, size, rot=None):
        w, c = POWER[g]; l = bpy.data.lights.new(g, kind); l.energy = w; l.color = c
        if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
        else: l.shadow_soft_size = size
        o = bpy.data.objects.new(g, l); o.location = p; sc.collection.objects.link(o); o.lightgroup = g
        if rot: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot
        return o
    for i, (x, y, z) in enumerate(LAMPS): add('AREA', (x, y, z - .02), 'flood%d' % i, (.30, .17)).visible_camera = False
    for x, y, z in LAMPS: add('POINT', (x, y, z - .08), 'omni', .07).visible_camera = False       # the fixtures also throw light sideways, onto the piers and the ceiling
    for x, y, m in around.STREET:
        if 'east' in m: o = add('AREA', (x, y, 3.04), 'east', (.26, .26)); o.data.shape = 'DISK'; o.visible_camera = False; continue        # a covered lamp: the light goes down and outwards, the cap beam above stays dark
        add('POINT', (x, y, 3.02), 'east' if 'east' in m else ('blue' if x > -5 else 'blueW') if 'blue' in m else 'warm', .16)
    add('POINT', (-6.6, -15.7, 3.7), 'cold', .15)
    # everything else out there (street lamps, windows, traffic) as one long soft source on each side
    for g, b in (('sideS', -21.0), ('sideN', 19.0)):
        p = around.Q(-1, b, 3.2); d = around.Q(-1, 0, 4.2) - p; o = add('AREA', p, g, (66, 5), d.to_track_quat('-Z', 'Y')); o.visible_camera = False; o.visible_glossy = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*POWER['sky'][1], 1); b.inputs[1].default_value = POWER['sky'][0]; w.lightgroup = 'sky'

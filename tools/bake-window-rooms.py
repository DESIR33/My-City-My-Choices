"""Models and lights the rooms seen through New look windows, then saves them as pictures.

    pip install bpy                                   (Blender as a Python module)
    python3 tools/bake-window-rooms.py OUT [names] [--quick]
    node tools/pack-window-rooms.mjs OUT              (packs them for the game)

Every room is a box: x runs left to right seen from the street, y runs in from the glass, z is up.
One camera stands EYE metres in front of the glass, halfway up, framed exactly on the opening, so
the game can turn any point in the room into a pixel (see BAKED in assets/room-windows.js). Each room
is saved in layers that all share that camera and one set of lights: the room itself, then furniture
cards with see-through backgrounds. All models are original and made here.
"""
import sys, math, random, os
import bpy
from mathutils import Vector

EYE = 10.0
SHOP = dict(w=12.8, h=3.1, d=5.0, px=(2048, 512))
HOME = dict(w=4.6, h=2.7, d=4.0, px=(1024, 512))
R = random.Random(1)
# Pale rooms need less, or their walls burn out and the game mistakes them for lamps.
EXPOSE = dict(fashion=-.25, lounge=-.1, living=.05, office=.25, flowers=.4)
cache = {}
layer = 'back'


def rgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c) + (1,)


def mat(colour, rough=.6, metal=0, emit=0, kind=None, colour2=None, scale=1.0):
    key = (colour, rough, metal, emit, kind, colour2, scale)
    if key in cache:
        return cache[key]
    m = bpy.data.materials.new('m%d' % len(cache))
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(colour)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = rgb(colour)
        b.inputs['Emission Strength'].default_value = emit
    if kind:
        mp = n.new('ShaderNodeMapping')
        geo = n.new('ShaderNodeNewGeometry')
        l.new(geo.outputs['Position'], mp.inputs['Vector'])
        mix = n.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs[6].default_value = rgb(colour)
        mix.inputs[7].default_value = rgb(colour2)
        if kind == 'wood':
            mp.inputs['Scale'].default_value = (1.2 * scale, 9 * scale, 9 * scale)
            t = n.new('ShaderNodeTexNoise')
            t.inputs['Scale'].default_value = 2.2
            t.inputs['Detail'].default_value = 6
            l.new(mp.outputs[0], t.inputs['Vector'])
            l.new(t.outputs[0], mix.inputs[0])
        elif kind == 'check':
            t = n.new('ShaderNodeTexChecker')
            t.inputs['Scale'].default_value = 1 / scale
            mp.inputs['Location'].default_value = (.01, .01, .13)
            l.new(mp.outputs[0], t.inputs['Vector'])
            l.new(t.outputs[1], mix.inputs[0])
        elif kind in ('planks', 'brick', 'tiles'):
            t = n.new('ShaderNodeTexBrick')
            t.inputs['Color1'].default_value = rgb(colour)
            t.inputs['Color2'].default_value = rgb(colour2)
            t.inputs['Mortar'].default_value = tuple(v * .35 for v in rgb(colour)[:3]) + (1,)
            t.inputs['Scale'].default_value = 1
            w, h, g = dict(planks=(1.6, .16, .004), brick=(.24, .08, .008), tiles=(.16, .16, .006))[kind]
            t.inputs['Brick Width'].default_value = w * scale
            t.inputs['Row Height'].default_value = h * scale
            t.inputs['Mortar Size'].default_value = g * scale
            if kind == 'planks':
                mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
            else:
                mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0)
            if kind == 'tiles':
                t.offset = 0
            l.new(mp.outputs[0], t.inputs['Vector'])
            l.new(t.outputs[0], b.inputs['Base Color'])
        if kind in ('wood', 'check'):
            l.new(mix.outputs[2], b.inputs['Base Color'])
    cache[key] = m
    return m


WOOD = lambda c=0x8a5f3c, d=0x5d3c24: mat(c, .5, kind='wood', colour2=d)
IRON = lambda: mat(0x1d2022, .4, .6)
STEEL = lambda: mat(0xb9bdbe, .3, .9)


def add(ob, material, smooth=False):
    ob.data.materials.clear()
    ob.data.materials.append(material)
    ob['layer'] = layer
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


meshes = {}


def linked(key, make, loc, scale=(1, 1, 1), rot=(0, 0, 0)):
    if key not in meshes:
        make()
        o = bpy.context.object
        meshes[key] = o.data
        bpy.data.objects.remove(o)
    o = bpy.data.objects.new('o', meshes[key].copy() if key[0] != 'raw' else meshes[key])
    bpy.context.collection.objects.link(o)
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    return o


def box(x, y, z, w, d, h, m, r=0, bevel=.012, tilt=0):
    """Centre x and y, foot z; width, depth, height."""
    me = bpy.data.meshes.new('b')
    a, b, c = w / 2, d / 2, h / 2
    v = [(i * a, j * b, k * c) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    o = bpy.data.objects.new('b', me)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = (x, y, z + c), (tilt, 0, r)
    if bevel and min(w, d, h) > bevel * 3:
        q = o.modifiers.new('b', 'BEVEL')
        q.width, q.segments = bevel, 2
    return add(o, m)


def cyl(x, y, z, r, h, m, r2=None, rot=(0, 0, 0), n=20):
    r2 = r if r2 is None else r2
    key = ('cyl', round(r2 / max(r, 1e-4), 2), n)
    o = linked(key, lambda: bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=1, radius2=max(1e-4, r2 / r), depth=1), (x, y, z + h / 2), (r, r, h), rot)
    return add(o, m, True)


def ball(x, y, z, r, m, squash=1, n=2):
    o = linked(('ball', n), lambda: bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n, radius=1), (x, y, z), (r, r, r * squash), (R.random() * 6, 0, R.random() * 6) if squash == 1 else (0, 0, 0))
    return add(o, m, True)


def ring(x, y, z, r, t, m, rot=(math.pi / 2, 0, 0)):
    o = linked(('ring', round(t / r, 2)), lambda: bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=t / r, major_segments=36, minor_segments=8), (x, y, z), (r, r, r), rot)
    return add(o, m, True)


def rod(a, b, r, m):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = cyl(0, 0, 0, r, 1, m, n=8)
    o.scale = (r, r, d.length)
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return o


def light(x, y, z, watts, size=.3, colour=(1, .78, .52), aim=None):
    L = bpy.data.lights.new('L', 'AREA' if aim is not None else 'POINT')
    L.energy, L.color = watts, colour
    if aim is not None:
        L.shape, L.size = 'DISK', size
        if hasattr(L, 'spread'):
            L.spread = math.radians(150)
    else:
        L.shadow_soft_size = size
    o = bpy.data.objects.new('L', L)
    o.location = (x, y, z)
    if aim is not None:
        o.rotation_euler = aim
    o.visible_camera = False
    bpy.context.collection.objects.link(o)


def pendant(x, y, drop, colour=0x23423a, watts=38, r=.2, top=3.1):
    z = top - drop
    rod((x, y, z + .2), (x, y, top), .008, IRON())
    cyl(x, y, z, r, .2, mat(colour, .35), r2=r * .3)
    ball(x, y, z + .015, r * .42, mat(0xffe2b0, emit=9))
    light(x, y, z - .06, watts, .08)


def downlights(xs, ys, h, watts=26, colour=(1, .86, .68)):
    for x in xs:
        for y in ys:
            cyl(x, y, h - .02, .075, .03, mat(0xfff0d8, emit=7))
            light(x, y, h - .04, watts, .12, colour, (0, 0, 0))


def shell(room, wall, floor, ceiling=0xe4ddd0, dado=None, skirting=0x3a2a20):
    w, h, d = room['w'], room['h'], room['d']
    box(0, d / 2, -.1, w + .4, d + .2, .1, floor, bevel=0)
    box(0, d / 2, h, w + .4, d + .2, .1, mat(ceiling, .9), bevel=0)
    box(0, d + .05, 0, w + .4, .1, h, wall, bevel=0)
    for e in (-1, 1):
        box(e * (w / 2 + .05), d / 2, 0, .1, d, h, wall, bevel=0)
    if dado:
        box(0, d - .02, 0, w, .05, 1.05, dado)
        box(0, d - .04, 1.03, w, .09, .05, dado)
        for e in (-1, 1):
            box(e * (w / 2 - .02), d / 2, 0, .05, d, 1.05, dado)
            box(e * (w / 2 - .04), d / 2, 1.03, .09, d, .05, dado)
    else:
        box(0, d - .02, 0, w, .04, .12, mat(skirting, .5))
        for e in (-1, 1):
            box(e * (w / 2 - .02), d / 2, 0, .04, d, .12, mat(skirting, .5))


def picture(x, z, w, h, d, art=None):
    box(x, d - .03, z, w, .04, h, mat(R.choice([0x1d1a17, 0x6d4a2c, 0xd9d2c2]), .4))
    c = R.choice([(0x7a9aa0, 0xd8c9a0), (0xb5643c, 0xe6d6b4), (0x3e5a48, 0xc7b98a), (0x49607e, 0xd9b7a0)])
    box(x, d - .052, z + .05, w - .1, .01, h - .1, mat(c[1], .7), bevel=0)
    box(x + w * .06, d - .059, z + .05, w * .5, .006, h * R.uniform(.25, .5), mat(c[0], .7), bevel=0)
    ball(x - w * .15, d - .058, z + h * .65, h * .11, mat(R.choice([0xd9843a, 0xc9b04a]), .7))


def plant(x, y, z, s=1.0, pot=0xb9643c):
    cyl(x, y, z, .13 * s, .26 * s, mat(pot, .6), r2=.17 * s)
    for i in range(int(26)):
        a, k = i * 2.4, R.uniform(.35, 1)
        r = .30 * s * k
        px, py, pz = x + math.cos(a) * r, y + math.sin(a) * r, z + s * (.42 + .75 * (1 - k) + R.uniform(0, .22))
        rod((x, y, z + .24 * s), (px, py, pz), .006 * s, mat(0x3c5a2c, .7))
        o = ball(px, py, pz, .11 * s, mat(R.choice([0x3f6b34, 0x2f5a2d, 0x5a8242, 0x4a7538]), .55), .32)
        o.rotation_euler = (R.uniform(-.7, .7), R.uniform(-.7, .7), a)


BLOOM = [0xc94a5e, 0xe0a93a, 0xf0e6d6, 0x8a5aa8, 0xe58a9c, 0xd9622e, 0xf2c4cf]


def bunch(x, y, z, colour, s=1.0, bucket=0x6e7a7c):
    cyl(x, y, z, .10 * s, .26 * s, mat(bucket, .35, .6), r2=.13 * s)
    for i in range(12):
        a, r = i * 2.4, .16 * s * math.sqrt((i + .5) / 12)
        o = ball(x + math.cos(a) * r * 1.25, y + math.sin(a) * r * 1.25, z + s * (.33 + R.uniform(0, .1)), .06 * s, mat(R.choice([0x3f6b34, 0x55803e]), .6), .5)
    for i in range(15):
        a, r = i * 2.4, .16 * s * math.sqrt((i + .5) / 15)
        ball(x + math.cos(a) * r, y + math.sin(a) * r, z + s * (.50 - r * .6 + R.uniform(-.03, .05)), .042 * s * R.uniform(.8, 1.2), mat(colour if R.random() < .82 else 0xf4ead8, .75))


def books(x0, x1, y, z, h, d=.2):
    x = x0
    while x < x1 - .05:
        t, k = R.uniform(.022, .05), R.uniform(.72, .96) * h
        if R.random() < .07:
            x += R.uniform(.05, .16)
            continue
        box(x + t / 2, y, z, t * .94, d, k, mat(R.choice([0x7c2f2a, 0x2f4d5c, 0xc2a063, 0x3d5a45, 0xd9cfb8, 0x5a4630, 0x8d5a3a, 0x2b2f3a, 0xa8483a, 0x6c7f86]), .7), bevel=0)
        x += t


def jars(x0, x1, y, z, h, tall=False):
    x = x0 + .06
    while x < x1 - .06:
        k = R.random()
        c = mat(R.choice([0xb5492e, 0xd6a53c, 0x3d6b54, 0xe6dcc6, 0x2f5668, 0x8f5a34, 0xc9c2b2, 0xc77a4a]), .45)
        r = R.uniform(.045, .085)
        hh = R.uniform(.45, .88) * h
        if k < .45:
            box(x + r, y, z, r * 1.8, .16, hh, c)
        elif k < .85:
            cyl(x + r, y, z, r * .9, hh * .8, c)
            cyl(x + r, y, z + hh * .8, r * (.4 if tall else .93), hh * .16, mat(0x2a2522, .4))
        x += r * 2 + R.uniform(.01, .05)


def shelves(x, y, w, h, levels, fill, d=.32, frame=None, z=0, back=True):
    frame = frame or WOOD()
    for e in (-1, 1):
        box(x + e * (w / 2 - .02), y, z, .04, d, h, frame)
    if back:
        box(x, y + d / 2 - .01, z, w, .02, h, frame, bevel=0)
    step = (h - .12) / levels
    for i in range(levels + 1):
        box(x, y, z + .06 + i * step, w, d, .03, frame)
        if i < levels:
            fill(x - w / 2 + .05, x + w / 2 - .05, y, z + .09 + i * step, step - .06)


def table(x, y, w=.8, d=.8, h=.75, top=None, round_=False, foot=True):
    top = top or WOOD(0x9a6b42, 0x6e4628)
    if round_:
        cyl(x, y, h - .035, w / 2, .035, top, n=40)
    else:
        box(x, y, h - .04, w, d, .04, top)
    if foot:
        cyl(x, y, 0, .035, h - .04, IRON())
        cyl(x, y, 0, w * .28, .025, IRON())
    else:
        for i in (-1, 1):
            for j in (-1, 1):
                box(x + i * (w / 2 - .05), y + j * (d / 2 - .05), 0, .06, .06, h - .04, top)


def chair(x, y, turn=0, colour=None):
    m = colour or WOOD(0x6b4529, 0x4a2e1b)
    c, s = math.cos(turn), math.sin(turn)
    P = lambda a, b: (x + a * c - b * s, y + a * s + b * c)
    for a in (-.18, .18):
        for b in (-.18, .18):
            px, py = P(a, b)
            cyl(px, py, 0, .016, .45 if b < 0 else .92, m, n=10)
    px, py = P(0, 0)
    box(px, py, .44, .42, .42, .035, m, turn)
    for z in (.62, .74, .86):
        px, py = P(0, .18)
        box(px, py, z, .38, .02, .05, m, turn)


def stool(x, y, seat=0x9c2f2a, h=.72):
    cyl(x, y, 0, .17, .02, STEEL())
    cyl(x, y, 0, .025, h, STEEL())
    ring(x, y, .24, .14, .01, STEEL(), (0, 0, 0))
    cyl(x, y, h - .02, .17, .07, mat(seat, .35))


def booth(x, y, face, colour):
    m = mat(colour, .33)
    box(x, y, .1, .55, 1.05, .32, m, bevel=.04)
    box(x - face * .24, y, .35, .14, 1.05, .72, m, bevel=.05)
    box(x, y, 0, .5, 1.0, .1, mat(0x1c1a19, .6))


def setting(x, y, z=.75):
    cyl(x, y, z, .11, .012, mat(0xf1ece0, .25), r2=.13)
    cyl(x + .18, y + .05, z, .034, .085, mat(0xf1ece0, .25), r2=.042)
    cyl(x - .02, y + .2, z, .025, .15, mat(R.choice([0xb03a28, 0xd8a531]), .35), r2=.018)
    box(x - .1, y + .22, z, .1, .05, .1, STEEL())


def sofa(x, y, w, colour, turn=0, base=.0):
    c, s = math.cos(turn), math.sin(turn)
    m = mat(colour, .85)

    def P(a, b, z, ww, dd, hh, mm=m, bev=.05):
        box(x + a * c - b * s, y + a * s + b * c, z, ww, dd, hh, mm, turn, bev)
    P(0, 0, .03, w - .04, .85, .37)
    P(0, .33, .3, w, .22, .5)
    for e in (-1, 1):
        P(e * (w / 2 - .09), 0, .03, .2, .89, .57)
        P(e * w * .22, -.04, .38, w * .40, .6, .14)
    P(w * .25, .12, .5, .4, .14, .36, mat(0xd8a24a, .9), .06)


def lamp(x, y, z, h=1.5, watts=22):
    cyl(x, y, z, .13, .025, IRON())
    cyl(x, y, z, .012, h, IRON())
    cyl(x, y, z + h - .02, .2, .26, mat(0xffdfae, .8, emit=2.2), r2=.14)
    light(x, y, z + h + .32, watts, .1)
    light(x, y, z + h - .1, watts, .1)


def monitor(x, y, z=.75, turn=0):
    cyl(x, y, z, .1, .015, IRON())
    cyl(x, y, z, .018, .16, IRON())
    box(x, y, z + .13, .56, .03, .34, mat(0x141618, .3), turn)
    box(x - .018 * math.sin(-turn), y - .018, z + .15, .52, .004, .30, mat(0x9cc6d8, emit=.7), turn, 0)


def bicycle(x, y, colour, s=1.0):
    m, k = mat(colour, .25), mat(0x15171a, .7)
    a, b, w = x - .52 * s, x + .52 * s, .34 * s
    for q in (a, b):
        ring(q, y, w, w - .02, .018, k)
        ring(q, y, w, w - .05, .008, STEEL())
        for i in range(8):
            t = i * math.pi / 8
            rod((q - math.cos(t) * w * .9, y, w - math.sin(t) * w * .9), (q + math.cos(t) * w * .9, y, w + math.sin(t) * w * .9), .002, STEEL())
    p = dict(seat=(x - .17 * s, y, .86 * s), bb=(x - .06 * s, y, .30 * s), head=(x + .36 * s, y, .84 * s), hub=(a, y, w), fork=(b, y, w), low=(x + .39 * s, y, .72 * s), st=(x - .16 * s, y, .78 * s))
    for u, v in (('st', 'bb'), ('st', 'head'), ('bb', 'low'), ('st', 'hub'), ('bb', 'hub'), ('head', 'fork'), ('seat', 'st')):
        rod(p[u], p[v], .016 * s, m)
    ball(p['seat'][0], y, .90 * s, .11 * s, k, .35)
    rod((x + .36 * s, y - .24, .95 * s), (x + .36 * s, y + .24, .95 * s), .013, k)
    rod(p['head'], (x + .36 * s, y, .95 * s), .013, STEEL())
    ring(p['bb'][0], y - .03, p['bb'][2], .085 * s, .008, STEEL())


def dress(x, y, colour, low, turn=0):
    skin = mat(0xcbb79c, .6)
    cyl(x, y, 0, .17, .02, IRON())
    cyl(x, y, 0, .014, .95, IRON())
    prof = [(.90, .145), (1.02, .16), (1.14, .118), (1.24, .135), (1.36, .165), (1.46, .16), (1.54, .10), (1.58, .045), (1.68, .042)]
    for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
        o = cyl(x, y, z0, r0, z1 - z0 + .004, mat(colour, .85) if z0 < 1.5 else skin, r2=r1, n=28)
        o.scale[1] *= .68
    for e in (-1, 1):
        ball(x + e * .165, y, 1.45, .058, mat(colour, .85))
        rod((x + e * .175, y, 1.44), (x + e * .215, y - .02, 1.02), .04, mat(colour, .85))
    if low == 'skirt':
        o = cyl(x, y, .46, .30, .5, mat(R.choice([0x4a4f5c, 0xb59a6c, 0x6b7a58]), .9), r2=.135, n=14)
        o.scale[1] *= .8
    else:
        for e in (-1, 1):
            cyl(x + e * .075, y, .1, .062, .84, mat(R.choice([0x36465c, 0x3a3532]), .9), r2=.085)


def rail(x, y, w, n=None):
    for e in (-1, 1):
        cyl(x + e * w / 2, y, 0, .015, 1.6, STEEL())
        box(x + e * w / 2, y, 0, .04, .5, .03, STEEL())
    rod((x - w / 2, y, 1.6), (x + w / 2, y, 1.6), .013, STEEL())
    q = -w / 2 + .08
    c = 0x8a4a44
    while q < w / 2 - .06:
        if R.random() < .3:
            c = R.choice([0x8a4a44, 0x3d5566, 0xc9b48c, 0x5c6b50, 0xd9d3c4, 0x2f3136, 0xa9763f, 0x7c8b95])
        L = R.uniform(.62, .95)
        o = cyl(x + q, y, 1.55 - L, .23, L, mat(c, .9), r2=.17, n=12)
        o.scale[0] = .022
        q += R.uniform(.05, .075)


def crate(x, y, z, fruit, w=.52, d=.4, tilt=0):
    m = WOOD(0xb08a58, 0x86643c)
    for j in (-1, 1):
        box(x, y + j * d / 2, z, w, .02, .16, m)
        box(x + j * w / 2, y, z, .02, d, .16, m)
    box(x, y, z, w, d, .02, m)
    colour, r = fruit
    nx, ny = int((w - .04) / (r * 1.9)), int((d - .04) / (r * 1.9))
    for i in range(nx):
        for j in range(ny):
            ball(x - w / 2 + .03 + r + i * r * 1.9, y - d / 2 + .03 + r + j * r * 1.9, z + .13 + R.uniform(0, .035), r, mat(colour if R.random() < .8 else R.choice([colour, colour ^ 0x0a1206]), .4))


def chalkboard(x, z, w, h, d):
    box(x, d - .04, z, w, .05, h, WOOD(0x6a4429, 0x4a2f1c))
    box(x, d - .068, z + .05, w - .1, .01, h - .1, mat(0x202624, .8), bevel=0)
    y = z + h - .2
    while y > z + .12:
        L = R.uniform(.35, .75) * (w - .2)
        box(x - (w - .2) / 2 + L / 2, d - .075, y, L, .004, .03, mat(0xd8d6c8, .9), bevel=0)
        y -= .11


def counter(x, y, w, front, top=0xd9d2c4, h=1.0, d=.6):
    box(x, y, 0, w, d, h - .05, front)
    box(x, y, h - .05, w + .08, d + .1, .05, mat(top, .25))


def cabinet_fridge(x, y, w, fill):
    box(x, y, 0, w, .6, 2.15, mat(0x2d3436, .4))
    box(x, y - .02, .22, w - .12, .58, 1.72, mat(0xeaf2f2, .5, emit=.35), bevel=0)
    for z in (.25, .82, 1.38):
        box(x, y - .2, z, w - .12, .3, .02, STEEL())
        fill(x - w / 2 + .1, x + w / 2 - .1, y - .33, z + .02, .48)
    for e in (-.5, 0, .5):
        box(x + e * (w - .06), y - .33, .18, .05, .04, 1.82, mat(0x2d3436, .4))


# ---------------------------------------------------------------- shops

def set_layer(name):
    global layer
    layer = name


def dining():
    r = SHOP
    d = r['d']
    shell(r, mat(0xe2cfa8, .8), mat(0xd9d2c0, .28, kind='check', colour2=0x2f5450, scale=.45), dado=mat(0x2f5450, .45))
    counter(1.0, 3.95, 7.6, mat(0xb9bdbe, .28, .85), 0xa8382c)
    for i in range(8):
        stool(-2.3 + i * .95, 3.3)
    box(1.0, d - .06, 1.15, 7.6, .1, 1.0, mat(0xe9e4d8, .25, kind='tiles', colour2=0xdcd6c8), bevel=0)
    box(1.0, d - .2, 1.55, 7.4, .3, .035, STEEL())
    jars(-2.6, 4.6, d - .2, 1.585, .32)
    box(3.4, d - .35, 1.0, .8, .5, .5, STEEL())
    box(-1.0, d - .3, 1.0, .5, .4, .42, mat(0xa8382c, .3))
    for x in (-1.6, .6, 2.8):
        chalkboard(x, 2.15, 1.9, .75, d)
    picture(-4.6, 1.45, .9, 1.0, d)
    picture(5.5, 1.5, .7, .9, d)
    for i in range(5):
        pendant(-2.2 + i * 1.6, 3.7, .95, 0xa8382c, 30, .17)
    set_layer('mid')
    for x in (-5.2, -3.1, -1.25, 1.25, 3.1, 5.2):
        table(x, 2.15, .8, .8)
        setting(x - .15, 2.1)
        chair(x - .62, 2.2, math.pi / 2)
        chair(x + .62, 2.2, -math.pi / 2)
        pendant(x, 2.15, 1.05, 0x2f5450, 34)
    set_layer('front')
    for x in (-4.95, -2.35, 2.35, 4.95):
        booth(x - .78, .85, 1, 0x9c2f2a)
        booth(x + .78, .85, -1, 0x9c2f2a)
        table(x, .85, .85, .75)
        setting(x - .2, .72)
        setting(x + .22, .85)


def flowers():
    r = SHOP
    d = r['d']
    shell(r, mat(0xcfd3bf, .85), mat(0x8c8272, .55, kind='tiles', colour2=0x9a9080, scale=3), skirting=0xe8e2d2)
    frame = WOOD(0xa9835a, 0x7d5a38)

    def pots(x0, x1, y, z, h):
        x = x0 + .16
        while x < x1 - .1:
            (bunch(x, y, z, R.choice(BLOOM), .8) if R.random() < .5 else plant(x, y, z, .38, R.choice([0xb9643c, 0xe4ddd0, 0x55707a])))
            x += .36
    shelves(-4.0, d - .25, 3.6, 2.2, 4, pots, .4, frame)
    cabinet_fridge(4.3, d - .35, 3.2, pots)
    counter(.4, 3.9, 2.6, WOOD(0x9a7650, 0x6f5030))
    box(.9, 3.9, 1.0, .34, .3, .28, mat(0x24282a, .4))
    bunch(-.3, 3.85, 1.0, 0xf2c4cf, 1.1, 0xe4ddd0)
    chalkboard(.4, 1.7, 1.5, .95, d)
    for x in (-1.6, 2.4):
        plant(x, 4.4, 0, 1.5, 0x55707a)
    downlights((-5, -2.5, 0, 2.5, 5), (4.2,), 3.1, 34)
    set_layer('mid')
    for x in (-4.4, -1.9, 1.9, 4.4):
        table(x, 2.25, 1.5, .7, .72, frame, foot=False)
        for i in range(4):
            bunch(x - .55 + i * .37, 2.2 + (i % 2) * .15, .72, R.choice(BLOOM), 1.0, R.choice([0x6e7a7c, 0xe4ddd0]))
        pendant(x, 2.25, .85, 0xe4ddd0, 40, .22)
    for x in (-3.2, 3.2, .55):
        plant(x, 2.4, 0, 1.35, 0xb9643c)
    set_layer('front')
    for x0, x1 in ((-6.1, -1.0), (1.0, 6.1)):
        w = x1 - x0
        for tier, (y, z) in enumerate(((.45, .0), (.8, .34), (1.12, .68))):
            box((x0 + x1) / 2, y, z + .02 if tier else 0, w, .34, .05, frame)
            for q in range(6):
                box(x0 + .05 + q * (w - .1) / 5, y, 0, .05, .28, max(.03, z), frame)
            x = x0 + .2 + (tier % 2) * .15
            while x < x1 - .15:
                (bunch(x, y, z + .07, BLOOM[int((x + 7) * 1.15 + tier) % 7], 1.12) if R.random() < .84 else plant(x, y, z + .07, .55))
                x += .36


def goods():
    r = SHOP
    d = r['d']
    shell(r, mat(0x9fb0a8, .85), mat(0x8a6240, .45, kind='planks', colour2=0x6f4c2e), dado=mat(0xe2dccb, .5))
    f = WOOD(0x7a5232, 0x53351f)
    for x in (-4.9, -2.7, 2.7, 4.9):
        shelves(x, d - .25, 2.0, 2.35, 5, jars, .36, f)
    counter(0, 3.75, 2.2, f)
    box(.55, 3.75, 1.0, .36, .32, .3, mat(0x24282a, .4))
    picture(0, 1.6, 1.3, .9, d)
    downlights((-5, -2.5, 0, 2.5, 5), (4.0,), 3.1, 34)
    set_layer('mid')
    for x in (-4.6, -2.0, 2.0, 4.6):
        table(x, 2.3, 1.6, .75, .78, f, foot=False)
        jars(x - .75, x + .75, 2.2, .78, .3)
        shelves(x, 2.42, 1.3, .55, 1, jars, .26, f, .78, False)
        pendant(x, 2.3, .8, 0x2b3134, 40, .24)
    set_layer('front')
    for x in (-5.2, -3.6, -2.0, 2.0, 3.6, 5.2):
        z = R.choice([.35, .5, .62])
        box(x, .8, 0, .95, .6, z, WOOD(0xc2a072, 0x9a7a4e))
        k = R.random()
        if k < .35:
            lamp(x - .2, .8, z, .5, 8)
            cyl(x + .25, .75, z, .1, .24, mat(0x2f5668, .25), r2=.06)
        elif k < .7:
            for i in range(3):
                box(x - .1, .8, z + i * .16, .5 - i * .08, .36, .15, mat([0xb5492e, 0xe6dcc6, 0x3d6b54][i], .5), R.uniform(-.2, .2))
            ball(x + .33, .7, z + .12, .12, mat(0xd6a53c, .4))
        else:
            cyl(x, .8, z, .19, .26, mat(0xc49a5e, .9), r2=.24)
            for i in range(7):
                ball(x + R.uniform(-.13, .13), .8 + R.uniform(-.1, .1), z + .29, .08, mat(R.choice([0xb5492e, 0xe6dcc6, 0x2f5668]), .8))


def market():
    r = SHOP
    d = r['d']
    shell(r, mat(0xeae4d2, .7, kind='tiles', colour2=0xe2dac6), mat(0xa39a88, .4, kind='tiles', colour2=0x968c7a, scale=3), dado=mat(0x3d6247, .5))
    f = WOOD(0x8d6a44, 0x64472b)
    shelves(-4.4, d - .25, 3.4, 2.3, 5, lambda *a: jars(*a, tall=True), .36, f)
    cabinet_fridge(4.2, d - .35, 3.6, lambda *a: jars(*a, tall=True))
    counter(.2, 3.9, 3.0, mat(0x3d6247, .5))
    box(-.7, 3.9, 1.0, .5, .4, .3, mat(0xf0ece0, .3))
    chalkboard(-.6, 1.75, 1.2, .95, d)
    chalkboard(.95, 1.75, 1.2, .95, d)
    downlights((-5, -2.5, 0, 2.5, 5), (4.1,), 3.1, 34)
    fruit = [(0xd9772a, .05), (0xb3302a, .048), (0x6f9a3a, .05), (0xe2bd3c, .052), (0x7a3a5c, .04), (0x4f7d35, .075), (0xc8542e, .045)]
    set_layer('mid')
    for x in (-4.7, -2.0, 2.0, 4.7):
        box(x, 2.3, 0, 1.8, .9, .55, f)
        for i in range(3):
            for j in range(2):
                crate(x - .58 + i * .58, 2.1 + j * .44, .55 + j * .16, R.choice(fruit))
        pendant(x, 2.3, .8, 0x3d6247, 42, .24)
    set_layer('front')
    for x0 in (-5.9, 1.1):
        for i in range(8):
            for j in range(2):
                box(x0 + .3 + i * .6, .6 + j * .45, 0, .56, .42, .32 + j * .22, f)
                crate(x0 + .3 + i * .6, .6 + j * .45, .32 + j * .22, fruit[(i * 3 + j * 2) % 7])


def book_shop():
    r = SHOP
    d = r['d']
    shell(r, mat(0x4d6257, .8), mat(0x7d5534, .45, kind='planks', colour2=0x5f3d24), ceiling=0xded4bf)
    f = WOOD(0x74492b, 0x4d2f1b)
    for i in range(6):
        shelves(-5.25 + i * 2.1, d - .22, 2.0, 2.55, 7, books, .3, f)
    for i in range(6):
        light(-5.25 + i * 2.1, d - .85, 2.75, 16, .05)
        rod((-5.25 + i * 2.1, d - .4, 2.72), (-5.25 + i * 2.1, d - .8, 2.86), .012, mat(0xb08a3e, .3, .9))
    rod((-2.4, 3.6, 0), (-2.0, 4.6, 2.5), .025, f)
    rod((-1.95, 3.6, 0), (-1.55, 4.6, 2.5), .025, f)
    for i in range(1, 8):
        t = i / 8
        rod((-2.4 + .4 * t, 3.6 + t, 2.5 * t), (-1.95 + .4 * t, 3.6 + t, 2.5 * t), .015, f)
    set_layer('mid')
    for x in (-4.4, -1.8, 1.8, 4.4):
        table(x, 2.4, 1.6, .8, .74, f, foot=False)
        for i in range(5):
            for k in range(R.randint(2, 7)):
                box(x - .62 + i * .31, 2.35, .74 + k * .032, .22, .3, .03, mat(R.choice([0x7c2f2a, 0x2f4d5c, 0xc2a063, 0x3d5a45, 0xd9cfb8, 0xa8483a]), .6), R.uniform(-.12, .12), 0)
        pendant(x, 2.4, .85, 0x23423a, 42, .26)
    set_layer('front')
    for x0, x1 in ((-6.0, -3.0), (3.0, 6.0)):
        c = (x0 + x1) / 2
        box(c, .75, 0, x1 - x0, .6, .5, f)
        for i in range(7):
            q = x0 + .25 + i * .42
            box(q, .8, .5, .27, .035, .38, mat([0x7c2f2a, 0x2f4d5c, 0xd8b45a, 0x3d5a45, 0xe2dac4, 0xa8483a, 0x5a4a6c][(i + int(c > 0) * 3) % 7], .45), R.uniform(-.15, .15), .004, -.2)
            box(q, .775, .72, .15, .01, .025, mat(0xf0e8d4, .6), 0, 0, -.2)
        books(x0 + .1, x0 + 1.2, .98, .5, .28)
    for x, c in ((-2.1, 0x8a4334), (2.1, 0x3b5a66)):
        sofa(x, 1.0, .85, c, math.pi)
        lamp(x + .62, 1.25, 0, 1.45, 18)


def fashion():
    r = SHOP
    d = r['d']
    shell(r, mat(0xe0d8ca, .85), mat(0xa9845c, .4, kind='planks', colour2=0x8f6c46), skirting=0xf0eadc)
    for x in (-4.6, 4.6):
        box(x, d - .1, .3, 2.6, .1, 2.3, mat(0x7d8b80, .8))
        rail(x, d - .45, 2.3)
        for i in range(5):
            box(x - .9 + i * .45, d - .3, 1.95, .34, .26, .09 + (i % 3) * .06, mat(R.choice([0xc9b48c, 0x3d5566, 0x8a4a44, 0xd9d3c4]), .9))
        box(x, d - .3, 1.92, 2.4, .34, .03, WOOD(0xa9845c, 0x8f6c46))
    counter(0, 4.0, 2.2, mat(0xf0eadc, .4), 0x8f6c46)
    for x in (-2.2, 2.2):
        box(x, d - .06, .35, .8, .06, 1.9, WOOD(0xa9845c, 0x8f6c46))
        box(x, d - .1, .41, .68, .02, 1.78, mat(0xe8ecec, .03, 1), bevel=0)
    picture(0, 1.5, 1.1, 1.0, d)
    downlights((-5, -3, -1, 1, 3, 5), (4.0,), 3.1, 34)
    set_layer('mid')
    for x in (-4.7, -2.1, 2.1, 4.7):
        rail(x, 2.4, 1.7)
    downlights((-4.7, -2.1, 2.1, 4.7), (1.9,), 3.1, 44)
    table(0, 2.7, 1.0, .7, .6, WOOD(0xa9845c, 0x8f6c46), foot=False)
    set_layer('front')
    outfit = [(0x8a3c3e, 'skirt'), (0x36586a, 'legs'), (0xd9c08a, 'skirt'), (0x5a6b4c, 'legs'), (0xe6dfd0, 'skirt'), (0xa8653a, 'legs')]
    for x0, n in ((-5.9, 3), (1.3, 3)):
        box(x0 + 2.3, .75, 0, 4.6, .8, .16, mat(0xf0eadc, .5))
        for i in range(n):
            c, k = outfit[(i + (3 if x0 > 0 else 0)) % 6]
            dress(x0 + .75 + i * 1.55, .75, c, k)
        for i in range(n - 1):
            box(x0 + 1.52 + i * 1.55, .8, .16, .36, .34, .36, mat(0xc7b594, .7))
            box(x0 + 1.52 + i * 1.55, .8, .52, .26, .16, .18, mat([0x6d4a2c, 0x2f3136][i % 2], .45), bevel=.03)
            ring(x0 + 1.52 + i * 1.55, .8, .72, .07, .01, mat(0x6d4a2c, .45))


def office():
    r = SHOP
    d = r['d']
    shell(r, mat(0xd3d0c4, .85), mat(0x6f7a7c, .95), skirting=0xe8e4d8)
    box(0, d - .05, 0, 4.4, .1, 3.1, WOOD(0x9b7048, 0x7a5433), bevel=0)
    box(0, d - .13, 1.75, 1.9, .06, .5, mat(0xefe8d6, .5))
    counter(0, 3.9, 3.0, mat(0x2f4a52, .5), 0xe8e4d8, 1.05)
    monitor(.6, 3.95, 1.05)
    for x in (-4.6, 4.6):
        shelves(x, d - .25, 2.6, 2.0, 5, books, .34, mat(0xe8e4d8, .5))
        plant(x + (1.7 if x < 0 else -1.7), 4.4, 0, 1.4, 0xe8e4d8)
    downlights((-5, -2.5, 0, 2.5, 5), (4.0, 2.0), 3.1, 26, (1, .92, .8))
    set_layer('mid')
    for x in (-4.6, -2.2, 2.2, 4.6):
        table(x, 2.3, 1.5, .75, .74, WOOD(0xb08a5c, 0x8d6a42), foot=False)
        monitor(x - .1, 2.45, .74)
        box(x + .45, 2.25, .74, .22, .3, .05, mat(0xefe8d6, .7))
        cyl(x + .55, 2.5, .74, .04, .1, mat(0xa8382c, .4))
        box(x - .1, 2.12, .74, .42, .14, .02, mat(0x2a2d30, .5))
        cyl(x, 3.0, .1, .025, .35, IRON())
        box(x, 2.98, .45, .46, .46, .08, mat(0x2b3a44, .8), bevel=.03)
        box(x, 3.2, .55, .44, .07, .55, mat(0x2b3a44, .8), bevel=.03)
    set_layer('front')
    for s in (-1, 1):
        sofa(s * 4.3, .95, 1.7, 0x4d6b6a)
        plant(s * 5.8, .8, 0, 1.45, 0x2f4a52)
        plant(s * 1.35, .8, 0, 1.2, 0xe8e4d8)
        table(s * 2.5, .8, .7, .7, .45, WOOD(), True)
        for i in range(3):
            box(s * 2.5 + (i - 1) * .16, .78, .45, .2, .27, .012, mat([0xa8382c, 0x2f5668, 0xd8b45a][i], .4), i * .5)


def workshop():
    r = SHOP
    d = r['d']
    shell(r, mat(0xa8aaa4, .85, kind='brick', colour2=0x9c9d96), mat(0x7d7f7c, .4), dado=mat(0x8f3a2a, .5))
    st = mat(0x39434a, .4, .4)

    def parts(x0, x1, y, z, h):
        x = x0 + .02
        while x < x1 - .2:
            w = R.uniform(.22, .42)
            c = R.choice([0xa8382c, 0xd8a531, 0x3d566a, 0x6b7072, 0x2a2d30, 0xb08a58])
            box(x + w / 2, y, z, w - .03, .34, h * R.uniform(.45, .85), mat(c, .45))
            x += w
    for x in (-4.9, 4.9):
        shelves(x, d - .28, 2.6, 2.4, 4, parts, .45, st, back=False)
    box(0, d - .06, 1.15, 5.6, .06, 1.25, WOOD(0xb08a5c, 0x8f6e46))
    for i in range(22):
        q = -2.6 + i * .24
        L = R.uniform(.2, .5)
        rod((q, d - .12, 2.2), (q, d - .12, 2.2 - L), .012, STEEL())
        box(q, d - .13, 2.2 - L - .1, .06, .03, .1, mat(R.choice([0xa8382c, 0xd8a531, 0x2a2d30]), .4))
    box(0, d - .45, .82, 5.6, .75, .08, WOOD(0x9a7650, 0x6f5030))
    for x in (-2.1, 0, 2.1):
        box(x, d - .4, 0, 1.0, .6, .82, mat(0xa8382c, .35))
        for z in (.12, .3, .48, .64):
            box(x, d - .72, z, .9, .03, .14, mat(0xb84434, .3))
            box(x, d - .75, z + .09, .5, .02, .02, STEEL())
    for x in (-5, -2.5, 0, 2.5, 5):
        box(x, 3.6, 2.9, 1.3, .14, .06, mat(0xf4f6ee, emit=5))
        light(x, 3.6, 2.85, 40, .5, (1, .95, .86), (0, 0, 0))
    set_layer('mid')
    for x in (-4.4, 4.4):
        for i in range(4):
            ring(x - .5, 2.3, .11 + i * .2, .24, .09, mat(0x17191b, .85), (0, 0, 0))
            if i < 3:
                ring(x + .2, 2.4, .11 + i * .2, .24, .09, mat(0x17191b, .85), (0, 0, 0))
    for x in (-2.2, 2.2):
        box(x, 2.3, .1, .95, .5, .85, mat(0x2f5668 if x > 0 else 0xa8382c, .3))
        for z in (.18, .36, .54, .72):
            box(x, 2.03, z, .86, .03, .15, mat(0x3a6a7e if x > 0 else 0xb84434, .3))
            box(x, 2.0, z + .1, .5, .02, .02, STEEL())
        jars(x - .4, x + .4, 2.3, .95, .25)
        light(x * 1.4, 1.9, 2.9, 40, .5, (1, .95, .86), (0, 0, 0))
        box(x * 1.4, 1.9, 2.93, 1.3, .14, .06, mat(0xf4f6ee, emit=5))
    set_layer('front')
    for x, c, s in ((-5.0, 0xa8382c, 1.05), (-2.9, 0x2f5668, .95), (2.9, 0xd8a531, 1.0), (5.0, 0x3d6b54, 1.05)):
        box(x, .75, 0, 1.7, .6, .14, mat(0x4a4d4e, .6))
        before = set(bpy.data.objects)
        bicycle(x, .75, c, s)
        for ob in set(bpy.data.objects) - before:
            ob.location.z += .16


# ---------------------------------------------------------------- homes

def window_seat_lights(h, watts=60):
    cyl(0, 2.0, h - .1, .2, .1, mat(0xffe6bc, .8, emit=3.5), r2=.24)
    light(0, 2.0, h - .18, watts, .2)


def living():
    r = HOME
    d = r['d']
    shell(r, mat(0xc9bda0, .9), mat(0x8a6240, .5, kind='planks', colour2=0x6f4c2e), skirting=0xeee8da)
    sofa(-.6, d - .55, 2.0, 0x4d6b6a)
    picture(-.95, 1.4, .7, .8, d)
    picture(-.1, 1.4, .7, .8, d)
    lamp(.85, d - .4, 0, 1.45, 26)
    shelves(1.7, d - .2, .8, 1.9, 5, books, .28)
    box(-.4, 2.3, 0, 2.8, 1.7, .015, mat(0x9c4a3a, .95), bevel=0)
    window_seat_lights(2.7, 40)
    set_layer('mid')
    table(-.4, 1.9, 1.0, .55, .42, WOOD(), foot=False)
    box(-.55, 1.9, .42, .25, .2, .04, mat(0x2f4d5c, .6), .3)
    plant(1.75, 1.4, 0, 1.1)


def bedroom():
    r = HOME
    d = r['d']
    shell(r, mat(0xa9b8bd, .9), mat(0xc2b49a, .95), skirting=0xf0ece0)
    box(-.3, d - 1.05, .02, 1.7, 2.0, .43, WOOD(0xa07a52, 0x7c5a38))
    box(-.3, d - 1.05, .42, 1.62, 1.95, .24, mat(0xeee8dc, .9), bevel=.07)
    box(-.3, d - 1.35, .48, 1.68, 1.35, .22, mat(0x486079, .95), bevel=.08)
    box(-.3, d - .06, .2, 1.8, .1, 1.0, WOOD(0xa07a52, 0x7c5a38))
    for e in (-1, 1):
        box(-.3 + e * .42, d - .35, .64, .62, .36, .17, mat(0xf4f0e6, .95), bevel=.07)
        box(-.3 + e * 1.2, d - .3, 0, .42, .4, .5, WOOD(0xa07a52, 0x7c5a38))
        lamp(-.3 + e * 1.2, d - .3, .5, .34, 13)
    picture(-.3, 1.55, 1.1, .7, d)
    box(1.95, d - 1.1, 0, .55, 1.3, 2.1, mat(0xf0ece0, .5))
    set_layer('mid')
    plant(-1.85, 1.5, 0, .95, 0xe4ddd0)


def kitchen():
    r = HOME
    d = r['d']
    c = mat(0x54736a, .45)
    shell(r, mat(0xeae0c8, .85), mat(0xd8d2c2, .3, kind='check', colour2=0xa8b0a8, scale=.4))
    box(0, d - .04, .9, 4.6, .06, .6, mat(0xf0ece0, .2, kind='tiles', colour2=0xe4e0d2), bevel=0)
    for i in range(7):
        q = -2.0 + i * .66
        if i == 3:
            box(q, d - .32, 0, .62, .62, .9, mat(0x33383a, .3, .6))
            box(q, d - .64, .2, .46, .02, .36, mat(0x141618, .1))
        else:
            box(q, d - .32, .08, .64, .6, .8, c)
            box(q, d - .64, .74, .22, .02, .02, STEEL())
        if i not in (3, 5):
            box(q, d - .18, 1.5, .64, .34, .75, c)
            box(q, d - .36, 1.56, .22, .02, .02, STEEL())
    box(0, d - .32, .88, 4.6, .66, .04, mat(0xd8d0bf, .25))
    box(-.02, d - .22, 1.65, .7, .42, .3, STEEL())
    jars(-1.9, -.5, d - .3, .92, .3)
    cyl(1.0, d - .35, .92, .1, .2, mat(0xa8382c, .3))
    window_seat_lights(2.7, 55)
    set_layer('mid')
    table(0, 1.9, 1.1, 1.1, .75, WOOD(), True)
    chair(-.75, 1.9, math.pi / 2)
    chair(.75, 1.9, -math.pi / 2)
    ball(0, 1.9, .82, .06, mat(0xd9772a, .4))
    ball(.1, 1.86, .82, .055, mat(0xb3302a, .4))
    cyl(.03, 1.88, .75, .09, .04, mat(0xe4ddd0, .3), r2=.17)


def study():
    r = HOME
    d = r['d']
    shell(r, mat(0x5b6f62, .85), mat(0x7d5534, .45, kind='planks', colour2=0x5f3d24), skirting=0x3a2a20)
    f = WOOD(0x74492b, 0x4d2f1b)
    for x in (-1.6, 1.6):
        shelves(x, d - .2, 1.2, 2.35, 7, books, .3, f)
    table(0, d - .5, 1.7, .7, .75, f, foot=False)
    monitor(.1, d - .4)
    lamp(-.6, d - .35, .75, .4, 16)
    chair(.05, d - 1.15, math.pi)
    picture(0, 1.5, 1.0, .7, d)
    window_seat_lights(2.7, 38)
    set_layer('mid')
    sofa(1.35, 1.6, .85, 0x8a4334, -.5)
    plant(-1.7, 1.4, 0, 1.2, 0x3b5a66)


def dining_room():
    r = HOME
    d = r['d']
    shell(r, mat(0xb98a72, .9), mat(0x9a7048, .45, kind='planks', colour2=0x7d5534), dado=mat(0xeee6d6, .5))
    box(0, d - .25, 0, 1.9, .42, .85, WOOD(0x74492b, 0x4d2f1b))
    for i in range(4):
        cyl(-.7 + i * .46, d - .25, .85, .07, [.3, .16, .22, .34][i], mat([0xf1ece0, 0x2f5668, 0xd8a531, 0xf1ece0][i], .3), r2=.04)
    picture(0, 1.4, 1.2, .85, d)
    for e in (-1, 1):
        plant(e * 1.75, d - .45, 0, 1.1, 0xe4ddd0)
    set_layer('mid')
    table(0, 2.0, 1.8, .9, .75, WOOD(), foot=False)
    for x in (-.5, .5):
        chair(x, 2.7, 0)
        chair(x, 1.35, math.pi)
        setting(x, 1.9)
    pendant(0, 2.0, .95, 0x2b3134, 60, .28, 2.7)


def lounge():
    r = HOME
    d = r['d']
    shell(r, mat(0xd8d3c8, .9), mat(0xa58560, .5, kind='planks', colour2=0x8a6a48), skirting=0xf0ece0)
    box(.2, d - .22, 0, 2.2, .4, .5, WOOD(0xb08a5c, 0x8d6a42))
    box(.2, d - .1, .8, 1.5, .05, .86, mat(0x15181a, .12))
    jars(-.8, -.4, d - .25, .5, .25)
    lamp(-1.6, d - .5, 0, 1.5, 30)
    plant(1.85, d - .5, 0, 1.45, 0x3b5a66)
    box(0, 2.0, 0, 2.6, 1.8, .015, mat(0xd8c49a, .95), bevel=0)
    window_seat_lights(2.7, 34)
    set_layer('mid')
    sofa(-.1, 1.5, 1.9, 0xb08a5c, math.pi)


ROOMS = dict(goods=(SHOP, goods), flowers=(SHOP, flowers), dining=(SHOP, dining), workshop=(SHOP, workshop), office=(SHOP, office), fashion=(SHOP, fashion), books=(SHOP, book_shop), market=(SHOP, market),
             living=(HOME, living), bedroom=(HOME, bedroom), kitchen=(HOME, kitchen), study=(HOME, study), diningroom=(HOME, dining_room), lounge=(HOME, lounge))


def bake(name, out, quick):
    global R, layer
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cache.clear()
    meshes.clear()
    R = random.Random(name)
    layer = 'back'
    room, build = ROOMS[name]
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 24 if quick else 32
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = .04
    s.render.use_persistent_data = True
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 5
    s.cycles.sample_clamp_indirect = 3
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = 'Standard'
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = room['px']
    s.render.resolution_percentage = 40 if quick else 100
    # Pictures stretch to fit the opening, so pixels are not square metres.
    # Blender quietly raises either setting to 1 if it is lower, so only ever set one above it.
    aspect = (room['h'] / room['px'][1]) / (room['w'] / room['px'][0])
    s.render.pixel_aspect_x, s.render.pixel_aspect_y = max(1, 1 / aspect), max(1, aspect)
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .85, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .42   # soft daylight through the glass
    cam = bpy.data.cameras.new('c')
    cam.sensor_fit = 'HORIZONTAL'
    cam.sensor_width = 36
    cam.lens = 36 * EYE / room['w']
    cam.clip_start = EYE - .05
    c = bpy.data.objects.new('c', cam)
    c.location, c.rotation_euler = (0, -EYE, room['h'] / 2), (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(c)
    s.camera = c
    build()
    s.view_settings.exposure = EXPOSE.get(name, .55)
    layers = sorted({o['layer'] for o in bpy.data.objects if 'layer' in o})
    for L in layers:
        for o in bpy.data.objects:
            if 'layer' in o:
                o.visible_camera = o['layer'] == L
        s.render.filepath = os.path.join(out, f'{name}-{L}.png')
        s.render.image_settings.file_format = 'PNG'
        s.render.image_settings.color_mode = 'RGBA'
        bpy.ops.render.render(write_still=True)
        print('SAVED', name, L, flush=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    for name in (args[1:] or ROOMS):
        bake(name, os.path.abspath(args[0]), '--quick' in sys.argv)

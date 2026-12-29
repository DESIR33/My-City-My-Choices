"""Models the street props and parked cars and packs them for the game.

    pip install bpy                          (Blender as a Python module)
    python3 tools/build-street-kit.py        writes assets/city/street-kit.bin.gz

Everything here is original. Blender space: x across, -y toward the viewer (the front), z up, metres, with
the base of each prop at the origin. Each model has a near and a far version. The file holds, for every
version, quantised positions, normals and one palette number per point; street-kit.js reads it.
"""
import gzip, json, math, os, random, struct, sys
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import streetcars as cars
from streetcars import Builder, applied

# name: colour, roughness, metalness, kind. Kinds: 0 plain, 1 body paint (coloured per car), 2 glass, 3 gloss coat, 4 tail lamp
P = dict(paint=(0xffffff, .34, .15, 1), glass=(0x12191c, .05, 0, 2), trim=(0x15181a, .62, 0, 0), chrome=(0xc3c8ca, .2, .95, 0), rubber=(0x17181a, .9, 0, 0), alloy=(0x9da2a6, .32, .8, 0), head=(0xb9c3ca, .12, .55, 3), tail=(0x7d1210, .18, 0, 4), plate=(0xd9d8cc, .5, 0, 0), seat=(0x2b2d30, .85, 0, 0), well=(0x0c0d0e, .95, 0, 0), amber=(0xb8621a, .2, 0, 3),
         red=(0x9c2a20, .48, 0, 0), yellow=(0xd9a520, .5, 0, 0), blue=(0x24487c, .42, 0, 3), white=(0xe4e2da, .55, 0, 0), green=(0x2f4f38, .6, 0, 0), binblue=(0x2a5d8c, .6, 0, 0), bingrey=(0x3a3f41, .65, 0, 0), steel=(0x9a9fa1, .42, .8, 0), dark=(0x24282a, .55, .4, 0), wood=(0x5e5348, .92, 0, 0), woodlight=(0xa98a62, .8, 0, 0), porcelain=(0x59443a, .3, 0, 3), can=(0x8f979a, .5, .5, 0), concrete=(0x9d9990, .95, 0, 0), soil=(0x3b2e24, 1, 0, 0), leaf=(0x47683a, .8, 0, 0), leaf2=(0x35542f, .8, 0, 0), bloom=(0xc2566b, .7, 0, 0), bloom2=(0xe0b14a, .7, 0, 0), orange=(0xd9541e, .55, 0, 0), card=(0xa98558, .95, 0, 0), padgreen=(0x4a6650, .55, 0, 0), black=(0x101213, .5, 0, 0), brick=(0x7e4a3a, .95, 0, 0), teal=(0x2f7a78, .4, 0, 3), slate=(0x23282a, .85, 0, 0), chalk=(0xd6d3c6, .95, 0, 0), ball=(0xc0622a, .7, 0, 0))
NAMES = list(P)
R = random.Random(7)


def tube(b, a, c, r, part, r2=None, n=10):
    a, c = Vector(a), Vector(c)
    d = c - a
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + c) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler())
    b.take(bpy.context.object, part, True)


def ball(b, x, y, z, r, part, sq=1, n=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n, radius=r, location=(x, y, z))
    bpy.context.object.scale = (1, 1, sq)
    b.take(bpy.context.object, part, True)


def torus(b, x, y, z, R_, r, part, rot=(0, 0, 0), n=28, m=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R_, minor_radius=r, major_segments=n, minor_segments=m, location=(x, y, z), rotation=rot)
    b.take(bpy.context.object, part, True)


def up(b, profile, part, x=0, y=0, z=0, n=20):
    b.lathe([(h, r) for h, r in profile], part, x, y, z, 1, n, 'z')


def taper(b, x, y, z, w0, d0, w1, d1, h, part, bevel=.015):
    v = [(x + i * w / 2, y + j * d / 2, zz) for zz, w, d in ((z, w0, d0), (z + h, w1, d1)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    ob = b.mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], part)
    b.parts.pop()
    m = ob.modifiers.new('b', 'BEVEL')
    m.width, m.segments = bevel, 2
    b.take(applied(ob), part, True)


# ---------------------------------------------------------------- props

def hydrant(b):
    up(b, [(0, .001), (0, .17), (.035, .17), (.04, .12), (.09, .105), (.46, .10), (.47, .135), (.505, .135), (.51, .115), (.58, .112), (.65, .085), (.69, .045), (.70, .035), (.755, .035), (.76, .001)], 'red')
    for s in (-1, 1):
        tube(b, (s * .08, 0, .40), (s * .185, 0, .40), .055, 'red')
        tube(b, (s * .18, 0, .40), (s * .215, 0, .40), .064, 'steel', n=8)
    tube(b, (0, -.08, .36), (0, -.19, .36), .072, 'red')
    tube(b, (0, -.185, .36), (0, -.225, .36), .084, 'steel', n=8)
    for i in range(8):
        a = i * math.pi / 4 + .2
        tube(b, (math.cos(a) * .118, math.sin(a) * .118, .46), (math.cos(a) * .118, math.sin(a) * .118, .525), .013, 'steel', n=6)


def mailbox(b):
    for x in (-.2, .2):
        for y in (-.17, .17):
            b.box(x, y, .08, .045, .045, .16, 'blue', .006)
    taper(b, 0, 0, .15, .52, .48, .52, .48, .78, 'blue', .02)
    v, f, n = [], [], 14
    for x in (-.26, .26):
        for i in range(n + 1):
            a = math.pi * i / n
            v.append((x, -math.cos(a) * .24, .92 + math.sin(a) * .24))
    for i in range(n):
        f.append((i, n + 1 + i, n + 2 + i, i + 1))
    f += [tuple(range(n, -1, -1)), tuple(range(n + 1, 2 * n + 2))]
    b.mesh(v, f, 'blue', False)
    b.box(0, -.235, 1.02, .40, .02, .13, 'dark', .008, (-.55, 0, 0))
    b.box(0, -.262, .97, .20, .025, .02, 'steel', .005)
    b.box(0, -.243, .62, .34, .006, .20, 'white', 0)
    b.box(0, -.247, .67, .26, .004, .03, 'blue', 0)
    b.box(0, -.247, .60, .20, .004, .018, 'blue', 0)


def bin_(b, colour, lid):
    taper(b, 0, 0, .07, .42, .48, .58, .66, .90, colour, .03)
    b.box(0, -.01, .985, .62, .72, .05, lid, .022)
    b.box(0, .04, 1.015, .44, .48, .03, lid, .012)
    tube(b, (-.27, .37, .96), (.27, .37, .96), .017, lid)
    for s in (-1, 1):
        b.box(s * .24, .35, .95, .05, .07, .06, lid, .01)
        b.lathe([(-.028, .001), (-.03, .09), (-.02, .105), (.02, .105), (.03, .09), (.028, .001)], 'rubber', s * .25, .24, .105, s, 18)
    b.box(0, -.31, .52, .30, .02, .12, lid, .008, (.10, 0, 0))


def newsbox(b, colour):
    taper(b, 0, 0, .0, .42, .36, .10, .10, .06, 'dark', .008)
    b.box(0, 0, .22, .09, .09, .36, 'dark', .008)
    b.box(0, 0, .72, .48, .42, .66, colour, .025)
    b.box(0, -.212, .76, .38, .012, .36, 'glass', .004)
    b.box(0, -.216, .72, .30, .006, .24, 'white', 0)
    for i in range(4):
        b.box(-.02, -.221, .80 - i * .045, .22 - (i % 2) * .05, .004, .014, 'dark', 0)
    b.box(.0, -.225, .53, .20, .03, .025, 'steel', .005)
    b.box(.13, -.02, 1.10, .13, .16, .13, colour, .015)


def meter(b):
    up(b, [(0, .001), (0, .07), (.03, .07), (.05, .038), (1.02, .032), (1.03, .055), (1.08, .055)], 'steel', n=14)
    b.box(0, 0, 1.20, .15, .11, .22, 'dark', .02)
    up(b, [(1.30, .078), (1.35, .074), (1.40, .045), (1.415, .001)], 'dark', n=16)
    b.box(0, -.058, 1.27, .10, .006, .07, 'white', .01)
    b.box(0, -.058, 1.17, .05, .01, .04, 'steel', .004)


def pole(b, transformer):
    H = 9.6
    tube(b, (0, 0, -.1), (0, 0, H), .165, 'wood', .115, 14)
    for z, w in ((9.05, 2.5), (8.1, 1.8)):
        b.box(0, -.14, z, w, .10, .13, 'woodlight', .008)
        for s in (-1, 1):
            tube(b, (s * w * .30, -.15, z - .04), (0, -.10, z - .60), .014, 'steel', n=6)
    for x in (-1.12, -.42, 1.12):
        up(b, [(0, .012), (.06, .012), (.065, .05), (.09, .055), (.10, .035), (.13, .05), (.155, .045), (.19, .022), (.195, .001)], 'porcelain', x, -.14, 9.11, 12)
    for x in (-.8, .8):
        up(b, [(0, .012), (.04, .045), (.08, .03), (.10, .001)], 'porcelain', x, -.14, 8.16, 10)
    b.box(0, -.17, 6.55, .12, .10, .16, 'steel', .01)
    b.box(.0, -.165, 1.75, .09, .01, .16, 'steel', .002)
    b.box(.0, -.165, 1.50, .13, .008, .07, 'yellow', .002)
    tube(b, (.13, .06, 0), (.12, .06, 3.2), .025, 'bingrey', n=8)
    if transformer:
        up(b, [(0, .001), (.0, .20), (.05, .23), (.88, .23), (.92, .25), (.97, .24), (1.0, .12), (1.01, .001)], 'can', .46, .02, 6.95, 20)
        for z in (7.15, 7.65):
            b.box(.22, .0, z, .20, .08, .08, 'steel', .008)
        for x in (.38, .55):
            up(b, [(0, .03), (.05, .045), (.09, .03), (.13, .045), (.17, .03), (.20, .012), (.21, .001)], 'porcelain', x, .02, 7.95, 10)
            tube(b, (x, .02, 8.14), (x * .3, -.10, 9.0), .008, 'black', n=5)


def signpost(b):
    b.box(0, .022, 1.35, .045, .03, 2.7, 'steel', .004)
    for i in range(20):
        b.box(0, .005, .2 + i * .12, .012, .006, .02, 'dark', 0)


def namepost(b):
    tube(b, (0, 0, 0), (0, 0, 2.95), .032, 'steel', n=12)
    b.box(0, 0, 2.86, .07, .07, .06, 'steel', .008)
    b.box(0, 0, 3.10, .06, .06, .05, 'steel', .008)
    up(b, [(0, .035), (.03, .03), (.05, .001)], 'steel', 0, 0, 3.24, 12)


def cabinet(b):
    b.box(0, 0, .05, 1.25, .85, .10, 'concrete', .015)
    b.box(0, 0, .60, 1.05, .66, 1.0, 'padgreen', .02)
    taper(b, 0, 0, 1.10, 1.13, .74, 1.03, .62, .09, 'padgreen', .012)
    b.box(0, -.334, .60, .008, .006, .92, 'dark', 0)
    b.box(.06, -.345, .62, .03, .03, .16, 'steel', .006)
    b.box(-.28, -.336, .82, .17, .006, .12, 'yellow', 0)
    for i in range(6):
        b.box(.28, -.334, .30 + i * .05, .30, .008, .018, 'dark', 0)


def pedestal(b):
    b.box(0, 0, .38, .22, .20, .76, 'padgreen', .02)
    b.box(0, 0, .80, .25, .23, .10, 'padgreen', .03)
    b.box(0, -.106, .58, .12, .006, .07, 'yellow', 0)


def cone(b):
    b.box(0, 0, .02, .36, .36, .04, 'black', .012)
    up(b, [(0, .145), (.20, .108)], 'orange', z=.04)
    up(b, [(.20, .110), (.36, .080)], 'white', z=.04)
    up(b, [(.36, .078), (.46, .060)], 'orange', z=.04)
    up(b, [(.46, .062), (.55, .045)], 'white', z=.04)
    up(b, [(.55, .043), (.66, .024), (.665, .001)], 'orange', z=.04)


def barricade(b):
    for s in (-1, 1):
        for y in (-1, 1):
            tube(b, (s * .55, y * .27, 0), (s * .55, 0, 1.05), .022, 'steel', n=6)
    for z in (.88, .52):
        for i in range(8):
            b.box(-.70 + .175 * i + .0875, -.12 * (1.05 - z) - .04, z, .176, .025, .20, 'orange' if i % 2 else 'white', 0)
    up(b, [(0, .05), (.07, .06), (.10, .04), (.105, .001)], 'amber', -.55, 0, 1.05, 12)


def shrub(b, x, y, z, r, flowers=True, n=34):
    for i in range(n):
        a, k = i * 2.4, math.sqrt((i + .5) / n)
        h = (1 - k * k) * r * .8
        ball(b, x + math.cos(a) * r * k * .85, y + math.sin(a) * r * k * .85, z + h + R.uniform(-.02, .03), r * R.uniform(.20, .30), R.choice(['leaf', 'leaf', 'leaf2']), .75, 1)
    if flowers:
        for i in range(16):
            a, k = i * 2.4 + 1, math.sqrt((i + .5) / 16)
            ball(b, x + math.cos(a) * r * k * .85, y + math.sin(a) * r * k * .85, z + (1 - k * k) * r * .8 + r * .24, .032, R.choice(['bloom', 'bloom2', 'white']), .8, 1)


def planter(b):
    up(b, [(0, .001), (0, .27), (.04, .29), (.40, .37), (.46, .39), (.52, .39), (.52, .33), (.46, .32)], 'concrete', n=28)
    up(b, [(.46, .33), (.47, .001)], 'soil', n=20)
    shrub(b, 0, 0, .50, .36)


def box_planter(b):
    b.box(0, 0, .24, 1.3, .46, .44, 'woodlight', .012)
    for x in (-.62, .62):
        b.box(x, 0, .25, .08, .50, .50, 'dark', .008)
    b.box(0, 0, .455, 1.2, .38, .02, 'soil', 0)
    for x in (-.36, .02, .38):
        shrub(b, x, 0, .47, .23, True, 18)


def bicycle(b, x0, y0, colour):
    w, a, c = .34, x0 - .52, x0 + .52
    for q in (a, c):
        torus(b, q, y0, w, w - .02, .017, 'rubber', (math.pi / 2, 0, 0), 32, 6)
        torus(b, q, y0, w, w - .045, .008, 'alloy', (math.pi / 2, 0, 0), 28, 5)
        for i in range(7):
            t = i * math.pi / 7
            tube(b, (q - math.cos(t) * w * .9, y0, w - math.sin(t) * w * .9), (q + math.cos(t) * w * .9, y0, w + math.sin(t) * w * .9), .0022, 'alloy', n=3)
        tube(b, (q, y0 - .05, w), (q, y0 + .05, w), .018, 'alloy', n=8)
    p = dict(seat=(x0 - .19, y0, .87), bb=(x0 - .06, y0, .30), head=(x0 + .34, y0, .82), low=(x0 + .37, y0, .70), st=(x0 - .165, y0, .74))
    for u, v in ((p['st'], p['bb']), (p['st'], p['head']), (p['bb'], p['low']), (p['st'], (a, y0, w)), (p['bb'], (a, y0, w)), (p['head'], p['low'])):
        tube(b, u, v, .016, colour, n=8)
    for e in (-.045, .045):
        tube(b, (p['low'][0], y0 + e, p['low'][2]), (c, y0 + e, w), .010, colour, n=6)
    tube(b, p['st'], p['seat'], .013, 'steel', n=8)
    b.box(p['seat'][0] - .02, y0, .885, .26, .14, .05, 'black', .02)
    tube(b, p['head'], (x0 + .32, y0, .95), .013, 'steel', n=8)
    tube(b, (x0 + .33, y0 - .27, .97), (x0 + .33, y0 + .27, .97), .012, 'black', n=8)
    torus(b, p['bb'][0], y0 - .05, .30, .085, .007, 'steel', (math.pi / 2, 0, 0), 20, 5)
    for s in (-1, 1):
        tube(b, (p['bb'][0], y0 + s * .06, .30), (p['bb'][0] + s * .12, y0 + s * .08, .30 - s * .11), .008, 'steel', n=5)
        b.box(p['bb'][0] + s * .12, y0 + s * .12, .30 - s * .11, .08, .09, .02, 'black', .004)


def bike_rack(b):
    for x in (-.55, .55):
        for s in (-1, 1):
            tube(b, (x, s * .30, 0), (x, s * .30, .62), .024, 'steel', n=10)
            b.box(x, s * .30, .006, .12, .12, .012, 'steel', .003)
        n = 10
        for i in range(n):
            q0, q1 = math.pi * i / n, math.pi * (i + 1) / n
            tube(b, (x, math.cos(q0) * .30, .62 + math.sin(q0) * .25), (x, math.cos(q1) * .30, .62 + math.sin(q1) * .25), .024, 'steel', n=10)


def bikes(b):
    bike_rack(b)
    bicycle(b, 0, -.10, 'teal')
    bicycle(b, .10, .24, 'red')


def board(b):
    for s in (-1, 1):
        b.box(0, s * .17, .48, .62, .025, .98, 'woodlight', .006, (s * .24, 0, 0))
        b.box(0, s * .188, .50, .52, .012, .82, 'slate', 0, (s * .24, 0, 0))
        for i, w in enumerate((.36, .26, .32, .20)):
            z = .74 - i * .13
            b.box((w - .36) / 2, s * (.200 + (.5 - z) * .235), z, w, .006, .022, 'chalk', 0, (s * .24, 0, 0))


def dumpster(b):
    taper(b, 0, 0, .18, 1.75, 1.05, 1.85, 1.35, 1.05, 'green', .015)
    for x in (-.6, 0, .6):
        b.box(x, -.62, .70, .06, .05, 1.0, 'green', .008, (.14, 0, 0))
    for s in (-1, 1):
        b.box(s * .46, .02, 1.29, .88, 1.38, .05, 'black', .02, (-.06, 0, 0))
        b.box(s * .98, 0, .85, .10, .55, .14, 'green', .01)
        for y in (-.38, .38):
            b.lathe([(-.03, .001), (-.03, .08), (.03, .08), (.03, .001)], 'rubber', s * .72, y, .08, s, 12)


def cartons(b):
    for x, y, z, w, d, h, r in ((0, 0, 0, .52, .42, .36, .1), (.50, .06, 0, .40, .36, .30, -.2), (.08, .02, .36, .42, .34, .26, .35), (.46, -.02, .30, .30, .26, .2, .6)):
        b.box(x, y, z + h / 2, w, d, h, 'card', .006, (0, 0, r))
        b.box(x, y, z + h + .001, w * .98, .05, .003, 'woodlight', 0, (0, 0, r))


def bollard(b):
    up(b, [(0, .001), (0, .085), (.03, .085), (.04, .065), (.80, .06), (.82, .075), (.86, .075), (.88, .06), (.93, .04), (.95, .001)], 'dark', n=18)
    up(b, [(.68, .063), (.74, .063)], 'white', n=18)


def hoop(b):
    b.box(0, .55, .12, .85, .55, .22, 'black', .05)
    tube(b, (0, .45, .2), (0, .12, 2.6), .045, 'dark', n=12)
    tube(b, (0, .12, 2.6), (0, -.25, 3.05), .035, 'dark', n=10)
    b.box(0, -.30, 3.25, 1.12, .035, .76, 'white', .015)
    for x, z, w, h in ((0, 3.20, .46, .03), (0, 3.52, .46, .03), (-.22, 3.36, .03, .34), (.22, 3.36, .03, .34)):
        b.box(x, -.321, z, w, .006, h, 'red', 0)
    torus(b, 0, -.57, 3.03, .225, .010, 'orange', n=28, m=8)
    for i in range(12):
        a = i * math.pi / 6
        for e in (-1, 1):
            tube(b, (math.cos(a) * .22, -.57 + math.sin(a) * .22, 3.02), (math.cos(a + e * .5) * .12, -.57 + math.sin(a + e * .5) * .12, 2.62), .004, 'white', n=3)


def toys(b):
    ball(b, .55, -.2, .12, .12, 'ball', 1, 3)
    # Kick scooter lying down
    b.box(0, 0, .05, .11, .52, .03, 'teal', .012, (0, .25, .4))
    tube(b, (-.10, -.24, .07), (-.36, -.86, .10), .015, 'steel', n=8)
    tube(b, (-.50, -.80, .10), (-.22, -.92, .10), .014, 'black', n=8)
    for x, y in ((.11, .27), (-.12, -.28)):
        b.lathe([(-.013, .001), (-.013, .055), (.013, .055), (.013, .001)], 'rubber', x, y, .055, 1, 14)
    for i, (x, y, c) in enumerate(((.95, .35, 'yellow'), (1.12, .22, 'blue'), (1.05, .5, 'red'))):
        b.box(x, y, .07, .14, .14, .14, c, .012, (0, 0, i * .7))


def library(b):
    b.box(0, 0, .52, .10, .10, 1.04, 'white', .008)
    b.box(0, 0, 1.30, .50, .36, .50, 'teal', .012)
    b.box(0, -.184, 1.30, .40, .012, .40, 'glass', .004)
    for s in (-1, 1):
        b.box(s * .16, 0, 1.63, .42, .50, .03, 'dark', .006, (0, s * .62, 0))
    x = -.17
    while x < .15:
        w = R.uniform(.022, .045)
        b.box(x + w / 2, -.10, 1.10 + .13, w * .9, .13, R.uniform(.19, .26), R.choice(['red', 'yellow', 'blue', 'white', 'orange', 'green']), 0)
        x += w
    b.box(0, 0, 1.33, .46, .30, .015, 'white', 0)


def yard_can(b):
    up(b, [(0, .001), (0, .23), (.66, .28), (.68, .295), (.71, .295)], 'can', n=24)
    for i in range(16):
        a = i * math.pi / 8
        tube(b, (math.cos(a) * .238, math.sin(a) * .238, .05), (math.cos(a) * .282, math.sin(a) * .282, .64), .007, 'can', n=4)
    up(b, [(.70, .30), (.73, .30), (.79, .16), (.80, .001)], 'can', n=24)
    torus(b, 0, 0, .81, .06, .010, 'steel', (math.pi / 2, 0, 0), 16, 5)


def awning_table(b):
    up(b, [(0, .001), (0, .24), (.02, .24), (.03, .03), (.70, .028), (.72, .34), (.75, .34), (.755, .001)], 'dark', n=28)
    for s in (-1, 1):
        x = s * .62
        b.box(x, 0, .45, .38, .38, .03, 'woodlight', .008)
        for i in (-1, 1):
            for j in (-1, 1):
                tube(b, (x + i * .16, j * .16, 0), (x + i * .15, j * .15, .44), .011, 'dark', n=6)
            tube(b, (x + s * .17, i * .16, .44), (x + s * .21, i * .16, .85), .011, 'dark', n=6)
        for z in (.62, .72, .82):
            b.box(x + s * .20, 0, z, .018, .36, .05, 'woodlight', .005, (0, s * .1, 0))


PROPS = dict(hydrant=hydrant, mailbox=mailbox, bin=lambda b: bin_(b, 'bingrey', 'black'), recycling=lambda b: bin_(b, 'binblue', 'binblue'), yardwaste=lambda b: bin_(b, 'green', 'green'), newsred=lambda b: newsbox(b, 'red'), newsblue=lambda b: newsbox(b, 'blue'), meter=meter,
             pole=lambda b: pole(b, False), transformer=lambda b: pole(b, True), signpost=signpost, namepost=namepost, cabinet=cabinet, pedestal=pedestal, cone=cone, barricade=barricade, planter=planter, boxplanter=box_planter, bikes=bikes, bikerack=bike_rack, board=board, dumpster=dumpster, cartons=cartons, bollard=bollard, hoop=hoop, toys=toys, library=library, can=yard_can, table=awning_table)


# ---------------------------------------------------------------- packing

def decimated(ob, ratio):
    if ratio >= 1 or len(ob.data.polygons) < 24:
        return ob
    copy = ob.copy()
    copy.data = ob.data.copy()
    bpy.context.collection.objects.link(copy)
    ob = copy
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = ratio
    return applied(ob)


def triangles(b, ratio, skip=()):
    """Returns positions, normals and palette numbers in game space (x right, y up, z forward)."""
    pos, nor, pal = [], [], []
    for ob, part, by in b.parts:
        if part in skip:
            continue
        r = ratio(ob, part, by) if callable(ratio) else ratio
        if r <= 0:
            continue
        ob = decimated(ob, r)
        dg = bpy.context.evaluated_depsgraph_get()
        me = ob.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        M = ob.matrix_basis.copy()
        N = M.inverted_safe().transposed().to_3x3()
        for t in me.loop_triangles:
            p = part if by is None else by[min(t.material_index, len(by) - 1)]
            if p in skip:
                continue
            for k in range(3):
                c = M @ me.vertices[t.vertices[k]].co
                n = (N @ Vector(t.split_normals[k])).normalized()
                pos.append((c.x, c.z, -c.y))
                nor.append((n.x, n.z, -n.y))
                pal.append(NAMES.index(p))
    return np.array(pos, np.float32), np.array(nor, np.float32), np.array(pal, np.uint8)


def pack(pos, nor, pal, blob):
    lo, hi = pos.min(0), pos.max(0)
    span = np.maximum(hi - lo, 1e-6)
    q = np.round((pos - lo) / span * 65535).astype(np.uint16)
    n = np.round(nor * 127).astype(np.int8)
    rows = np.zeros(len(q), dtype=[('p', '<u2', 3), ('n', 'i1', 3), ('c', 'u1')])
    rows['p'], rows['n'], rows['c'] = q, n, pal
    uniq, index = np.unique(rows, return_inverse=True)
    index = index.reshape(-1, 3)
    index = index[(index[:, 0] != index[:, 1]) & (index[:, 1] != index[:, 2]) & (index[:, 0] != index[:, 2])]
    # Points in the order triangles use them: it packs smaller and draws faster.
    order, first = np.unique(index.ravel(), return_index=True)
    order = order[np.argsort(first)]
    back = np.zeros(len(uniq), np.int64)
    back[order] = np.arange(len(order))
    uniq, index = uniq[order], back[index]
    wide = len(uniq) > 65535
    entry = dict(points=len(uniq), triangles=len(index), min=[round(float(v), 5) for v in lo], span=[round(float(v), 5) for v in span], offset=len(blob), wide=wide)
    blob += uniq['p'].tobytes() + b'\0' * (len(uniq) * 6 % 4 and 2)
    blob += np.concatenate([uniq['n'].view(np.int8).reshape(-1, 3).view(np.uint8), uniq['c'].reshape(-1, 1)], 1).tobytes()
    blob += index.astype('<u4' if wide else '<u2').tobytes()
    blob += b'\0' * (-len(blob) % 4)
    return entry


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def main():
    models, blob = {}, bytearray()
    for name, make in PROPS.items():
        fresh()
        R.seed(name)
        b = Builder()
        make(b)
        near = triangles(b, .7 if name in ('bikes', 'planter', 'boxplanter') else 1)
        far = triangles(b, lambda ob, part, by: .3 if len(ob.data.polygons) > 60 else .55)
        models[name] = dict(near=pack(*near, blob), far=pack(*far, blob))
        print(name, len(near[0]) // 3, len(far[0]) // 3, flush=True)
    for name in cars.CARS:
        fresh()
        b, c = cars.build(name)
        # The windows are dark glass, so seats would never be seen.
        near = triangles(b, lambda ob, part, by: .62 if by else (.42 if part in ('rubber', 'well') else .8), skip=('seat',))
        far = triangles(b, lambda ob, part, by: .07 if by else (0 if part in ('trim', 'plate') and len(ob.data.polygons) < 40 else .12 if part in ('rubber', 'well', 'alloy') and len(ob.data.polygons) > 60 else .4), skip=('chrome', 'seat', 'amber'))
        models[name] = dict(car=True, length=c['L'], width=c['W'], near=pack(*near, blob), far=pack(*far, blob))
        print(name, len(near[0]) // 3, len(far[0]) // 3, flush=True)
    head = json.dumps(dict(version=1, palette=[dict(name=n, color=P[n][0], roughness=P[n][1], metalness=P[n][2], kind=P[n][3]) for n in NAMES], models=models), separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/city/street-kit.bin.gz')
    data = gzip.compress(struct.pack('<4sI', b'KIT1', len(head)) + head + bytes(blob), 9, mtime=0)
    open(out, 'wb').write(data)
    print('Wrote', len(data), 'bytes from', len(blob))


if __name__ == '__main__':
    main()

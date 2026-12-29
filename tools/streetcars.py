"""Everyday parked cars, built from a few measurements each. Imported by build-street-kit.py.

Blender space: x across, -y forward, z up, metres. A car is one smooth loft: every station along its
length has the same thirteen points from the keel, up the side, over the roof. Lamps, seams, grille and
plate are laid on afterwards by shooting rays at the finished body, so they always follow its curve.
"""
import math
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PAINT, GLASS, TRIM, CHROME, RUBBER, ALLOY, HEAD, TAIL, PLATE, SEAT, WELL, AMBER = 'paint glass trim chrome rubber alloy head tail plate seat well amber'.split()


def lerp(a, b, t):
    return a + (b - a) * t


def curve(points, y):
    """Smooth value along the car from (y, value) pairs."""
    if y <= points[0][0]:
        return points[0][1]
    for (a, u), (b, v) in zip(points, points[1:]):
        if y <= b:
            t = (y - a) / (b - a)
            return lerp(u, v, t * t * (3 - 2 * t))
    return points[-1][1]


# y runs from nose (0) to tail (L). hood/deck: height of the body line; cabin: windscreen foot, roof start,
# roof end, rear glass foot.
CARS = {
    'sedan': dict(L=4.72, W=1.82, belt=[(0, .66), (.35, .76), (1.35, .93), (3.7, .99), (4.3, 1.0), (4.72, .90)], cabin=(1.38, 2.22, 3.22, 3.98), roof=1.45, wheels=(.92, 3.66), r=.325, doors=(1.62, 2.62, 3.46), rake=.16),
    'hatch': dict(L=4.08, W=1.77, belt=[(0, .70), (.3, .80), (1.1, .96), (3.4, 1.02), (4.08, .96)], cabin=(1.08, 1.86, 3.42, 3.95), roof=1.49, wheels=(.80, 3.34), r=.315, doors=(1.34, 2.36, 3.10), rake=.14),
    'crossover': dict(L=4.55, W=1.86, belt=[(0, .82), (.3, .94), (1.25, 1.09), (3.9, 1.14), (4.55, 1.08)], cabin=(1.22, 1.98, 3.92, 4.42), roof=1.69, wheels=(.90, 3.58), r=.36, doors=(1.48, 2.52, 3.32), rake=.13, clad=True),
    'minivan': dict(L=4.95, W=1.96, belt=[(0, .80), (.3, .92), (.95, 1.06), (4.3, 1.10), (4.95, 1.05)], cabin=(.86, 1.78, 4.42, 4.84), roof=1.80, wheels=(.94, 3.98), r=.35, doors=(1.52, 2.62, 3.72), rake=.13),
    'pickup': dict(L=5.45, W=1.96, belt=[(0, .92), (.25, 1.04), (1.5, 1.14), (3.4, 1.17), (3.62, 1.20), (5.45, 1.20)], cabin=(1.52, 2.14, 3.16, 3.42), roof=1.85, wheels=(1.02, 4.42), r=.40, doors=(1.74, 2.62, 3.34), rake=.12, bed=(3.62, 5.33), clad=True),
}


def body(c):
    L, W = c['L'], c['W'] / 2
    foot, start, end, tail = c['cabin']
    ys = sorted({0, .06, .18, .4, .7, foot - .3, foot - .02, foot + .02, start, (start * 2 + end) / 3, (start + end * 2) / 3, end, tail - .02, tail + .02, *([(tail + L) / 2] if L - tail > .5 else []), L - .28, L - .1, L - .03, L, *c.get('bed', ())})
    ys = [y for i, y in enumerate(ys) if i == 0 or y - ys[i - 1] > .012]
    me = bmesh.new()
    # Layers first: adding one later drops every face and edge already in hand.
    glass = me.faces.layers.int.new('part')
    crease = me.edges.layers.float.new('crease_edge')
    rows = []
    for y in ys:
        nose, back = min(1, y / .75), min(1, (L - y) / .6)
        w = W * (.80 + .20 * math.sin(nose * math.pi / 2)) * (.88 + .12 * math.sin(back * math.pi / 2))
        belt = curve(c['belt'], y)
        low = .20 + .10 * (1 - min(1, y / .5)) + .12 * (1 - min(1, (L - y) / .5))
        k = 0
        if foot < y < tail:
            k = 1 if start <= y <= end else ((y - foot) / (start - foot) if y < start else (tail - y) / (tail - end))
        top = lerp(belt + .035, c['roof'] - (.03 if y >= end else 0), k)
        inner = W - c['rake']
        half = [(0, low), (w * .80, low), (w * .955, low + .07), (w * .995, .46 + (belt - .9) * .3), (w, .64 + (belt - .9) * .5), (w * .985, belt - .09), (w * .945, belt - .005)]
        cab = [(lerp(w * .90, W * .925, k), belt + .012), (lerp(w * .76, lerp(W * .925, inner, .5), k), lerp(belt + .022, lerp(belt, top, .5), k)), (lerp(w * .60, inner + .03, k), lerp(belt + .028, top - .10, k)), (lerp(w * .46, inner - .05, k), lerp(belt + .032, top - .025, k)), (lerp(w * .25, inner * .55, k), top), (0, top + .008)]
        pts = half + cab
        rows.append([me.verts.new((x, y - L / 2, z)) for x, z in pts])
    faces = {}
    for i in range(len(rows) - 1):
        for j in range(12):
            faces[i, j] = me.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    for r, flip in ((rows[0], 1), (rows[-1], 0)):
        mid = [me.verts.new((0, r[0].co.y, r[k].co.z)) for k in range(1, 12)]
        spine = [r[0], *mid, r[12]]
        for j in range(12):
            q = [spine[j], spine[j + 1], r[j + 1], r[j]]
            q = [v for n, v in enumerate(q) if v not in q[:n]]
            if len(q) > 2:
                me.faces.new(q)
    idx = lambda y: min(range(len(ys)), key=lambda i: abs(ys[i] - y))
    a, b, e, f = idx(foot + .02), idx(start), idx(end), idx(tail - .02)
    groups = [[faces[i, j] for i in range(a, b) for j in (9, 10, 11)], [faces[i, j] for i in range(e, f) for j in (9, 10, 11)]]
    split = min(range(b, e + 1), key=lambda i: abs(ys[i] - c['doors'][1]))
    groups += [[faces[i, j] for i in range(a, split) for j in (7, 8)], [faces[i, j] for i in range(split, f) for j in (7, 8)]]
    me.verts.index_update()
    for g in groups:
        g = [x for x in g if x.is_valid]
        r = bmesh.ops.inset_region(me, faces=g, thickness=.038, depth=-.004, use_even_offset=True)
        for x in g:
            x[glass] = 1
            for ed in x.edges:
                if len({q[glass] for q in ed.link_faces}) > 1:
                    ed[crease] = .8
    for row_i in range(len(rows) - 1):
        for j, v in ((6, .45), (2, .3)):
            ed = me.edges.get((rows[row_i][j], rows[row_i + 1][j]))
            if ed:
                ed[crease] = v
    for i in (idx(foot), idx(tail)):
        for j in range(7, 12):
            ed = me.edges.get((rows[i][j], rows[i][j + 1]))
            if ed:
                ed[crease] = .35
    bmesh.ops.recalc_face_normals(me, faces=me.faces)
    data = bpy.data.meshes.new('body')
    me.to_mesh(data)
    me.free()
    ob = bpy.data.objects.new('body', data)
    bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('mirror', 'MIRROR')
    m.use_clip = True
    s = ob.modifiers.new('smooth', 'SUBSURF')
    s.levels = 2
    return ob


def applied(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    n = bpy.data.objects.new(ob.name, me)
    bpy.context.collection.objects.link(n)
    n.matrix_basis = ob.matrix_basis
    bpy.data.objects.remove(ob)
    return n


def cut(ob, cutter):
    m = ob.modifiers.new('cut', 'BOOLEAN')
    m.object, m.operation, m.solver = cutter, 'DIFFERENCE', 'EXACT'
    out = applied(ob)
    bpy.data.objects.remove(cutter)
    return out


class Builder:
    """Collects triangles by part, with smooth or flat normals."""

    def __init__(self):
        self.parts = []

    def take(self, ob, part=None, smooth=True, by=None):
        me = ob.data
        for p in me.polygons:
            p.use_smooth = smooth
        self.parts.append((ob, part, by))
        return ob

    def mesh(self, verts, faces, part, smooth=False):
        me = bpy.data.meshes.new(part)
        me.from_pydata(verts, [], faces)
        ob = bpy.data.objects.new(part, me)
        bpy.context.collection.objects.link(ob)
        return self.take(ob, part, smooth)

    def box(self, x, y, z, w, d, h, part, bevel=.01, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
        ob = bpy.context.object
        ob.scale = (w, d, h)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel:
            m = ob.modifiers.new('b', 'BEVEL')
            m.width, m.segments = min(bevel, min(w, d, h) * .45), 2
            ob = applied(ob)
        return self.take(ob, part, True)

    def lathe(self, profile, part, x, y, z, side=1, n=28, axis='x'):
        verts, faces = [], []
        for u, r in profile:
            for i in range(n):
                a = i * 2 * math.pi / n
                if axis == 'x':
                    verts.append((x + side * u, y + r * math.cos(a), z + r * math.sin(a)))
                else:
                    verts.append((x + r * math.cos(a), y + r * math.sin(a), z + u))
        for k in range(len(profile) - 1):
            for i in range(n):
                q = (k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i)
                faces.append(q if (side > 0) == (axis != 'x') else q[::-1])
        return self.mesh(verts, faces, part, True)


def wheel(b, x, y, r, side, spokes):
    t = .105
    b.lathe([(-t, r * .66), (-t * 1.02, r * .82), (-t * .82, r * .965), (-t * .5, r), (t * .5, r), (t * .82, r * .965), (t * 1.02, r * .82), (t, r * .70), (t * .86, r * .67)], RUBBER, x, y, r, side, 32)
    b.lathe([(t * .9, r * .69), (t * .92, r * .645), (t * .4, r * .61), (-t * .3, r * .6), (-t * .32, .02)], WELL, x, y, r, side, 28)
    b.lathe([(t * .88, r * .69), (t * .98, r * .67), (t * .9, r * .635)], ALLOY, x, y, r, side, 32)
    b.lathe([(t * .72, .001), (t * .78, r * .10), (t * .68, r * .17), (t * .3, r * .18)][::-1], ALLOY, x, y, r, side, 16)
    for i in range(spokes):
        a = i * 2 * math.pi / spokes
        ca, sa = math.cos(a), math.sin(a)
        v = []
        for rr, wd, u in ((r * .12, .030, t * .70), (r * .40, .024, t * .80), (r * .665, .034, t * .88)):
            for e, back in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
                v.append((x + side * (u - back * .035), y + rr * ca - e * wd * sa * 1.0, r + rr * sa + e * wd * ca))
        f = []
        for k in (0, 4):
            f += [(k, k + 1, k + 5, k + 4), (k + 1, k + 2, k + 6, k + 5), (k + 3, k, k + 4, k + 7)]
        b.mesh(v, f if side < 0 else [q[::-1] for q in f], ALLOY)


def build(name):
    c = CARS[name]
    L, W = c['L'], c['W'] / 2
    b = Builder()
    shell = applied(body(c))
    part = shell.data.attributes['part']
    glass_faces = [d.value for d in part.data]
    # A material index survives the boolean cuts; the face layer may not.
    for n in (PAINT, GLASS, WELL):
        shell.data.materials.append(bpy.data.materials.new(n))
    for p, g in zip(shell.data.polygons, glass_faces):
        p.material_index = g
    tree_mesh = shell.data.copy()
    for y in c['wheels']:
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=c['r'] + .062, depth=.44, location=(s * (W - .13), y - L / 2, c['r'] + .012), rotation=(0, math.pi / 2, 0))
            k = bpy.context.object
            for _ in range(3):
                k.data.materials.append(shell.data.materials[len(k.data.materials)])
            for p in k.data.polygons:
                p.material_index = 2
            shell = cut(shell, k)
    if 'bed' in c:
        y0, y1 = c['bed']
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, (y0 + y1) / 2 - L / 2 + .02, 1.02))
        k = bpy.context.object
        k.scale = (2 * W - .24, y1 - y0 - .08, .62)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        for _ in range(3):
            k.data.materials.append(shell.data.materials[len(k.data.materials)])
        for p in k.data.polygons:
            p.material_index = 2
        shell = cut(shell, k)
    b.take(shell, None, True, by=[PAINT, GLASS, WELL])
    bm = bmesh.new()
    bm.from_mesh(tree_mesh)
    tree = BVHTree.FromBMesh(bm)

    def hit(o, d):
        p, n, _, _ = tree.ray_cast(Vector(o), Vector(d))
        return (p, n) if p else (None, None)

    def side_at(y, z, s):
        return hit((s * 3, y - L / 2, z), (-s, 0, 0))

    def ribbon(points, part, width=.008, lift=.005):
        """A thin strip through surface points."""
        v, f = [], []
        pts = [(p, n) for p, n in points if p]
        for i, (p, n) in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)][0] - pts[max(i - 1, 0)][0]).normalized()
            across = n.cross(t).normalized() * width / 2
            v += [p + across + n * lift, p - across + n * lift]
            if i:
                k = 2 * i
                f.append((k - 2, k - 1, k + 1, k))
        if len(v) > 3:
            ob = b.mesh(v, f, part)
            if (Vector(ob.data.polygons[0].normal)).dot(pts[0][1]) < 0:
                ob.data.flip_normals()

    def patch(shape, ray, part, nx=10, ny=5, lift=.004):
        """shape(u, v) in 0..1 gives a place to shoot from; the hits become one curved lamp or trim piece."""
        v, f, ns = [], [], Vector()
        for j in range(ny + 1):
            for i in range(nx + 1):
                o, d = ray(*shape(i / nx, j / ny))
                p, n = hit(o, d)
                if not p:
                    return
                v.append(p + n * lift)
                ns += n
        for j in range(ny):
            for i in range(nx):
                k = j * (nx + 1) + i
                f.append((k, k + 1, k + nx + 2, k + nx + 1))
        ob = b.mesh(v, f, part, True)
        if sum((Vector(p.normal).dot(ns) for p in ob.data.polygons)) < 0:
            ob.data.flip_normals()

    front = lambda x, z: ((x, -L, z), (0, 1, 0))
    rear = lambda x, z: ((x, L, z), (0, -1, 0))
    nose, tail = curve(c['belt'], .12), curve(c['belt'], L - .1)
    big = name in ('crossover', 'minivan', 'pickup')
    # Door and lid seams
    d0, d1, d2 = c['doors']
    belt = lambda y: curve(c['belt'], y) - .02
    sill = .34 if big else .30
    for s in (-1, 1):
        for y, lean in ((d0, 0), (d1, 0), (d2, .05)):
            ribbon([side_at(y + lean * k / 9, lerp(sill, belt(y), k / 9), s) for k in range(10)], TRIM)
        ribbon([side_at(lerp(d0, d2, k / 16), sill, s) for k in range(17)], TRIM)
        for y in (d1 - .24, d2 - .20):
            p, n = side_at(y, belt(y) - .11, s)
            if p:
                b.box(p.x + n.x * .012, p.y, p.z, .022, .19, .026, PAINT, .008)
        # Mirror
        m = c['cabin'][0] + .34
        b.box(s * (W + .055), m - L / 2, belt(m) + .10, .19, .11, .13, PAINT, .035)
        b.box(s * (W + .055), m + .052 - L / 2, belt(m) + .10, .155, .012, .10, CHROME, .004)
        ribbon([side_at(lerp(c['cabin'][0] + .32, c['cabin'][3] - .3, k / 16), curve(c['belt'], lerp(c['cabin'][0] + .32, c['cabin'][3] - .3, k / 16)) + .004, s) for k in range(17)], TRIM if big else CHROME, .016, .003)
        if c.get('clad'):
            r0, r1 = c['wheels'][0] + c['r'] + .08, c['wheels'][1] - c['r'] - .08
            for j, z in enumerate((.26, .32, .38)):
                ribbon([side_at(lerp(r0, r1, k / 14), z, s) for k in range(15)], TRIM, .07, .008)
            for y in c['wheels']:
                pts = []
                for k in range(19):
                    a = math.pi * (k / 18 * 1.06 - .03)
                    pts.append(side_at(y + math.cos(a) * (c['r'] + .095), c['r'] + .012 + math.sin(a) * (c['r'] + .095), s))
                ribbon(pts, TRIM, .055, .008)
        # Lamps wrap from the nose onto the wing.
        x1, x0 = W * .86, W * (.46 if big else .50)
        h = .15 if big else .11
        top = nose - (.03 if big else .015)
        patch(lambda u, v: (s * lerp(x0, x1, u), top - h * (.35 + .65 * v) + .045 * u - .02 * (1 - u) * v), front, HEAD, 8, 4)
        patch(lambda u, v: (s * lerp(x0 - .01, x1 + .015, u), top - h * (.35 + .65 * lerp(-.13, 1.13, v)) + .045 * u - .02 * (1 - u) * v), front, TRIM, 8, 4, .001)
        patch(lambda u, v: (s * lerp(W * .56, W * .80, u), .40 + .07 * v), front, TRIM, 5, 3)
        if name in ('hatch', 'crossover', 'minivan', 'pickup'):
            z0, z1 = tail - .44, tail - .03
            patch(lambda u, v: (s * lerp(W * .70, W * .875, u), lerp(z0, z1, v)), rear, TAIL, 4, 8)
            patch(lambda u, v: (s * lerp(W * .72, W * .86, u), lerp(z0 + .13, z0 + .20, v)), rear, PLATE, 4, 2, .006)
        else:
            z0, z1 = tail - .19, tail - .05
            patch(lambda u, v: (s * lerp(W * .40, W * .87, u), lerp(z0 + .03 * (1 - u), z1, v)), rear, TAIL, 8, 4)
            patch(lambda u, v: (s * lerp(W * .42, W * .54, u), lerp(z0 + .045, z1 - .03, v)), rear, PLATE, 3, 2, .006)
        patch(lambda u, v: (s * lerp(W * .58, W * .80, u), .43 + .035 * v), rear, TAIL, 5, 2)
        for i, y in enumerate(c['wheels']):
            wheel(b, s * (W - .115), y - L / 2, c['r'], s, 5 if name in ('sedan', 'pickup') else 7 if name == 'crossover' else 9)
    gh = .17 if big else .09
    patch(lambda u, v: (lerp(-W * .43, W * .43, u), nose - .055 - gh * v), front, TRIM, 14, 4)
    for k in range(4 if big else 3):
        z = nose - .07 - gh * (k + .3) / (4 if big else 3)
        ribbon([hit((lerp(-W * .42, W * .42, i / 14), -L, z), (0, 1, 0)) for i in range(15)], CHROME, .012, .010)
    patch(lambda u, v: (lerp(-W * .50, W * .50, u), .30 + .13 * v), front, TRIM, 14, 3)
    patch(lambda u, v: (lerp(-.17, .17, u), .47 + .10 * v), front, PLATE, 3, 2, .012)
    pz = tail - .32 if not big else tail - .40
    patch(lambda u, v: (lerp(-.17, .17, u), pz + .11 * v), rear, PLATE, 3, 2, .010)
    patch(lambda u, v: (lerp(-W * .62, W * .62, u), .30 + .10 * v), rear, TRIM, 12, 2)
    # Bonnet and boot shut lines
    cowl = c['cabin'][0] - .03
    for s in (-1, 1):
        ribbon([hit((s * lerp(W * .66, W * .80, k / 14), lerp(.22, cowl, k / 14) - L / 2, 3), (0, 0, -1)) for k in range(15)], TRIM)
    ribbon([hit((lerp(-W * .66, W * .66, k / 12), .22 - .05 * math.sin(math.pi * k / 12) - L / 2, 3), (0, 0, -1)) for k in range(13)], TRIM)
    ribbon([hit((lerp(-W * .72, W * .72, k / 12), cowl - L / 2, 3), (0, 0, -1)) for k in range(13)], TRIM, .05, .002)
    if name == 'sedan':
        ribbon([hit((lerp(-W * .74, W * .74, k / 12), L - .72 - L / 2, 3), (0, 0, -1)) for k in range(13)], TRIM)
    if name != 'sedan':
        top = tail - .02 if name == 'pickup' else c['roof'] - .06
        for s in (-1, 1):
            ribbon([hit((s * W * .66, L, lerp(.52, tail - .02, k / 9)), (0, -1, 0)) for k in range(10)], TRIM)
        ribbon([hit((lerp(-W * .66, W * .66, k / 12), L, .52), (0, -1, 0)) for k in range(13)], TRIM)
    if name in ('crossover', 'minivan'):
        for s in (-1, 1):
            x = s * (W - c['rake'] - .10)
            b.box(x, (c['cabin'][1] + c['cabin'][2]) / 2 - L / 2, c['roof'] + .045, .035, c['cabin'][2] - c['cabin'][1] - .1, .03, TRIM, .01)
            for y in (c['cabin'][1] + .12, c['cabin'][2] - .12):
                b.box(x, y - L / 2, c['roof'] + .015, .035, .08, .06, TRIM, .008)
    # Cabin
    f0 = c['cabin'][0] + .62
    seat = curve(c['belt'], 2)
    b.box(0, f0 - .22 - L / 2, seat - .06, W * 1.62, .34, .2, SEAT, .05)
    for y in ([f0 + .45] if name == 'pickup' else [f0 + .45, f0 + 1.28] + ([f0 + 2.15] if name == 'minivan' else [])):
        for x in (-W * .40, W * .40):
            b.box(x, y - L / 2, seat - .42, .48, .5, .16, SEAT, .05)
            b.box(x, y + .27 - L / 2, seat - .06, .46, .13, .62, SEAT, .05, (.16, 0, 0))
            if y < c['cabin'][2] - .55:
                b.box(x, y + .35 - L / 2, min(seat + .32, c['roof'] - .2), .24, .09, .15, SEAT, .035)
    b.box(0, (c['cabin'][0] + c['cabin'][3]) / 2 - L / 2, .42, W * 1.7, c['cabin'][3] - c['cabin'][0], .05, SEAT, 0)
    # Exhaust
    b.lathe([(-.09, .028), (.02, .028), (.02, .02)], CHROME, -W * .55, L / 2 - .10, .27, 1, 12, 'x')
    return b, c

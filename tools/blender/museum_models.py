"""
Modèles 3D des inventions, modélisés dans Blender (bpy) et exportés en glTF binaire compressé Draco.

Lancé par tools/blender/build.ts :
    blender -b --factory-startup --python tools/blender/museum_models.py -- <manifeste.json>

Le manifeste liste { id, kind, out }. Chaque modèle contient deux objets, « body » et « accent »
(mêmes noms pour leurs maillages), centrés à l'origine et ramenés à 1,2 m dans leur plus grande dimension.
Les formes sont construites dans le repère de three.js (Y vers le haut) et exportées sans conversion d'axes.
"""

import json
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau
MODEL_SIZE = 1.2
COLORS = {"body": (0.55, 0.85, 1.0), "accent": (1.0, 1.0, 1.0)}
# Axe Z de Blender vers l'axe Y de three.js (cylindres, cônes).
Z_TO_Y = Matrix.Rotation(-math.pi / 2, 4, "X")


# ---------------------------------------------------------------- outils de modélisation
def v(x, y, z):
    return Vector((x, y, z))


def placement(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Même convention que three.js : T · Rx · Ry · Rz · S (Euler « XYZ »)."""
    r = Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[2], 4, "Z")
    return Matrix.Translation(pos) @ r @ Matrix.Diagonal((*scale, 1))


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_object(build, smooth=True):
    me = bpy.data.meshes.new("part")
    bm = bmesh.new()
    build(bm)
    for f in bm.faces:
        f.smooth = smooth
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new("part", me))


def bevelled(obj, width, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    return obj


def box(w, h, d):
    obj = mesh_object(lambda bm: bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((w, h, d, 1))), smooth=False)
    return bevelled(obj, min(w, h, d) * 0.12, 2)


def sphere(r, seg=32, rings=16):
    return mesh_object(lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r))


def icosphere(r, detail=2):
    return mesh_object(lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=detail + 1, radius=r))


def cylinder(top, bottom, h, seg=24, smooth=True):
    return mesh_object(
        lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=bottom, radius2=top, depth=h, matrix=Z_TO_Y),
        smooth,
    )


def cone(r, h, seg=16):
    return cylinder(0.0, r, h, seg)


def octahedron(r):
    def build(bm):
        pts = [bm.verts.new(p) for p in ((r, 0, 0), (-r, 0, 0), (0, r, 0), (0, -r, 0), (0, 0, r), (0, 0, -r))]
        for a, b in ((0, 2), (2, 1), (1, 3), (3, 0)):
            bm.faces.new((pts[a], pts[b], pts[4]))
            bm.faces.new((pts[b], pts[a], pts[5]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    return mesh_object(build, smooth=False)


def lathe(profile, seg=32):
    """Profil (rayon, hauteur) révolutionné autour de Y par un modificateur Screw."""
    me = bpy.data.meshes.new("lathe")
    me.from_pydata([(r, y, 0.0) for r, y in profile], [(i, i + 1) for i in range(len(profile) - 1)], [])
    obj = link(bpy.data.objects.new("lathe", me))
    mod = obj.modifiers.new("Screw", "SCREW")
    mod.axis = "Y"
    mod.steps = seg
    mod.render_steps = seg
    mod.use_merge_vertices = True
    mod.merge_threshold = 1e-4
    mod.use_normal_calculate = True
    mod.use_smooth_shade = True
    return obj


def curve_object(points, radius, cyclic=False, resolution=2):
    """Courbe polygonale munie d'un profil circulaire (bevel) : tubes, liaisons, tores."""
    cu = bpy.data.curves.new("curve", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = resolution
    cu.use_fill_caps = not cyclic
    spline = cu.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (co[0], co[1], co[2], 1.0)
    spline.use_cyclic_u = cyclic
    return link(bpy.data.objects.new("curve", cu))


def tube(fn, radius, seg=120):
    return curve_object([fn(i / seg) for i in range(seg + 1)], radius, resolution=2)


def between(a, b, radius, seg=8):
    return curve_object([a, b], radius, resolution=1 if seg <= 6 else 2)


def torus(major, minor, seg=64):
    pts = [(math.cos(TAU * i / seg) * major, math.sin(TAU * i / seg) * major, 0.0) for i in range(seg)]
    return curve_object(pts, minor, cyclic=True, resolution=3 if minor > 0.03 else 2)


def extrude(outlines, depth, bevel=0.01):
    """Contours 2D (le premier extérieur, les suivants des trous) remplis puis extrudés le long de Z."""
    cu = bpy.data.curves.new("shape", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = depth / 2
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2 if bevel > 0 else 0
    for outline in outlines:
        spline = cu.splines.new("POLY")
        spline.points.add(len(outline) - 1)
        for p, (x, y) in zip(spline.points, outline):
            p.co = (x, y, 0.0, 1.0)
        spline.use_cyclic_u = True
    return link(bpy.data.objects.new("shape", cu))


def rounded_solid(outlines, depth, radius):
    """Extrusion sans biseau de courbe (pas d'éperon aux pointes), arrondie ensuite par un modificateur Bevel."""
    obj = extrude(outlines, depth, 0)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.view_layer.objects.active
    bevelled(obj, radius, 4).modifiers["Bevel"].angle_limit = math.radians(50)
    obj.data.shade_smooth()
    return obj


def arc(cx, cy, r, a0, a1, n=12):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * r, cy + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]


def rounded_rect(w, h, r):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, math.pi / 2), (-w / 2 + r, -h / 2 + r, math.pi), (w / 2 - r, -h / 2 + r, 1.5 * math.pi)):
        pts += arc(cx, cy, r, a0, a0 + math.pi / 2, 6)
    return pts


def displace(obj, fn):
    """Déformation procédurale des sommets (plis, bosses), comme une passe de sculpture."""
    for vert in obj.data.vertices:
        vert.co = fn(vert.co)
    return obj


class Model:
    def __init__(self):
        self.parts = {"body": [], "accent": []}

    def add(self, part, obj, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        obj.matrix_world = placement(pos, rot, scale) @ obj.matrix_world
        self.parts[part].append(obj)
        return obj

    def between(self, part, a, b, radius, seg=8):
        return self.add(part, between(a, b, radius, seg))


# ---------------------------------------------------------------- modèles
def smartphone(m):
    m.add("body", extrude([rounded_rect(0.6, 1.2, 0.1)], 0.08, 0.02))
    m.add("accent", extrude([rounded_rect(0.5, 0.86, 0.02)], 0.005, 0), (0, 0.02, 0.06))
    m.add("accent", cylinder(0.045, 0.045, 0.01, 24), (0, -0.5, 0.06), (math.pi / 2, 0, 0))
    m.add("accent", box(0.12, 0.015, 0.01), (0, 0.52, 0.06))
    for i in range(4):
        for j in range(5):
            m.add("body", extrude([rounded_rect(0.08, 0.08, 0.02)], 0.01, 0.004), (-0.165 + i * 0.11, 0.33 - j * 0.13, 0.075))


def bitcoin_glyph():
    outer = [(-0.12, -0.24), (0.02, -0.24)]
    outer += arc(0.02, -0.12, 0.12, -math.pi / 2, math.pi / 2)[1:]
    outer += arc(0.0, 0.12, 0.1, -math.pi / 2, math.pi / 2)
    outer += [(-0.12, 0.22)]
    holes = [arc(0.0, 0.12, 0.045, TAU, 0, 24)[:-1], arc(0.02, -0.12, 0.06, TAU, 0, 24)[:-1]]
    return [outer, *holes]


def blockchain(m):
    m.add("body", lathe([(0, -0.06), (0.42, -0.06), (0.45, -0.03), (0.45, 0.03), (0.42, 0.06), (0, 0.06)], 64), rot=(math.pi / 2, 0, 0))
    m.add("accent", extrude(bitcoin_glyph(), 0.03, 0.005), (0, 0, 0.07))
    m.add("accent", extrude(bitcoin_glyph(), 0.03, 0.005), (0, 0, -0.07), (0, math.pi, 0))
    m.add("accent", torus(0.39, 0.012, 64), (0, 0, 0.065))
    blocks = []
    for i in range(6):
        a = TAU * i / 6 + 0.3
        p = v(math.cos(a) * 0.75, math.sin(a) * 0.75, math.sin(a * 2) * 0.15)
        m.add("body", box(0.16, 0.16, 0.16), p, (a, a * 0.5, 0))
        blocks.append(p)
    for i, p in enumerate(blocks):
        m.between("accent", p, blocks[(i + 1) % 6], 0.012)


def crispr(m):
    def strand(phase):
        return lambda t: v(math.cos(phase + t * 2.2 * TAU) * 0.24, (t - 0.5) * 1.3, math.sin(phase + t * 2.2 * TAU) * 0.24)

    m.add("body", tube(strand(0), 0.035, 160))
    m.add("body", tube(strand(math.pi), 0.035, 160))
    for i in range(31):
        t = i / 30
        if 0.44 < t < 0.56:
            continue
        m.between("accent", strand(0)(t), strand(math.pi)(t), 0.014, 6)

    def fold(co):
        k = 1 + 0.12 * math.sin(co.x * 20) * math.cos(co.y * 17)
        return v(co.x * k * 1.2, co.y * k, co.z * k)

    m.add("body", displace(icosphere(0.24, 3), fold), (0.18, 0, 0))
    m.add("accent", cone(0.04, 0.25, 12), (0.5, 0.06, 0), (0, 0, math.pi / 2 + 0.4))
    m.add("accent", cone(0.04, 0.25, 12), (0.5, -0.06, 0), (0, 0, math.pi / 2 - 0.4))


def rocket(m):
    m.add("body", lathe([(0, 0.68), (0.04, 0.62), (0.1, 0.5), (0.13, 0.36), (0.13, -0.52), (0.12, -0.56), (0, -0.56)], 40))
    m.add("accent", cylinder(0.133, 0.133, 0.05, 40), (0, 0.3, 0))
    m.add("accent", cylinder(0.133, 0.133, 0.03, 40), (0, -0.2, 0))
    for i in range(4):
        a = TAU * i / 4 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        m.add("accent", box(0.1, 0.02, 0.12), (c * 0.19, 0.4, s * 0.19), (0, -a, 0))
        m.between("body", v(c * 0.12, -0.3, s * 0.12), v(c * 0.4, -0.72, s * 0.4), 0.018)
        m.between("body", v(c * 0.12, -0.5, s * 0.12), v(c * 0.32, -0.62, s * 0.32), 0.012)
    for i in range(9):
        a = TAU * i / 8
        r = 0 if i == 8 else 0.075
        m.add("accent", lathe([(0.015, 0), (0.03, -0.06), (0.04, -0.1)], 12), (math.cos(a) * r, -0.56, math.sin(a) * r))


def black_hole(m):
    m.add("body", sphere(0.16, 32, 16))
    m.add("body", lathe([(0.24, 0), (0.4, 0.015), (0.66, 0), (0.4, -0.015), (0.24, 0)], 96), rot=(0.32, 0, 0))
    for r in (0.3, 0.45, 0.58):
        m.add("accent", torus(r, 0.006, 96), rot=(math.pi / 2 + 0.32, 0, 0))
    m.add("accent", torus(0.21, 0.018, 96))
    m.add("accent", torus(0.24, 0.008, 96))


def mrna(m):
    m.add("body", icosphere(0.4, 3))
    n = 26
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(1 - y * y)
        a = i * 2.399963
        d = v(math.cos(a) * r, y, math.sin(a) * r)
        m.between("accent", d * 0.39, d * 0.54, 0.012, 6)
        m.add("accent", sphere(0.035, 10, 8), d * 0.57)


def neural_chat(m):
    layers = [[v(-0.5 + li * 0.5, (k - (n - 1) / 2) * 0.22 - 0.2, 0) for k in range(n)] for li, n in enumerate((4, 5, 4))]
    for layer in layers:
        for p in layer:
            m.add("accent", sphere(0.05, 16, 12), p)
    for li in range(2):
        for a in layers[li]:
            for b in layers[li + 1]:
                m.between("body", a, b, 0.006, 5)
    m.add("body", extrude([rounded_rect(0.8, 0.34, 0.1)], 0.06, 0.015), (0.1, 0.55, 0))
    m.add("body", extrude([[(-0.15, 0), (-0.25, -0.12), (-0.02, 0)]], 0.06, 0.01), (0.05, 0.39, 0))
    for x in (-0.1, 0.1, 0.3):
        m.add("accent", sphere(0.035, 12, 8), (x, 0.55, 0.05))


def laser_fusion(m):
    m.add("body", lathe([(0.12, 0.2), (0.15, 0.16), (0.15, -0.16), (0.12, -0.2)], 32))
    m.add("accent", sphere(0.06, 20, 14))
    for y in (-0.45, 0.45):
        m.add("body", torus(0.62, 0.025, 64), (0, y, 0), (math.pi / 2, 0, 0))
    m.add("body", torus(0.66, 0.02, 64))
    for i in range(12):
        a = TAU * i / 12
        for s in (-1, 1):
            m.between("accent", v(math.cos(a) * 0.62, s * 0.45, math.sin(a) * 0.62), v(math.cos(a) * 0.08, s * 0.2, math.sin(a) * 0.08), 0.008, 5)


def heart():
    pts = []
    for i in range(64):
        t = TAU * i / 64
        x = 16 * math.sin(t) ** 3 * 0.025
        y = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * 0.025
        pts.append((x, y))
    return pts


def organ(m):
    m.add("body", rounded_solid([heart()], 0.3, 0.06), (0, -0.12, 0))
    m.add("accent", tube(lambda t: v(-0.1 + math.sin(t * 6) * 0.08, 0.2 + t * 0.25, 0.12), 0.025, 60))
    m.add("accent", tube(lambda t: v(0.12, 0.18 + t * 0.3, 0.02 + math.sin(t * 4) * 0.05), 0.03, 60))
    m.add("body", cone(0.06, 0.18, 16), (0, 0.5, 0), (math.pi, 0, 0))
    m.add("body", box(1.0, 0.04, 0.04), (0, 0.62, 0))
    for x in (-0.5, 0.5):
        m.add("body", box(0.04, 1.2, 0.04), (x, 0.02, 0))


def grid_storage(m):
    for i in range(3):
        for j in range(2):
            x, z = -0.42 + i * 0.42, -0.17 + j * 0.34
            m.add("body", box(0.36, 0.32, 0.28), (x, -0.35, z))
            for k in range(5):
                m.add("accent", box(0.012, 0.3, 0.012), (x - 0.14 + k * 0.07, -0.35, z + 0.145))
    bolt = [(0.06, 0.3), (-0.14, -0.02), (0, -0.02), (-0.07, -0.3), (0.15, 0.06), (0.02, 0.06)]
    m.add("accent", extrude([bolt], 0.08, 0.015), (0, 0.28, 0), scale=(1.3, 1.3, 1))
    m.add("body", tube(lambda t: v(-0.62 + t * 1.24, 0.6 - math.sin(t * math.pi) * 0.12, 0), 0.015, 60))
    for x in (-0.62, 0.62):
        m.add("body", cylinder(0.02, 0.03, 1.1, 8), (x, 0.05, 0))


def desalinator(m):
    m.add("accent", lathe([(0, 0.34), (0.05, 0.24), (0.14, 0.06), (0.18, -0.08), (0.16, -0.2), (0.08, -0.28), (0, -0.3)], 40), (0.15, 0.02, 0))
    m.add("accent", sphere(0.11, 24, 16), (-0.42, 0.42, 0))
    for i in range(10):
        a = TAU * i / 10
        m.add("accent", cone(0.02, 0.1, 6), (-0.42 + math.cos(a) * 0.19, 0.42 + math.sin(a) * 0.19, 0), (0, 0, a - math.pi / 2))
    m.add("body", box(0.5, 0.03, 0.32), (-0.3, -0.12, 0.05), (0.5, 0.3, 0.4))
    m.add("body", lathe([(0.62, -0.45), (0.66, -0.38), (0.6, -0.42), (0.0, -0.42)], 48))
    m.add("body", tube(lambda t: v(-0.55 + t * 1.1, -0.36 + math.sin(t * 18) * 0.015, 0.2), 0.01, 120))


def quantum(m):
    radii = (0.44, 0.36, 0.28, 0.2)
    for i, r in enumerate(radii):
        m.add("body", cylinder(r, r, 0.04, 48), (0, 0.5 - i * 0.3, 0))
    for k in range(6):
        a = TAU * k / 6
        c, s = math.cos(a), math.sin(a)
        for i in range(3):
            m.between("accent", v(c * radii[i] * 0.8, 0.5 - i * 0.3, s * radii[i] * 0.8), v(c * radii[i + 1] * 0.8, 0.2 - i * 0.3, s * radii[i + 1] * 0.8), 0.01)
    m.add("accent", tube(lambda t: v(math.cos(t * 3 * TAU) * 0.1, 0.5 - t * 0.95, math.sin(t * 3 * TAU) * 0.1), 0.012, 150))
    m.add("body", box(0.26, 0.03, 0.26), (0, -0.5, 0))
    for i in range(4):
        for j in range(4):
            m.add("accent", box(0.035, 0.02, 0.035), (-0.09 + i * 0.06, -0.47, -0.09 + j * 0.06))


def tokamak(m):
    m.add("body", torus(0.36, 0.14, 64), rot=(math.pi / 2, 0, 0))
    for i in range(12):
        a = TAU * i / 12
        m.add("accent", torus(0.2, 0.022, 32), (math.cos(a) * 0.36, 0, math.sin(a) * 0.36), (0, -a, 0))
    m.add("accent", cylinder(0.07, 0.07, 0.62, 24))
    pylon = (v(0.66, -0.55, 0), v(0.74, 0.5, 0), v(0.82, -0.55, 0))
    m.between("body", pylon[0], pylon[1], 0.015)
    m.between("body", pylon[2], pylon[1], 0.015)
    for i in range(4):
        m.between("body", v(0.68 + i * 0.005, -0.3 + i * 0.2, 0), v(0.8 - i * 0.005, -0.3 + i * 0.2, 0), 0.01)
    m.add("accent", tube(lambda t: v(0.74 - t * 0.3, 0.45 - math.sin(t * math.pi) * 0.08, 0), 0.008, 40))


def biconcave():
    pts = []
    for i in range(17):
        u = i / 16
        h = 0.5 * math.sqrt(max(0, 1 - u * u)) * (0.2 + 2 * u * u - 1.12 * u**4) * 0.24 + 0.006
        pts.append((u * 0.24, h))
    back = [(r, -h) for r, h in reversed(pts)]
    return lathe([(0, pts[0][1]), *pts[1:], *back[:-1], (0, -pts[0][1])], 48)


def blood_cell(m):
    m.add("body", biconcave(), (0, 0.2, 0), (1.1, 0, 0.2))
    m.add("body", biconcave(), (-0.36, -0.24, 0.1), (0.4, 0.6, 0), (0.8, 0.8, 0.8))
    m.add("body", biconcave(), (0.38, -0.2, -0.1), (0.2, -0.4, 1.2), (0.7, 0.7, 0.7))
    for p in ((0.3, 0.45, 0), (-0.38, 0.32, 0.1), (0.05, -0.52, 0), (-0.1, 0.0, 0.3)):
        m.add("accent", icosphere(0.045, 1), p)


def carbon_rock(m):
    seed = [7]

    def rnd():
        seed[0] = seed[0] * 16807 % 2147483647
        return seed[0] / 2147483647

    for i in range(-2, 3):
        for j in range(-1, 2):
            h = 0.25 + rnd() * 0.4
            m.add("body", cylinder(0.1, 0.1, h, 6, smooth=False), (i * 0.19 + math.fmod(j, 2) * 0.095, -0.55 + h / 2, j * 0.17))
    for k in range(4):
        c = v(-0.42 + k * 0.28, 0.28 + math.sin(k) * 0.15, 0)
        m.add("accent", sphere(0.05, 16, 12), c)
        for s in (-1, 1):
            m.add("accent", sphere(0.06, 16, 12), (c.x + s * 0.13, c.y, c.z))
            m.between("body", c, v(c.x + s * 0.13, c.y, c.z), 0.012)


def memory(m):
    def gyri(co):
        k = 1 + 0.05 * math.sin(co.x * 40 + co.y * 30) * math.sin(co.z * 35)
        return v(co.x * k * 0.85, co.y * k * 0.85, co.z * k * 1.25)

    for s in (-1, 1):
        m.add("body", displace(sphere(0.3, 48, 32), gyri), (s * 0.14, 0.05, 0))
    m.add("accent", box(0.16, 0.04, 0.12), (0, 0.36, 0))
    for k in range(8):
        a = TAU * k / 8
        m.add("accent", tube(lambda t, a=a: v(math.cos(a) * 0.25 * t, 0.36 - t * 0.2, math.sin(a) * 0.3 * t), 0.006, 30))


def portal(m):
    m.add("body", torus(0.58, 0.05, 96))
    m.add("accent", torus(0.5, 0.015, 96))
    for i in range(16):
        a = TAU * i / 16
        m.add("body", torus(0.07, 0.012, 16), (math.cos(a) * 0.58, math.sin(a) * 0.58, 0), (0, math.pi / 2, a))
    for arm in range(5):
        a0 = TAU * arm / 5
        m.add("accent", tube(lambda t, a0=a0: v(math.cos(a0 + t * 4) * (0.46 * (1 - t) + 0.02), math.sin(a0 + t * 4) * (0.46 * (1 - t) + 0.02), -t * 0.3), 0.01, 60))
    for s in (-1, 1):
        m.add("body", box(0.06, 1.3, 0.06), (s * 0.72, -0.05, 0))


def crystal(m):
    m.add("body", octahedron(0.5))


DESIGNS = {
    "smartphone": smartphone,
    "blockchain": blockchain,
    "crispr": crispr,
    "rocket": rocket,
    "blackHole": black_hole,
    "mrna": mrna,
    "neuralChat": neural_chat,
    "laserFusion": laser_fusion,
    "organ": organ,
    "gridStorage": grid_storage,
    "desalinator": desalinator,
    "quantum": quantum,
    "tokamak": tokamak,
    "bloodCell": blood_cell,
    "carbonRock": carbon_rock,
    "memory": memory,
    "portal": portal,
    "crystal": crystal,
}


# ---------------------------------------------------------------- assemblage et export
def material(part):
    mat = bpy.data.materials.new(f"holo_{part}")
    color = (*COLORS[part], 1.0)
    mat.diffuse_color = color
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if mat.node_tree else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Emission Color"].default_value = color
        bsdf.inputs["Emission Strength"].default_value = 1.0
        bsdf.inputs["Roughness"].default_value = 0.5
    return mat


def select_only(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def merge_part(part, objects):
    """Applique les modificateurs, convertit les courbes en maillages, fusionne et soude les sommets."""
    select_only(objects)
    bpy.ops.object.convert(target="MESH")
    select_only(list(bpy.context.selected_objects))
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.data.transform(obj.matrix_world)
    obj.matrix_world = Matrix.Identity(4)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(obj.data)
    bm.free()
    # Lissage par angle : surfaces courbes douces, arêtes vives nettes (couvercles, boîtes, prismes).
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(50))
    obj.name = part
    obj.data.name = part
    obj.data.materials.clear()
    obj.data.materials.append(material(part))
    return obj


def normalize(objects):
    """Centre l'ensemble à l'origine et ramène sa plus grande dimension à MODEL_SIZE."""
    coords = [vert.co for o in objects for vert in o.data.vertices]
    lo = Vector(tuple(min(c[i] for c in coords) for i in range(3)))
    hi = Vector(tuple(max(c[i] for c in coords) for i in range(3)))
    k = MODEL_SIZE / max(hi - lo)
    fix = Matrix.Scale(k, 4) @ Matrix.Translation(-(lo + hi) / 2)
    for o in objects:
        o.data.transform(fix)
        o.data.update()


def export(objects, out):
    select_only(objects)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_yup=False,
        export_apply=True,
        export_texcoords=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
    )


def build(entry):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model = Model()
    DESIGNS[entry["kind"]](model)
    parts = [merge_part(part, objs) for part, objs in model.parts.items() if objs]
    normalize(parts)
    export(parts, entry["out"])
    faces = sum(len(o.data.polygons) for o in parts)
    print(f"[musee] {entry['out']}  ({entry['kind']}, {faces} faces)")


def main():
    manifest = json.load(open(sys.argv[sys.argv.index("--") + 1], encoding="utf-8"))
    for entry in manifest:
        build(entry)


main()

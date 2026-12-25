"""Shared Blender helpers for the Bridge Fleet 500 assets (ported from the
GridLens experience pipeline).

ALL COORDINATES PASSED TO THIS MODULE ARE glTF COORDINATES (see CONTRACT.md):
x right, y up, z toward the camera, metres, origin on finished grade at the
asset plan centre. Conversion to Blender's Z-up happens only inside this file.

Usage from an asset script (run by build_assets.mjs):

    import os, sys; sys.path.insert(0, os.path.dirname(__file__))
    import lib

    def build_thing(a):                      # a: lib.Asset
        n = a.node("thing_static")           # one glTF node, pivot at origin
        lib.box(n, "ivory", (0, 1, 0), (4, 2, 3))      # centre, size
        lib.box(n, "steel_brushed", (0, 2.1, 0), (0.05, 0.05, 0.05), micro=True)
        f = a.node("thing_fan_0", pivot=(0, 3, 0), removable=True)
        ...                                   # still use asset coordinates

    lib.main({"thing": dict(fn=build_thing, ao=1024, lo=True)})

removable=True marks nodes that move or disappear: static nodes are AO baked
with them hidden. micro=True parts (and anything with lib.LO()) are omitted from
the *_lo.glb variant.
"""

import json
import math
import os
import random
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
import bpy
from mathutils import Matrix, Vector

import wrap_layout

_STATE = {"lo": False}


def LO():
    """True while the low tier variant is being built."""
    return _STATE["lo"]


# ------------------------------------------------------------------ materials
# Preview values only: the web runtime owns the real PBR. Names are the contract.
MATERIALS = {
    #  name          sRGB hex   metallic roughness
    "navy": ("#001232", 0.1, 0.42),
    "blue": ("#1a6fcf", 0.1, 0.38),
    "blue_deep": ("#123f93", 0.1, 0.4),
    "white": ("#e8ebee", 0.0, 0.42),
    "white_dark": ("#c9ced6", 0.0, 0.48),
    "graphite": ("#3b3f45", 0.55, 0.45),
    "steel_brushed": ("#a2a8ae", 0.9, 0.36),
    "aluminium": ("#c2c6ca", 0.85, 0.46),
    "rubber": ("#1b1c1f", 0.0, 0.85),
    "concrete": ("#cccdcb", 0.0, 0.85),
    "aggregate": ("#b4b4b0", 0.0, 0.95),
    "glass": ("#314a63", 0.3, 0.12),
    "louver": ("#8b9198", 0.6, 0.48),
    "insulator": ("#dfe2e4", 0.0, 0.25),
    "copper": ("#a9714b", 0.9, 0.4),
    "gold": ("#fdb918", 0.35, 0.4),
    "rack": ("#272c34", 0.4, 0.5),
    "marking": ("#e6e8ea", 0.0, 0.7),
    "red": ("#d8232f", 0.1, 0.4),
    "wrap": ("#eef1f4", 0.0, 0.4),  # coloured by the package's wrap image through UV1
}


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    hexcol, metal, rough = MATERIALS[name]
    rgb = [_lin(int(hexcol[i : i + 2], 16) / 255) for i in (1, 3, 5)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*rgb, 1)
    m.use_backface_culling = True  # exports doubleSided=false
    return m


# ------------------------------------------------------------------ geometry core
def V(p):
    """glTF (x, y up, z front) -> Blender (x, y back, z up)."""
    return Vector((p[0], -p[2], p[1]))


def _G(v):
    return (v.x, v.z, -v.y)


class Node:
    def __init__(self, name, pivot, removable, asset, parent=None):
        self.parent = parent
        self.name = name
        self.pivot = tuple(pivot)
        self.removable = removable
        self.asset = asset
        self.verts = []  # Blender space, asset coordinates
        self.faces = []
        self.mats = []  # per face material name

    def add(self, bm, material):
        """Append a bmesh (Blender space) and free it."""
        base = len(self.verts)
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        self.verts.extend(v.co.copy() for v in bm.verts)
        for f in bm.faces:
            self.faces.append([base + v.index for v in f.verts])
            self.mats.append(material)
        bm.free()

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)


class Asset:
    def __init__(self, name):
        self.name = name
        self.nodes = {}

    def node(self, name, pivot=(0, 0, 0), removable=False, parent=None):
        if name not in self.nodes:
            self.nodes[name] = Node(name, pivot, removable, self, parent)
        return self.nodes[name]


def auto_bevel(dims):
    """6-25 mm bevel scaled to the part; none on small parts."""
    s = sorted(dims)
    if s[2] < 0.25 or s[0] < 0.04:
        return 0.0
    return max(0.006, min(0.025, s[0] * 0.08, s[1] * 0.04))


def _finish(n, bm, material, bevel, segs=1):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel and bevel > 0:
        edges = [
            e
            for e in bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50)
        ]
        if edges:
            bmesh.ops.bevel(
                bm,
                geom=edges,
                offset=bevel,
                offset_type="OFFSET",
                segments=1 if LO() else segs,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
    n.add(bm, material)


def _drop_faces(bm, drop):
    """Delete faces whose outward normal matches a glTF direction like '-y'."""
    if not drop:
        return
    bm.normal_update()
    dirs = []
    for d in drop:
        sign = -1 if d[0] == "-" else 1
        axis = "xyz".index(d[1])
        g = [0, 0, 0]
        g[axis] = sign
        dirs.append(V(g))
    kill = [f for f in bm.faces if any(f.normal.dot(d) > 0.99 for d in dirs)]
    bmesh.ops.delete(bm, geom=kill, context="FACES_ONLY")


def rot_matrix(rot):
    """Rotation given as radians about glTF x, y, z (applied x then y then z)."""
    m = Matrix.Identity(3)
    for angle, axis in zip(rot, ((1, 0, 0), (0, 1, 0), (0, 0, 1))):
        if angle:
            m = Matrix.Rotation(angle, 3, V(axis)) @ m
    return m


def box(n, material, c, size, bevel=None, segs=1, rot=None, drop=(), micro=False):
    """Box by centre and size (sx, sy, sz)."""
    if micro and LO():
        return
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = size
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    b = auto_bevel(size) if bevel is None else bevel
    if LO() and min(size) < 0.45:
        b = 0
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=rot_matrix(rot))
    bmesh.ops.translate(bm, vec=V(c), verts=bm.verts)
    _drop_faces(bm, drop)
    if drop:
        # bevel first is unsafe on open shells; keep open boxes unbevelled
        b = 0
    _finish(n, bm, material, b, segs)


def span(n, material, lo, hi, **kw):
    """Box from two opposite corners."""
    box(
        n,
        material,
        tuple((a + b) / 2 for a, b in zip(lo, hi)),
        tuple(abs(b - a) for a, b in zip(lo, hi)),
        **kw,
    )


def _axis_vec(axis):
    if isinstance(axis, str):
        g = [0, 0, 0]
        g["xyz".index(axis[-1])] = -1 if axis[0] == "-" else 1
        return Vector(g)
    return Vector(axis).normalized()


def _frame(d):
    """Two unit vectors perpendicular to d (glTF space)."""
    up = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((0, 0, 1))
    u = up.cross(d).normalized()
    return u, d.cross(u).normalized()


def _rings(n, material, rings, cap0=True, cap1=True, closed=False, bevel=0.0, segs=1):
    """Skin a list of equally sized vertex rings (glTF space points)."""
    bm = bmesh.new()
    vr = [[bm.verts.new(V(p)) for p in r] for r in rings]
    k = len(rings[0])
    pairs = list(zip(vr[:-1], vr[1:]))
    if closed:
        pairs.append((vr[-1], vr[0]))
    for a, b in pairs:
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if not closed:
        if cap0:
            bm.faces.new(list(reversed(vr[0])))
        if cap1:
            bm.faces.new(vr[-1])
    _finish(n, bm, material, bevel, segs)


def _circle(c, u, v, r, seg, phase=0.0):
    out = []
    for i in range(seg):
        t = 2 * math.pi * (i + phase) / seg
        out.append(c + u * (math.cos(t) * r) + v * (math.sin(t) * r))
    return out


def seg_count(seg):
    return max(min(seg, 6), seg // 2) if LO() else seg


def cyl(n, material, c, r, length, axis="y", seg=20, r2=None, bevel=None, caps=(True, True), micro=False):
    """Cylinder or cone by centre, radius, length and axis ('x','y','z' or vector)."""
    if micro and LO():
        return
    d = _axis_vec(axis)
    u, v = _frame(d)
    c = Vector(c)
    s = seg_count(seg)
    r2 = r if r2 is None else r2
    b = bevel
    if b is None:
        b = 0.0 if (r < 0.18 or LO()) else min(0.02, r * 0.06, length * 0.2)
    _rings(
        n,
        material,
        [_circle(c - d * length / 2, u, v, r, s, 0.5), _circle(c + d * length / 2, u, v, r2, s, 0.5)],
        caps[0],
        caps[1],
        bevel=b,
    )


def rod(n, material, p0, p1, r, seg=8, micro=False):
    """Straight round bar between two points."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    if d.length < 1e-4:
        return
    cyl(n, material, (p0 + p1) / 2, r, d.length, axis=d, seg=seg, bevel=0, micro=micro)


def lathe(n, material, profile, origin, axis="z", seg=28, cap0=False, cap1=False, closed=False, micro=False):
    """Surface of revolution. profile = [(distance along axis, radius), ...].

    closed=True joins the last profile point to the first (a ring section such
    as a flange, tyre or duct wall), giving a manifold torus-like solid.
    """
    if micro and LO():
        return
    d = _axis_vec(axis)
    u, v = _frame(d)
    o = Vector(origin)
    s = seg_count(seg)
    rings = [_circle(o + d * t, u, v, r, s) for t, r in profile]
    _rings(n, material, rings, cap0, cap1, closed=closed)


def ring_band(n, material, c, r_in, r_out, width, axis="z", seg=28, micro=False):
    """Flat annular band / collar / flange ring."""
    h = width / 2
    lathe(n, material, [(-h, r_out), (h, r_out), (h, r_in), (-h, r_in)], c, axis, seg, closed=True, micro=micro)


def flange(n, material, c, r, axis="z", width=0.07, lip=0.07, bolts_n=0, seg=28, micro=False):
    ring_band(n, material, c, r - 0.02, r + lip, width, axis, seg, micro=micro)
    if bolts_n and not LO() and not micro:
        d = _axis_vec(axis)
        u, v = _frame(d)
        for p in _circle(Vector(c), u, v, r + lip * 0.5, bolts_n):
            cyl(n, "steel_brushed", p, 0.022, width + 0.03, axis=d, seg=6, micro=True)


def fillet_path(points, radius, steps=3):
    pts = [Vector(p) for p in points]
    if len(pts) < 3 or radius <= 0:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        d0, d1 = a - b, c - b
        r = min(radius, d0.length * 0.45, d1.length * 0.45)
        p0 = b + d0.normalized() * r
        p1 = b + d1.normalized() * r
        k = 2 if LO() else steps
        for j in range(k + 1):
            t = j / k
            out.append(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t**2)
    out.append(pts[-1])
    return out


def _sweep(n, material, points, section, bend, caps=True):
    """section: list of (u, v) offsets. Parallel-transport sweep."""
    path = fillet_path(points, bend)
    path = [p for i, p in enumerate(path) if i == 0 or (p - path[i - 1]).length > 1e-4]
    tangents = []
    for i in range(len(path)):
        t = Vector((0, 0, 0))
        if i > 0:
            t += (path[i] - path[i - 1]).normalized()
        if i < len(path) - 1:
            t += (path[i + 1] - path[i]).normalized()
        tangents.append(t.normalized())
    u, v = _frame(tangents[0])
    rings = []
    prev = tangents[0]
    for p, t in zip(path, tangents):
        q = prev.rotation_difference(t)
        u = q @ u
        v = q @ v
        prev = t
        rings.append([p + u * a + v * b for a, b in section])
    _rings(n, material, rings, caps, caps)


def pipe(n, material, points, r, seg=7, bend=0.25, caps=True, micro=False):
    """Round pipe or cable through points with bent corners."""
    if micro and LO():
        return
    s = max(5, seg // 2 + 2) if LO() else seg
    sec = [(math.cos(2 * math.pi * i / s) * r, math.sin(2 * math.pi * i / s) * r) for i in range(s)]
    _sweep(n, material, points, sec, bend, caps)


def duct(n, material, points, w, h, bend=0.3, caps=True, micro=False):
    """Rectangular duct. w is measured horizontally, h the other way."""
    if micro and LO():
        return
    sec = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    _sweep(n, material, points, sec, bend, caps)


def rect_loft(n, material, c0, s0, c1, s1, axis="y", bevel=0.012, micro=False):
    """Frustum between two rectangles (transition duct, pyramidal hood).

    axis 'y': rectangles lie in x-z, sizes are (sx, sz). axis 'z': x-y (sx, sy).
    axis 'x': z-y (sz, sy).
    """
    if micro and LO():
        return
    iu, iv = {"y": (0, 2), "z": (0, 1), "x": (2, 1)}[axis]

    def rect(c, s):
        out = []
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = Vector(c)
            p[iu] += a * s[0] / 2
            p[iv] += b * s[1] / 2
            out.append(p)
        return out

    _rings(n, material, [rect(c0, s0), rect(c1, s1)], bevel=bevel)


def prism(n, material, pts, width, plane="zy", at=0.0, bevel=None, micro=False):
    """Extrude a 2D outline. plane 'zy': pts are (z, y), extruded along x about x=at.
    plane 'xy': (x, y) along z about z=at. plane 'xz': (x, z) along y about y=at."""
    if micro and LO():
        return

    def p3(a, b, o):
        return {"zy": (o, b, a), "xy": (a, b, o), "xz": (a, o, b)}[plane]

    r0 = [Vector(p3(a, b, at - width / 2)) for a, b in pts]
    r1 = [Vector(p3(a, b, at + width / 2)) for a, b in pts]
    if bevel is None:
        bevel = 0.0 if (width < 0.05 or LO()) else min(0.012, width * 0.1)
    _rings(n, material, [r0, r1], bevel=bevel)


def ibeam(n, material, p0, p1, depth=0.3, flange_w=0.16, tw=0.016, tf=0.025, micro=False):
    """Real I section from p0 to p1. Web is vertical (or along z for columns)."""
    if micro and LO():
        return
    p0, p1 = Vector(p0), Vector(p1)
    a, b, t, w = flange_w / 2, depth / 2, tf, tw / 2
    sec = [
        (-a, -b), (a, -b), (a, -b + t), (w, -b + t), (w, b - t), (a, b - t),
        (a, b), (-a, b), (-a, b - t), (-w, b - t), (-w, -b + t), (-a, -b + t),
    ]  # fmt: skip
    d = (p1 - p0).normalized()
    u, v = _frame(d)
    _rings(n, material, [[p + u * x + v * y for x, y in sec] for p in (p0, p1)])


def channel(n, material, p0, p1, depth=0.2, flange_w=0.08, t=0.012, micro=False):
    if micro and LO():
        return
    p0, p1 = Vector(p0), Vector(p1)
    a, b = flange_w / 2, depth / 2
    sec = [(-a, -b), (a, -b), (a, -b + t), (-a + t, -b + t), (-a + t, b - t), (a, b - t), (a, b), (-a, b)]
    d = (p1 - p0).normalized()
    u, v = _frame(d)
    _rings(n, material, [[p + u * x + v * y for x, y in sec] for p in (p0, p1)])


# ------------------------------------------------------------------ assemblies
_FACES = {"+x": ((0, 0, -1), (1, 0, 0)), "-x": ((0, 0, 1), (-1, 0, 0)), "+z": ((1, 0, 0), (0, 0, 1)), "-z": ((-1, 0, 0), (0, 0, -1))}


class Face:
    """Local frame on a vertical wall: u right, v up, w outward."""

    def __init__(self, n, c, normal):
        self.n = n
        self.c = Vector(c)
        u, w = _FACES[normal]
        self.u, self.w = Vector(u), Vector(w)

    def p(self, u, v, w=0.0):
        return self.c + self.u * u + Vector((0, 1, 0)) * v + self.w * w

    def size(self, su, sv, sw):
        return (su, sv, sw) if abs(self.u.x) > 0.5 else (sw, sv, su)

    def box(self, material, u, v, w, su, sv, sw, **kw):
        box(self.n, material, self.p(u, v, w), self.size(su, sv, sw), **kw)


def louvres(n, c, normal, w, h, pitch=0.12, frame="graphite", blade="louver", depth=0.07):
    """Framed louvre bank centred at c on a wall face with outward normal."""
    f = Face(n, c, normal)
    t = 0.05
    for u, v, su, sv in ((0, h / 2 - t / 2, w, t), (0, -h / 2 + t / 2, w, t), (-w / 2 + t / 2, 0, t, h - 2 * t), (w / 2 - t / 2, 0, t, h - 2 * t)):
        f.box(frame, u, v, depth / 2, su, sv, depth, bevel=0)
    f.box("rubber", 0, 0, 0.006, w - 2 * t, h - 2 * t, 0.012, bevel=0)
    if LO():
        pitch *= 2.4
    k = max(2, int((h - 2 * t) / (pitch * 1.3)))
    step = (h - 2 * t) / k
    tilt = math.radians(38)
    for i in range(k):
        v = -h / 2 + t + step * (i + 0.5)
        p = f.p(0, v, depth * 0.52)
        rot = [0, 0, 0]
        if abs(f.w.z) > 0.5:
            rot[0] = tilt * f.w.z
        else:
            rot[2] = -tilt * f.w.x
        box(n, blade, p, f.size(w - 2 * t, 0.012, min(step * 1.05, depth * 0.9 / math.sin(tilt))), bevel=0, rot=rot)


def door(n, c, normal, w, h, panel="blue", trim="navy", handle_side=1, window=False, vent=False):
    """Access door with frame, hinges and latch handle. c = centre of the door on the wall."""
    f = Face(n, c, normal)
    t = 0.07
    for u, v, su, sv in ((0, h / 2 + t / 2, w + 2 * t, t), (0, -h / 2 - t / 2, w + 2 * t, t), (-w / 2 - t / 2, 0, t, h), (w / 2 + t / 2, 0, t, h)):
        f.box(trim, u, v, 0.03, su, sv, 0.06, bevel=0)
    f.box("graphite", 0, 0, 0.004, w, h, 0.008, bevel=0)  # shadow gap
    f.box(panel, 0, 0, 0.022, w - 0.03, h - 0.03, 0.044, bevel=0.01)
    hs = -handle_side
    for v in (-h * 0.34, 0, h * 0.34):
        f.box("steel_brushed", hs * (w / 2 + 0.005), v, 0.065, 0.04, 0.16, 0.035, bevel=0, micro=True)
    f.box("graphite", handle_side * (w / 2 - 0.12), 0, 0.066, 0.05, 0.24, 0.04, micro=True)
    f.box("steel_brushed", handle_side * (w / 2 - 0.17), 0.05, 0.085, 0.16, 0.035, 0.025, micro=True)
    if window:
        f.box("graphite", 0, h * 0.22, 0.05, w * 0.42, h * 0.2, 0.014, micro=True)
        f.box("glass", 0, h * 0.22, 0.058, w * 0.36, h * 0.17, 0.012, micro=True)
    if vent:
        louvres(n, f.p(0, -h * 0.24, 0.044), normal, w * 0.62, h * 0.24, 0.08, depth=0.03)


def seam(n, c, normal, length, vertical=True, material="navy", w=0.035):
    """Thin raised panel joint on a wall."""
    f = Face(n, c, normal)
    f.box(material, 0, 0, 0.008, w if vertical else length, length if vertical else w, 0.016, bevel=0, micro=True)


def bolts(n, points, axis="y", r=0.022, h=0.035, material="steel_brushed"):
    for p in points:
        cyl(n, material, p, r, h, axis=axis, seg=6, micro=True)


def handrail(n, points, height=1.1, spacing=1.2, r=0.019, material="gold", toe=True, mid=True):
    """Handrail with posts, mid rail and toe board along floor points."""
    pts = [Vector(p) for p in points]
    for a, b in zip(pts[:-1], pts[1:]):
        d = b - a
        if d.length < 0.05:
            continue
        k = max(1, int(math.ceil(d.length / spacing)))
        for i in range(k + 1):
            q = a + d * (i / k)
            rod(n, material, q, q + Vector((0, height, 0)), r, seg=4)
        up = Vector((0, height, 0))
        rod(n, material, a + up, b + up, r * 1.02, seg=4)
        if mid:
            rod(n, material, a + up * 0.52, b + up * 0.52, r * 0.94, seg=4, micro=True)
        if toe:
            flat = Vector((d.x, 0, d.z))
            if flat.length > 0.05 and abs(d.y) < 0.05:
                yaw = math.atan2(-d.z, d.x)
                box(n, "graphite", (a + b) / 2 + Vector((0, 0.07, 0)), (flat.length, 0.11, 0.012), bevel=0, rot=(0, yaw, 0), micro=True)


def grating(n, x0, x1, z0, z1, y, material="steel_brushed", frame="graphite", pitch=0.11):
    """Open grating platform with channel frame. y = walking surface."""
    for z in (z0 + 0.035, z1 - 0.035):
        box(n, frame, ((x0 + x1) / 2, y - 0.06, z), (x1 - x0, 0.12, 0.07))
    for x in (x0 + 0.035, x1 - 0.035):
        box(n, frame, (x, y - 0.06, (z0 + z1) / 2), (0.07, 0.12, z1 - z0 - 0.14))
    along_z = (z1 - z0) >= (x1 - x0)
    if LO():
        box(n, material, ((x0 + x1) / 2, y - 0.015, (z0 + z1) / 2), (x1 - x0 - 0.14, 0.03, z1 - z0 - 0.14), bevel=0)
        return
    lo_, hi_ = (z0, z1) if along_z else (x0, x1)
    k = max(1, int((hi_ - lo_ - 0.14) / pitch))
    for i in range(k):
        t = lo_ + 0.07 + (hi_ - lo_ - 0.14) * (i + 0.5) / k
        if along_z:
            box(n, material, ((x0 + x1) / 2, y - 0.015, t), (x1 - x0 - 0.14, 0.03, pitch * 0.55), bevel=0)
        else:
            box(n, material, (t, y - 0.015, (z0 + z1) / 2), (pitch * 0.55, 0.03, z1 - z0 - 0.14), bevel=0)


def stairs(n, p0, p1, width=0.9, rails=True, material="steel_brushed"):
    """Open-tread stair from foot p0 (floor) to head p1 (platform level)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    run = Vector((d.x, 0, d.z))
    k = max(2, int(round(d.y / 0.2)))
    fwd = run.normalized()
    side = Vector((-fwd.z, 0, fwd.x))
    yaw = math.atan2(-fwd.z, fwd.x)
    for i in range(1, k + 1):
        q = p0 + d * (i / k) - fwd * (run.length / k / 2)
        q.y = p0.y + d.y * i / k - 0.02
        box(n, material, q, (run.length / k * 0.95, 0.035, width - 0.08), bevel=0, rot=(0, yaw, 0))
    for s in (-1, 1):
        o = side * (s * (width / 2 - 0.02))
        duct(n, "graphite", [p0 + o + Vector((0, 0.02, 0)), p1 + o - Vector((0, 0.08, 0))], 0.04, 0.2, bend=0)
        if rails:
            handrail(n, [p0 + o, p1 + o], height=1.0, spacing=1.4, toe=False)


def ladder(n, base, height, normal="+x", width=0.45, material="steel_brushed"):
    """Vertical ladder standing off a wall; base is the foot centre on the wall."""
    f = Face(n, base, normal)
    for s in (-1, 1):
        rod(n, material, f.p(s * width / 2, 0, 0.16), f.p(s * width / 2, height, 0.16), 0.022, seg=6)
        for v in (0.3, height - 0.3):
            rod(n, material, f.p(s * width / 2, v, 0.0), f.p(s * width / 2, v, 0.16), 0.016, seg=6, micro=True)
    for i in range(1, int(height / 0.3)):
        rod(n, material, f.p(-width / 2, i * 0.3, 0.16), f.p(width / 2, i * 0.3, 0.16), 0.013, seg=5, micro=True)


def merge(dst, src, turn=False, offset=(0, 0, 0), only=None):
    """Append the geometry of node src to node dst. turn = 180 degrees about y."""
    base = len(dst.verts)
    off = V(offset)
    for v in src.verts:
        dst.verts.append((Vector((-v.x, -v.y, v.z)) if turn else v.copy()) + off)
    for f, m in zip(src.faces, src.mats):
        dst.faces.append([base + i for i in f])
        dst.mats.append(only or m)


def recolor(n, mapping):
    n.mats = [mapping.get(m, m) for m in n.mats]


def band(n, y, src, dst, y0=0.0):
    """Split faces of material src at height y and give the part between y0 and y
    the material dst: a painted lower band with no overlapping geometry."""
    bm = bmesh.new()
    names = []
    vs = [bm.verts.new(v) for v in n.verts]
    for f, m in zip(n.faces, n.mats):
        if m not in names:
            names.append(m)
        try:
            face = bm.faces.new([vs[i] for i in f])
        except ValueError:  # duplicate face
            continue
        face.material_index = names.index(m)
    if src not in names:
        bm.free()
        return
    if dst not in names:
        names.append(dst)
    si, di = names.index(src), names.index(dst)
    for h in (y0, y):
        faces = [f for f in bm.faces if f.material_index == si]
        geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, h), plane_no=(0, 0, 1))
    for f in bm.faces:
        if f.material_index == si and y0 < f.calc_center_median().z < y:
            f.material_index = di
    bm.verts.index_update()
    n.verts = [v.co.copy() for v in bm.verts]
    n.faces = [[v.index for v in f.verts] for f in bm.faces]
    n.mats = [names[f.material_index] for f in bm.faces]
    bm.free()


def check_package(a, name, width_ft, length_ft, beacon, extra=()):
    """Footprint, grade and beacon clearance. Raises on failure."""
    lo, hi = _bounds(a)
    fails = list(extra)
    w, l = width_ft * 0.3048, length_ft * 0.3048
    far = max((_G(v) for n in a.nodes.values() for v in n.verts), key=lambda g: max(abs(g[0]) - w / 2, abs(g[2]) - l / 2))
    print(f"ASSET {name}: farthest point {[round(c, 3) for c in far]}")
    if lo[0] < -w / 2 - 0.005 or hi[0] > w / 2 + 0.005:
        fails.append(f"width {lo[0]:.3f}..{hi[0]:.3f} outside {w:.3f}")
    if lo[2] < -l / 2 - 0.005 or hi[2] > l / 2 + 0.005:
        fails.append(f"length {lo[2]:.3f}..{hi[2]:.3f} outside {l:.3f}")
    if lo[1] < -0.001 or lo[1] > 0.005:
        fails.append(f"lowest point {lo[1]:.4f}")
    # the page's beacon is 4.5 x 2.2 x 9 ft
    half = (0.69, 0.34, 1.38)
    for node in a.nodes.values():
        for f in node.faces:
            g = [_G(node.verts[i]) for i in f]
            if all(max(p[k] for p in g) > beacon[k] - half[k] and min(p[k] for p in g) < beacon[k] + half[k] for k in range(3)):
                fails.append(f"beacon at {beacon} intersects geometry")
                break
    if fails:
        for f in fails:
            print(f"Error: {name} check failed: {f}")
        raise SystemExit(1)


# ------------------------------------------------------------------ build chain
def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        sc.cycles.device = "GPU"
    except Exception as e:  # CPU fallback keeps the build reproducible elsewhere
        print("GPU unavailable:", e)
    sc.world = bpy.data.worlds.new("w")


def cull_down_faces(node):
    """Delete flat faces that point straight down. Only for nodes that are never
    seen from below (the camera is always above the model) nor tipped over."""
    faces, mats = [], []
    for f, m in zip(node.faces, node.mats):
        p = [node.verts[i] for i in f]
        nrm = Vector((0, 0, 0))
        for i in range(len(p)):
            nrm += p[i].cross(p[(i + 1) % len(p)])
        if nrm.length > 1e-9 and nrm.z / nrm.length < -0.999:
            continue
        faces.append(f)
        mats.append(m)
    node.faces, node.mats = faces, mats


def realise(asset):
    """Create Blender objects: empty <node> at its pivot with child mesh <node>_mesh."""
    objs = {}
    col = bpy.context.scene.collection
    for n in asset.nodes.values():
        empty = bpy.data.objects.new(n.name, None)
        empty.location = V(n.pivot)
        empty.empty_display_size = 0.3
        col.objects.link(empty)
        if not n.faces:
            continue
        me = bpy.data.meshes.new(n.name + "_mesh")
        piv = V(n.pivot)
        me.from_pydata([v - piv for v in n.verts], [], n.faces)
        names = sorted(set(n.mats))
        for name in names:
            me.materials.append(mat(name))
        index = {name: i for i, name in enumerate(names)}
        me.polygons.foreach_set("material_index", [index[m] for m in n.mats])
        me.polygons.foreach_set("use_smooth", [True] * len(n.faces))
        me.set_sharp_from_angle(angle=math.radians(50))
        me.update()
        ob = bpy.data.objects.new(n.name + "_mesh", me)
        col.objects.link(ob)
        ob.parent = empty
        mod = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        mod.mode = "FACE_AREA"
        mod.weight = 100
        objs[n.name] = ob
    for n in asset.nodes.values():
        if n.parent:
            child, parent = col.objects[n.name], col.objects[n.parent]
            child.parent = parent
            child.location = V(n.pivot) - V(asset.nodes[n.parent].pivot)
    bpy.context.view_layer.update()
    return objs


def _select(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def unwrap(objs, size):
    obs = list(objs.values())
    for o in obs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
    _select(obs)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.uv.smart_project(angle_limit=math.radians(75), island_margin=0.0, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin_method="FRACTION", margin=1.2 / size, rotate=True, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def wrap_uv(asset, objs):
    """Second UV set: wrap faces into the wrap image (see wrap_layout)."""
    for name, o in objs.items():
        me = o.data
        layer = me.uv_layers.new(name="wrap", do_init=False)
        slots = [m.name for m in me.materials]
        piv = V(asset.nodes[name].pivot)
        for poly in me.polygons:
            if slots[poly.material_index] != "wrap":
                for i in poly.loop_indices:
                    layer.data[i].uv = (0.0, 0.0)
                continue
            view, pin = wrap_layout.view_for(asset.name, _G(poly.center + piv), _G(poly.normal))
            for i in poly.loop_indices:
                p = _G(me.vertices[me.loops[i].vertex_index].co + piv)
                u, v = wrap_layout.uv(asset.name, view, pin, p)
                layer.data[i].uv = (u, 1 - v)  # the exporter flips back to glTF's v down
        me.uv_layers.active_index = 0


def _plane(x0, x1, z0, z1, y, name):
    me = bpy.data.meshes.new(name)
    co = [V((x0, y, z1)), V((x1, y, z1)), V((x1, y, z0)), V((x0, y, z0))]
    me.from_pydata(co, [], [[0, 1, 2, 3]])
    uv = me.uv_layers.new(name="UVMap")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    me.materials.append(bpy.data.materials.new(name))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _bounds(asset):
    lo = [1e9] * 3
    hi = [-1e9] * 3
    for n in asset.nodes.values():
        for v in n.verts:
            g = _G(v)
            for i in range(3):
                lo[i] = min(lo[i], g[i])
                hi[i] = max(hi[i], g[i])
    return [round(v, 3) for v in lo], [round(v, 3) for v in hi]


def _bake_image(objs, img, samples, distance):
    for o in objs:
        for m in o.data.materials:
            m.use_nodes = True
            nt = m.node_tree
            node = nt.nodes.get("ao_target") or nt.nodes.new("ShaderNodeTexImage")
            node.name = "ao_target"
            node.image = img
            nt.nodes.active = node
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.cycles.seed = 1
    sc.world.light_settings.distance = distance
    _select(objs)
    bpy.ops.object.bake(type="AO", margin=3, margin_type="EXTEND", use_clear=False)


def _denoise(img):
    """3x3 gaussian on the AO atlas: removes sampling speckle, compresses better."""
    import numpy as np

    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    a = px.reshape(h, w, 4)
    for axis in (0, 1):
        a = 0.5 * a + 0.25 * (np.roll(a, 1, axis) + np.roll(a, -1, axis))
    img.pixels.foreach_set(a.astype(np.float32).ravel())


def _save_webp(img, path, quality=62):
    img.filepath_raw = path
    img.file_format = "WEBP"
    img.save(quality=quality)


def bake_ao(asset, objs, size, path, samples=160, isolate=False):
    """isolate=True: nodes are independent prototypes sharing an origin, so
    each one is baked with every other node hidden."""
    removable = [o for k, o in objs.items() if asset.nodes[k].removable]
    static = [o for k, o in objs.items() if not asset.nodes[k].removable]
    lo, hi = _bounds(asset)
    ground = _plane(lo[0] - 8, hi[0] + 8, lo[2] - 8, hi[2] + 8, min(0.0, lo[1]) - 0.002, "ao_ground")
    img = bpy.data.images.new("ao", size, size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = (1, 1, 1, 1)
    if isolate:
        for o in objs.values():
            for other in objs.values():
                other.hide_render = other is not o
            _bake_image([o], img, samples, 2.5)
        for o in objs.values():
            o.hide_render = False
        static, removable = [], []
    if static:
        for o in removable:
            o.hide_render = True
        _bake_image(static, img, samples, 2.5)
        for o in removable:
            o.hide_render = False
    # shells are baked with everything present; other moving nodes are baked with
    # shells hidden so a lifted panel leaves no shadow on them
    shells = [o for o in removable if o.parent.name.endswith("_shell")]
    movers = [o for o in removable if o not in shells]
    if shells:
        _bake_image(shells, img, samples, 2.5)
    if movers:
        for o in shells:
            o.hide_render = True
        _bake_image(movers, img, samples, 2.5)
        for o in shells:
            o.hide_render = False
    _denoise(img)
    _save_webp(img, path)
    bpy.data.objects.remove(ground)


def bake_contact(asset, objs, path, samples=192, pad=2.0, only=None):
    """only: node name, to bake the shadow of one prototype node."""
    if only:
        sub = Asset(asset.name)
        sub.nodes = {only: asset.nodes[only]}
        asset = sub
        for k, o in objs.items():
            o.hide_render = k != only
    lo, hi = _bounds(asset)
    x0, x1, z0, z1 = lo[0] - pad, hi[0] + pad, lo[2] - pad, hi[2] + pad
    w, d = x1 - x0, z1 - z0
    scale = 512 / max(w, d)
    W = max(64, int(round(w * scale / 4)) * 4)
    H = max(64, int(round(d * scale / 4)) * 4)
    plane = _plane(x0, x1, z0, z1, 0.0, "contact_plane")
    img = bpy.data.images.new("contact", W, H, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = (1, 1, 1, 1)
    _bake_image([plane], img, samples, 3.5)
    _denoise(img)
    _save_webp(img, path, 80)
    bpy.data.objects.remove(plane)
    for o in objs.values():
        o.hide_render = False
    # image top row is -z, image left column is -x
    return {"x0": round(x0, 3), "x1": round(x1, 3), "z0": round(z0, 3), "z1": round(z1, 3), "width": W, "height": H}


def export_glb(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs.values():
        o.select_set(True)
    for o in bpy.context.scene.collection.objects:
        if o.type == "EMPTY":
            o.select_set(True)
    for o in objs.values():
        for m in o.data.materials:
            node = m.node_tree.nodes.get("ao_target")
            if node:
                m.node_tree.nodes.remove(node)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_animations=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
    )


def parse_args(argv=None):
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--raw", default=os.environ.get("GL_RAW"), help="raw output directory")
    p.add_argument("--only", help="asset name")
    p.add_argument("--no-bake", action="store_true")
    p.add_argument("--no-lo", action="store_true")
    p.add_argument("--samples", type=int, default=160)
    p.add_argument("--blend", help="also save editable .blend files to this directory")
    if argv is None:
        argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    return p.parse_args(argv)


def main(assets):
    """assets: {name: dict(fn=callable(Asset), ao=1024, lo=True, contact=True,
    isolate=False, contact_nodes=None)}

    isolate: nodes are independent prototypes (all at the origin); bake AO per node.
    node_info: {node: dict} of runtime facts copied into manifest.json.
    cull_down: node names whose downward faces are deleted.
    contact_nodes: list of nodes each getting its own contact shadow; the first
    is <name>_contact.webp, the rest <name>_contact_<node>.webp."""
    args = parse_args()
    if not args.raw:
        sys.exit("run through build_assets.mjs (or pass -- --raw DIR)")
    args.raw = os.path.abspath(args.raw)  # image saves need absolute paths
    os.makedirs(args.raw, exist_ok=True)
    for name, spec in assets.items():
        if args.only and args.only != name:
            continue
        for lo in (False, True):
            if lo and (args.no_lo or not spec.get("lo", True)):
                continue
            reset()
            _STATE["lo"] = lo
            out = name + ("_lo" if lo else "")
            a = Asset(name)
            spec["fn"](a)
            if "check" in spec:
                spec["check"](a)
            for key in spec.get("cull_down", ()):
                if key in a.nodes:
                    cull_down_faces(a.nodes[key])
            objs = realise(a)
            tris = {k: n.tris() for k, n in a.nodes.items()}
            bb = _bounds(a)
            meta = {
                "name": out,
                "nodes": {k: {"pivot": list(n.pivot), "triangles": tris[k]} for k, n in a.nodes.items()},
                "triangles": sum(tris.values()),
                "extents": {"min": bb[0], "max": bb[1]},
            }
            size = spec.get("ao", 1024) // (spec.get("lo_ao_divisor", 2) if lo else 1)
            for key, info in spec.get("node_info", {}).items():
                if key in meta["nodes"]:
                    meta["nodes"][key].update(info)
            unwrap(objs, size)
            if name in wrap_layout.LAYOUT:
                wrap_uv(a, objs)
                w, h = wrap_layout.LAYOUT[name]["size"]
                meta["wrap"] = {"file": out + "_wrap.webp", "width": w // (2 if lo else 1), "height": h // (2 if lo else 1)}
            if not args.no_bake:
                bake_ao(a, objs, size, os.path.join(args.raw, out + "_ao.webp"), 128 if lo else args.samples, spec.get("isolate", False))
                meta["ao"] = {"file": out + "_ao.webp", "size": size}
                if spec.get("contact", True) and not lo:
                    per = spec.get("contact_nodes")
                    for i, only in enumerate(per or [None]):
                        fname = f"{name}_contact.webp" if i == 0 else f"{name}_contact_{only}.webp"
                        c = bake_contact(a, objs, os.path.join(args.raw, fname), only=only)
                        c["file"] = fname
                        if only:
                            c["node"] = only
                        meta["contact" if i == 0 else f"contact_{only}"] = c
            if args.blend and not lo:
                os.makedirs(args.blend, exist_ok=True)
                bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(args.blend, out + ".blend")), compress=True)
            export_glb(objs, os.path.join(args.raw, out + ".glb"))
            with open(os.path.join(args.raw, out + ".meta.json"), "w") as fh:
                json.dump(meta, fh, indent=1)
            print(f"ASSET {out}: {meta['triangles']} tris, extents {bb}")
    _STATE["lo"] = False

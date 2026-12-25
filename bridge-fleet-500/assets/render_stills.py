"""Cycles stills of the fleet: home yard, three-project plan, one unit of each
size. Not part of any runtime path.

    blender --background --factory-startup --python-exit-code 1 \
        --python bridge-fleet-500/assets/render_stills.py -- [--only NAME] [--samples N] [--scale S]

Geometry comes straight from the asset scripts and is instanced; positions come
from the page itself through positions.mjs.
"""

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector

import lib
import m35
import pad_tile
import smt130
import smt60
import switchyard
import wrap_layout

FT = 0.3048
PAGE = "#eef0f2"
SPECS = {**m35.ASSETS, **smt130.ASSETS, **smt60.ASSETS, **switchyard.ASSETS, **pad_tile.ASSETS}


def rgb(h):
    return tuple(lib._lin(int(h[i : i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)


def studio(samples, size=(2560, 1440), fade=(60.0, 260.0), centre=(0, 0)):
    """Light studio: soft sun, pale sky, a ground that fades into the page grey."""
    lib.reset()
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPTIX" if sc.cycles.device == "GPU" else "OPENIMAGEDENOISE"
    except TypeError:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"

    w = sc.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    mix = nt.nodes.new("ShaderNodeMixShader")
    path = nt.nodes.new("ShaderNodeLightPath")
    sky = nt.nodes.new("ShaderNodeBackground")
    sky.inputs["Color"].default_value = (0.82, 0.87, 0.95, 1)
    sky.inputs["Strength"].default_value = 0.66
    back = nt.nodes.new("ShaderNodeBackground")
    back.inputs["Color"].default_value = rgb(PAGE)
    nt.links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(sky.outputs[0], mix.inputs[1])
    nt.links.new(back.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])

    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 2.25, math.radians(12), (1.0, 0.965, 0.92)
    o = bpy.data.objects.new("sun", sun)
    sc.collection.objects.link(o)
    o.rotation_euler = lib.V((0.75, 0.9, 0.35)).to_track_quat("Z", "Y").to_euler()

    # ground: studio grey that turns into the exact page colour with distance
    me = bpy.data.meshes.new("ground")
    g = 3000
    me.from_pydata([(-g, -g, -0.16), (g, -g, -0.16), (g, g, -0.16), (-g, g, -0.16)], [], [[0, 1, 2, 3]])
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgb("#e7e8e9")
    bsdf.inputs["Roughness"].default_value = 0.9
    out = nt.nodes["Material Output"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sub = nt.nodes.new("ShaderNodeVectorMath")
    sub.operation = "DISTANCE"
    sub.inputs[1].default_value = lib.V((centre[0], -0.16, centre[1]))
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.interpolation_type = "SMOOTHSTEP"
    rng.inputs["From Min"].default_value, rng.inputs["From Max"].default_value = fade
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = rgb(PAGE)
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(geo.outputs["Position"], sub.inputs[0])
    nt.links.new(sub.outputs["Value"], rng.inputs["Value"])
    nt.links.new(rng.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(bsdf.outputs[0], mix.inputs[1])
    nt.links.new(emit.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    me.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new("ground", me))
    return sc


_PROTOS = {}
_WRAPS = []


def wraps_dir():
    """Scratch folder for the wrap images, made on first use; main() removes it."""
    if not _WRAPS:
        _WRAPS.append(tempfile.mkdtemp(prefix="bf500-wraps-"))
    return _WRAPS[0]


def apply_wrap(name, a, objs):
    """UV1 and the wrap artwork on the faces marked `wrap`."""
    folder = wraps_dir()
    path = os.path.join(folder, name + "_wrap.webp")
    if not os.path.exists(path):  # drawn by system Python, which has Pillow
        subprocess.run([os.environ.get("PYTHON", "python"), os.path.join(HERE, "wrap_art.py"), "--raw", folder, name], check=True)
    lib.wrap_uv(a, objs)
    m = lib.mat("wrap").copy()
    nt = m.node_tree
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "wrap"
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path, check_existing=True)
    tex.extension = "EXTEND"
    nt.links.new(uv.outputs["UV"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    for o in objs.values():
        for i, slot in enumerate(o.data.materials):
            if slot.name == "wrap":
                o.data.materials[i] = m



def proto(name):
    """The mesh of one asset, built once and shared by every instance."""
    if name not in _PROTOS:
        spec = SPECS[name]
        a = lib.Asset(name)
        spec["fn"](a)
        for key in spec.get("cull_down", ()):
            if key in a.nodes:
                lib.cull_down_faces(a.nodes[key])
        objs = lib.realise(a)
        if name in wrap_layout.LAYOUT:
            apply_wrap(name, a, objs)
        ob = objs[name]
        col = bpy.context.scene.collection
        col.objects.unlink(ob.parent)
        col.objects.unlink(ob)
        ob.parent = None
        _PROTOS[name] = (ob, lib._bounds(a))
    return _PROTOS[name]


def place(name, x, z, scale=(1, 1, 1), y=0.0):
    ob, _ = proto(name)
    o = ob.copy()  # shares the mesh
    o.location = lib.V((x, y, z))
    o.scale = (scale[0], scale[2], scale[1])
    bpy.context.scene.collection.objects.link(o)
    return o


def corners(name, x, z):
    lo, hi = proto(name)[1]
    return [Vector((x + px, py, z + pz)) for px in (lo[0], hi[0]) for py in (lo[1], hi[1]) for pz in (lo[2], hi[2])]


def camera(points, direction, vfov=30.0, margin=1.04):
    """Look along -direction and frame the points (glTF space) tightly."""
    sc = bpy.context.scene
    aspect = sc.render.resolution_x / sc.render.resolution_y
    back = Vector(direction).normalized()
    right = Vector((0, 1, 0)).cross(back).normalized()
    up = back.cross(right)
    tv = math.tan(math.radians(vfov) / 2) / margin
    th = tv * aspect
    # smallest distance with all points inside, choosing the best sideways shift
    r = [(p.dot(right), p.dot(up), p.dot(back)) for p in points]
    xmax = max(x + th * d for x, _, d in r)
    xmin = min(x - th * d for x, _, d in r)
    ymax = max(y + tv * d for _, y, d in r)
    ymin = min(y - tv * d for _, y, d in r)
    dist = max((xmax - xmin) / (2 * th), (ymax - ymin) / (2 * tv))
    pos = right * ((xmax + xmin) / 2) + up * ((ymax + ymin) / 2) + back * dist
    cam = bpy.data.cameras.new("cam")
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = math.radians(vfov)
    cam.clip_start, cam.clip_end = 1.0, 8000
    o = bpy.data.objects.new("cam", cam)
    o.location = lib.V(pos)
    o.rotation_euler = lib.V(back).to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(o)
    sc.camera = o


def line(points, color, radius, emit=0.0):
    n = lib.Node("line", (0, 0, 0), False, None)
    for a, b in zip(points[:-1], points[1:]):
        lib.rod(n, "gold", a, b, radius, seg=8)
    me = bpy.data.meshes.new("line")
    me.from_pydata(n.verts, [], n.faces)
    m = bpy.data.materials.new("line")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgb(color)
    bsdf.inputs["Roughness"].default_value = 0.5
    bsdf.inputs["Emission Color"].default_value = rgb(color)
    bsdf.inputs["Emission Strength"].default_value = emit
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("line", me))


def outline(rect, color, radius):
    x0, x1, z0, z1 = (rect[k] * FT for k in ("x0", "x1", "z0", "z1"))
    line([(x0, 0.05, z0), (x1, 0.05, z0), (x1, 0.05, z1), (x0, 0.05, z1), (x0, 0.05, z0)], color, radius)


def fleet(page):
    pts = []
    for u in page["units"]:
        x, z = u["x"] * FT, u["z"] * FT
        place(u["type"], x, z)
        pts += corners(u["type"], x, z)
    return pts


def home_yard(page, samples, size):
    r = page["yardRect"]
    studio(samples, size, fade=(75, 190))
    _PROTOS.clear()
    pts = fleet(page["home"])
    outline(r, "#8f99a6", 0.18)
    camera(pts, (0.5, 0.62, 0.72), margin=1.02)


def three_projects(page, samples, size):
    plan = page["three"]
    rects = [p["rect"] for p in plan["pads"]]
    cx = (min(r["x0"] for r in rects) + max(r["x1"] for r in rects)) / 2 * FT
    cz = (min(r["z0"] for r in rects) + max(r["z1"] for r in rects)) / 2 * FT
    studio(samples, size, fade=(170, 420), centre=(cx, cz))
    _PROTOS.clear()
    pts = fleet(plan)
    for p in plan["pads"]:
        r = p["rect"]
        x0, x1, z0, z1 = (r[k] * FT for k in ("x0", "x1", "z0", "z1"))
        nx, nz = max(1, round((x1 - x0) / 6.096)), max(1, round((z1 - z0) / 6.096))
        sx, sz = (x1 - x0) / nx, (z1 - z0) / nz
        for i in range(nx):
            for k in range(nz):
                place("pad_tile", x0 + (i + 0.5) * sx, z0 + (k + 0.5) * sz, (sx / 6.096, 1, sz / 6.096), y=-0.004)
        outline(r, p["color"], 0.28)
        yx, yz = p["yard"]["x"] * FT, p["yard"]["z"] * FT
        place("switchyard", yx, yz)
        pts += corners("switchyard", yx, yz)
        pts += [Vector((x, 0, z)) for x in (x0, x1) for z in (z0, z1)]
        edge = p["edgeZ"] * FT
        for u in p["units"]:
            ux, uz = plan["units"][u]["x"] * FT, plan["units"][u]["z"] * FT
            line([(ux, 0.12, uz), (ux, 0.12, edge), (yx, 0.12, edge), (yx, 0.12, yz)], "#fdb918", 0.16, emit=0.25)
    camera(pts, (0.5, 0.62, 0.72), margin=1.02)


def three_sizes(page, samples, size):
    studio(samples, size, fade=(30, 95))
    _PROTOS.clear()
    pts = []
    # biggest at the back left, smallest at the front right
    for name, x, z in (("m35", -10.5, 0.0), ("smt130", 3.4, 2.0), ("smt60", 12.6, 5.0)):
        place(name, x, z)
        pts += corners(name, x, z)
    camera(pts, (0.66, 0.42, 0.62), vfov=24, margin=1.03)


STILLS = {"home-yard": home_yard, "three-projects": three_projects, "three-sizes": three_sizes}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--out", default=os.path.join(HERE, "..", "renders"))
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    r = subprocess.run(["node", os.path.join(HERE, "positions.mjs")], capture_output=True, text=True, check=True)
    page = json.loads(r.stdout)
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    size = (round(2560 * args.scale), round(1440 * args.scale))
    try:
        for name, fn in STILLS.items():
            if args.only and args.only != name:
                continue
            fn(page, args.samples, size)
            bpy.context.scene.render.filepath = os.path.join(out, name + ".png")
            bpy.ops.render.render(write_still=True)
            print("ASSET still", bpy.context.scene.render.filepath)
    finally:
        if _WRAPS:
            shutil.rmtree(_WRAPS.pop(), ignore_errors=True)


if __name__ == "__main__":
    main()

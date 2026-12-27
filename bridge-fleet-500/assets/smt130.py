"""Solar SMT130 class set, 16 MW, in its operating state: one static node.

Shape, exhaust, stairs and wrap follow the pictured unit (see ../SOURCES.md);
dimensions keep the gl3 SMT130 contract, everything above the 4.30 m bodies and
all feature positions are estimates read from that one view. Trailers stand
coupled rear to rear, inlet mounted, jacks down. +z is the turbine trailer's
tractor end; the inlet module is on +x.
"""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

PI = math.pi
BEACON = [-1.145, 5.0, 2.6]  # over the raised roof section, clear of the roof lettering
HALF = 1.525  # half of the 3.05 m transport width
WALL = 1.50
INLET_L, INLET_D = 4.50, 2.29
CX = -INLET_D / 2  # centre line of the trailers; the set is centred on x = 0
IX = HALF  # centre line of the inlet module
IZ = 3.15
FRONT, REAR = 13.45, -13.62  # 27.07 m operating length
FLOOR = 1.60
T_ROOF, RAISED, G_ROOF = 4.05, 4.28, 4.24
G_END = -12.75  # end of the generator enclosure, then cabinet and platform
AXLES_T = (1.75, 3.0, 4.25)
AXLES_G = (-0.65, -1.9, -3.15)
JACKS = (0.45, -7.9)
DUCT_LIMIT = 7.30
_dims = []


# ---------------------------------------------------------------- running gear
def tyre(n, x, y, z, outward, detail=True, r=0.5, w=0.3, seg=24):
    """One tyre; the outer one of a dual pair also carries rim and hub.
    seg is a multiple of 4 so that a vertex lands exactly on the road."""
    if lib.LO():
        seg = 40  # halved by lib for the low tier: 20 sides
    h = w / 2
    prof = [(-h, r * 0.58), (-h, r - 0.05), (-h + 0.05, r), (h - 0.05, r), (h, r - 0.05), (h, r * 0.58)]
    if not detail:
        lib.lathe(n, "rubber", [(-h, r * 0.6), (-h, r), (h, r), (h, r * 0.6)], (x, y, z), axis="x", seg=seg)
        return
    lib.lathe(n, "rubber", prof, (x, y, z), axis="x", seg=seg, closed=True)
    o, k = outward, r / 0.5
    rim = [(-0.02, 0.0), (-0.02, 0.17), (0.09, 0.24), (0.1, 0.3), (w / 2 - 0.005, 0.3), (w / 2 - 0.005, 0.27), (0.11, 0.25)]
    if lib.LO():
        rim = [(0.08, 0.02), (0.1, 0.3)]
    lib.lathe(n, "aluminium", [(o * t, rr * k) for t, rr in rim], (x, y, z), axis="x", seg=seg)
    lib.cyl(n, "graphite", (x + o * 0.055, y, z), 0.11 * k, 0.13, axis="x", seg=10, bevel=0, micro=True)


def running_gear(n, z0, z1, axles):
    """Frame rails, deck and triple axles under one trailer."""
    for s in (-1, 1):
        x = CX + s * 0.62
        lib.span(n, "graphite", (x - 0.08, 1.08, z0 + 0.05), (x + 0.08, 1.52, z1 - 0.05))
        lib.span(n, "graphite", (CX + s * (HALF - 0.05), 1.46, z0 + 0.02), (CX + s * HALF, FLOOR, z1 - 0.02), bevel=0)
    lib.span(n, "graphite", (CX - 1.45, 1.52, z0 + 0.04), (CX + 1.45, FLOOR, z1 - 0.04), bevel=0)
    for z in axles:
        for s in (-1, 1):
            if lib.LO():
                lib.cyl(n, "rubber", (CX + s * 1.19, 0.5, z), 0.5, 0.62, axis="x", seg=24, bevel=0)
                lib.cyl(n, "aluminium", (CX + s * 1.505, 0.5, z), 0.29, 0.01, axis="x", seg=20, bevel=0)
            else:
                tyre(n, CX + s * 1.355, 0.5, z, s, seg=16)
                tyre(n, CX + s * 1.035, 0.5, z, s, detail=False, seg=16)
            lib.box(n, "graphite", (CX + s * 0.62, 0.8, z), (0.12, 0.58, 0.16), bevel=0)
        lib.cyl(n, "graphite", (CX, 0.5, z), 0.08, 2.1, axis="x", seg=8, bevel=0)


def jack(n, z):
    """Heavy jack on a wide square plate, with the bright ram showing."""
    for s in (-1, 1):
        x = CX + s * 1.17
        lib.box(n, "graphite", (x, 1.27, z), (0.32, 0.66, 0.32))
        lib.cyl(n, "graphite", (x, 0.72, z), 0.14, 0.46, seg=12, bevel=0)
        lib.cyl(n, "gold", (x, 0.34, z), 0.095, 0.32, seg=12, bevel=0)
        lib.cyl(n, "graphite", (x, 0.15, z), 0.23, 0.1, seg=16, bevel=0)
        lib.box(n, "steel_brushed", (x, 0.05, z), (0.7, 0.1, 0.7), bevel=0.012)


def skirt(n, z0, z1, y0=0.72, rake=(0.45, 0.45)):
    """Black belly skirt with angled ends, both sides."""
    for s in (-1, 1):
        lib.prism(n, "rubber", [(z0, 1.52), (z0 + rake[0], y0), (z1 - rake[1], y0), (z1, 1.52)], 0.16, plane="zy", at=CX + s * 1.38)
        z = z0 + rake[0] + 0.4
        while z < z1 - rake[1] - 0.2:
            lib.box(n, "graphite", (CX + s * 1.466, (y0 + 1.5) / 2, z), (0.012, 1.4 - y0, 0.03), bevel=0, micro=True)
            z += 1.1


# ---------------------------------------------------------------- wall details
def on_side(n, material, s, z0, z1, y0, y1, d0=0.0, d1=0.02, micro=False):
    lib.span(n, material, (CX + s * (WALL + d0), y0, z0), (CX + s * (WALL + d1), y1, z1), bevel=0, micro=micro)


def outline(n, material, s, z0, z1, y0, y1, t=0.025, d=0.012, micro=False):
    for a, b, c, e in ((z0, z1, y1 - t, y1), (z0, z1, y0, y0 + t), (z0, z0 + t, y0 + t, y1 - t), (z1 - t, z1, y0 + t, y1 - t)):
        on_side(n, material, s, a, b, c, e, 0, d, micro=micro)


def door(n, s, z0, z1, y0, y1, frame="navy", latch=1):
    """Flush wrapped door: joint lines, hinges and latch."""
    outline(n, frame, s, z0, z1, y0, y1)
    on_side(n, "wrap", s, z0 + 0.025, z1 - 0.025, y0 + 0.025, y1 - 0.025, 0, 0.007)
    z = z0 + 0.14 if latch > 0 else z1 - 0.14
    on_side(n, "graphite", s, z - 0.03, z + 0.03, (y0 + y1) / 2 - 0.11, (y0 + y1) / 2 + 0.11, 0.007, 0.024, micro=True)
    for f in (0.15, 0.5, 0.85):
        y = y0 + (y1 - y0) * f
        a = z1 - 0.03 if latch > 0 else z0
        on_side(n, "graphite", s, a, a + 0.03, y - 0.06, y + 0.06, 0.012, 0.022, micro=True)


def enclosure(n, z0, z1, roof):
    """Smooth wrapped box with a thin eave and sill line."""
    lib.span(n, "wrap", (CX - WALL, FLOOR, z0), (CX + WALL, roof, z1), bevel=0.02)
    for s in (-1, 1):
        on_side(n, "navy", s, z0, z1, FLOOR, FLOOR + 0.05, 0, 0.012)


def roof_fittings(n, z0, z1, roof):
    z = z0 + 0.5
    while z < z1 - 0.4:
        for s in (-1, 1):
            lib.box(n, "graphite", (CX + s * 1.3, roof + 0.012, z), (0.12, 0.024, 0.16), bevel=0, micro=True)
        z += 2.2


# ------------------------------------------------------------- turbine trailer
def turbine_trailer(n):
    running_gear(n, 0.0, FRONT, AXLES_T)
    # clear air under the navy end, a dark ledge, then one raked skirt
    skirt(n, 4.95, 10.0, 0.72, rake=(0.45, 0.48))
    for s in (-1, 1):
        lib.span(n, "rubber", (CX + s * 1.32, 1.15, 8.8), (CX + s * HALF, 1.32, 10.45), bevel=0.012)
        lib.span(n, "graphite", (CX + s * 1.34, 1.32, 8.9), (CX + s * 1.44, 1.55, 9.0), bevel=0)
        lib.span(n, "graphite", (CX + s * 1.34, 1.32, 10.2), (CX + s * 1.44, 1.55, 10.3), bevel=0)
    enclosure(n, 0.0, FRONT, T_ROOF)
    # raised roof section near the coupling
    lib.span(n, "wrap", (CX - 1.42, T_ROOF, 0.25), (CX + 1.42, RAISED, 4.7), bevel=0.03)
    lib.span(n, "wrap", (CX - WALL, T_ROOF - 0.01, 0.02), (CX + WALL, T_ROOF + 0.07, 0.25), bevel=0.012)
    roof_fittings(n, 9.0, FRONT, T_ROOF)
    for s in (-1, 1):
        door(n, s, 9.25, 10.1, 1.75, 3.6)
        # white-framed cutaway door
        outline(n, "white", s, 7.2, 8.45, 1.75, 3.45, t=0.06, d=0.022)
        on_side(n, "white_dark", s, 7.3, 7.33, 1.85, 3.25, 0, 0.01, micro=True)
        door(n, s, 0.3, 1.3, 1.75, 3.7)
    # ventilation grilles, far side (the inlet covers the near one)
    lib.louvres(n, (CX - WALL, 2.55, 2.6), "-x", 1.5, 1.2, 0.12, frame="white_dark", depth=0.022)
    lib.louvres(n, (CX - WALL, 2.45, 5.4), "-x", 1.1, 1.0, 0.12, frame="white_dark", depth=0.022)
    lib.span(n, "graphite", (CX - 1.3, FLOOR + 0.2, -0.02), (CX + 1.3, 3.8, 0.02), bevel=0)


# --------------------------------------------------------------------- exhaust
def exhaust(n):
    """Ribbed bare-steel duct: dark flanged collar, segmented elbow, horizontal
    run on small feet and an upward rectangular outlet. Returns nothing; its top
    stays under DUCT_LIMIT."""
    lib.span(n, "graphite", (CX - 1.3, T_ROOF, 5.9), (CX + 1.3, 4.75, 8.72), bevel=0.012)
    for y in (4.28, 4.62):
        lib.span(n, "white", (CX - 1.36, y, 5.84), (CX + 1.36, y + 0.07, 8.78), bevel=0.01)
    # segmented elbow
    k = 5
    arc = [(8.65 - 2.68 * math.cos(PI / 2 * i / k), 4.72 + 2.23 * math.sin(PI / 2 * i / k)) for i in range(k + 1)]
    lib.prism(n, "steel_brushed", arc + [(8.65, 4.72)], 2.46, plane="zy", at=CX, bevel=0.012)
    for z, y in arc[1:]:
        lib.box(n, "aluminium", (CX, y, z), (2.56, 0.09, 0.09), bevel=0)
    # horizontal run with its ribs and feet
    lib.span(n, "steel_brushed", (CX - 1.23, 4.55, 8.65), (CX + 1.23, 6.95, 13.2), bevel=0.012)
    for z in (8.68, 9.55, 10.45, 11.35, 12.25, 13.17):
        lib.span(n, "aluminium", (CX - 1.29, 4.52, z - 0.045), (CX + 1.29, 6.99, z + 0.045), bevel=0.01)
    for z in (9.2, 10.6, 12.0, 12.9):
        for s in (-1, 1):
            lib.box(n, "graphite", (CX + s * 1.0, 4.3, z), (0.14, 0.5, 0.14), bevel=0)
            lib.box(n, "graphite", (CX + s * 1.0, T_ROOF + 0.02, z), (0.26, 0.04, 0.26), bevel=0)
    # open outlet with its flange
    z0, z1 = 10.3, 13.2
    for x0, x1, a, b in ((-1.2, -1.12, z0, z1), (1.12, 1.2, z0, z1), (-1.12, 1.12, z0, z0 + 0.08), (-1.12, 1.12, z1 - 0.08, z1)):
        lib.span(n, "steel_brushed", (CX + x0, 6.95, a), (CX + x1, 7.18, b), bevel=0)
    for x0, x1, a, b in ((-1.29, -1.12, z0 - 0.08, z1 + 0.08), (1.12, 1.29, z0 - 0.08, z1 + 0.08),
                         (-1.12, 1.12, z0 - 0.08, z0 + 0.08), (-1.12, 1.12, z1 - 0.08, z1 + 0.08)):  # fmt: skip
        lib.span(n, "aluminium", (CX + x0, 7.18, a), (CX + x1, 7.25, b), bevel=0)
    lib.span(n, "rack", (CX - 1.12, 6.95, z0 + 0.08), (CX + 1.12, 6.97, z1 - 0.08), bevel=0)


# ---------------------------------------------------------------- inlet module
def inlet(n):
    """Bare ribbed galvanised box with pointed faceted hoods at both ends, on
    four slim adjustable legs."""
    x0, x1 = IX - 1.115, IX + 1.115
    y0, y1 = 1.55, 4.24
    core = 1.55  # half length of the box between the hoods
    lib.span(n, "steel_brushed", (x0, y0 + 0.12, IZ - core), (x1, y1, IZ + core), bevel=0.015)
    lib.span(n, "graphite", (x0, y0, IZ - core), (x1, y0 + 0.12, IZ + core), bevel=0.012)
    for i in range(6):  # vertical ribs outside, roof ribs above
        z = IZ - core + 0.1 + i * (2 * core - 0.2) / 5
        if i in (0, 1, 3, 4, 5):
            lib.span(n, "aluminium", (x1, y0 + 0.14, z - 0.035), (x1 + 0.03, y1, z + 0.035), bevel=0)
            lib.span(n, "aluminium", (x0, y1, z - 0.035), (x1, y1 + 0.03, z + 0.035), bevel=0)
    tiers = 3
    th = (y1 - y0 - 0.06) / tiers
    for s in (-1, 1):
        base, tip = IZ + s * core, IZ + s * (INLET_L / 2)
        for t in range(tiers):
            a = y0 + 0.03 + t * th
            hood = [(base - s * 0.02, a), (base + s * 0.22, a + 0.04), (tip, a + th * 0.5), (base + s * 0.22, a + th - 0.04), (base - s * 0.02, a + th)]
            lib.prism(n, "steel_brushed", hood, 2.23, plane="zy", at=IX, bevel=0 if lib.LO() else 0.008)
            for x in (x0, x1):
                lib.rod(n, "aluminium", (x, a + 0.04, base + s * 0.22), (x, a + th * 0.5, tip - s * 0.02), 0.022, seg=4)
                lib.rod(n, "aluminium", (x, a + th - 0.04, base + s * 0.22), (x, a + th * 0.5, tip - s * 0.02), 0.022, seg=4)
        for x in (x0, x1):
            lib.span(n, "aluminium", (x - 0.03, y0 + 0.1, base - 0.05), (x + 0.03, y1, base + 0.05), bevel=0)
    for x in (x0 + 0.16, x1 - 0.16):
        for z in (IZ - 1.35, IZ + 1.35):
            lib.box(n, "graphite", (x, y0 - 0.04, z), (0.22, 0.1, 0.22), bevel=0)
            lib.box(n, "steel_brushed", (x, 1.15, z), (0.14, 0.82, 0.14), bevel=0)
            lib.box(n, "graphite", (x, 0.42, z), (0.1, 0.74, 0.1), bevel=0)
            for y in (0.66, 0.86):
                lib.box(n, "graphite", (x, y, z), (0.19, 0.045, 0.19), bevel=0, micro=True)
            lib.box(n, "graphite", (x, 0.03, z), (0.34, 0.06, 0.34), bevel=0)
    # flexible joint into the turbine enclosure
    lib.span(n, "rubber", (CX + WALL, 1.85, IZ - 1.4), (x0, 3.85, IZ + 1.4), bevel=0.04)


# ----------------------------------------------------------- generator trailer
def generator_trailer(n):
    running_gear(n, G_END - 0.3, -0.1, AXLES_G)
    skirt(n, -10.4, -3.85, 0.72, rake=(0.8, 0.35))
    skirt(n, G_END - 0.3, -11.3, 1.15, rake=(0.35, 0.25))
    enclosure(n, G_END, -0.1, G_ROOF)
    roof_fittings(n, -9.5, -0.1, G_ROOF)
    lib.span(n, "graphite", (CX - 1.3, FLOOR + 0.2, -0.11), (CX + 1.3, 3.9, -0.06), bevel=0)
    for s in (-1, 1):
        # raised mesh panel over the generator graphic
        outline(n, "white_dark", s, -2.33, -0.2, 3.52, 4.15, t=0.05, d=0.03)
        on_side(n, "louver", s, -2.28, -0.25, 3.57, 4.1, 0, 0.016)
        for i in range(1, 6):
            y = 3.57 + i * 0.088
            on_side(n, "aluminium", s, -2.28, -0.25, y - 0.006, y + 0.006, 0.016, 0.022, micro=True)
        for z0, z1 in ((-0.95, -0.3), (-1.7, -1.05), (-2.3, -1.8)):
            outline(n, "graphite", s, z0, z1, 1.72, 3.4, t=0.012, d=0.008, micro=True)
        door(n, s, -3.72, -2.96, 1.68, 3.62)
        door(n, s, -5.3, -4.38, 1.72, 3.45, latch=-1)
        door(n, s, -6.24, -5.32, 1.72, 3.45)
        # side door at the landing, pale panel beside it
        outline(n, "rubber", s, -11.82, -10.86, 1.57, 4.1, t=0.05, d=0.022)
        on_side(n, "wrap", s, -11.77, -10.91, 1.62, 4.05, 0, 0.008)
        on_side(n, "aluminium", s, -11.2, -11.02, 2.55, 2.62, 0.008, 0.035, micro=True)
        on_side(n, "white_dark", s, -12.7, -11.88, 1.55, 2.82, 0, 0.022)
    # red cabinet at the tractor end, slightly inset
    lib.span(n, "red", (CX - 1.45, FLOOR - 0.05, -13.1), (CX + 1.45, 4.18, G_END), bevel=0.04)
    for x in (-0.72, 0.72):
        lib.box(n, "graphite", (CX + x, 2.9, -13.102), (0.02, 2.2, 0.006), bevel=0, micro=True)
    for y in (3.55, 3.85, 4.1):
        lib.box(n, "rubber", (CX + 1.452, y, -12.95), (0.006, 0.05, 0.05), bevel=0, micro=True)


def access(n):
    """End platform and stair, and the side stair to the landing."""
    deck = FLOOR - 0.05
    lib.grating(n, CX - 1.45, CX + 1.55, REAR, -13.1, deck, material="graphite", pitch=0.16)
    rails = [(CX - 1.43, deck, -13.14), (CX - 1.43, deck, REAR + 0.02), (CX + 1.0, deck, REAR + 0.02)]
    lib.handrail(n, rails, height=1.1, material="graphite", toe=False)
    # steep stair off the side of the platform, toward the viewer's side
    head, foot = (CX + 1.55, deck, -13.36), (CX + 3.1, 0.09, -13.36)
    lib.stairs(n, foot, head, width=0.5, rails=False, material="graphite")
    # side stair and landing at the door
    lib.grating(n, CX + WALL, CX + 2.55, -11.8, -10.65, deck, material="graphite", pitch=0.14)
    lib.handrail(n, [(CX + 2.52, deck, -10.7), (CX + 2.52, deck, -11.77), (CX + 1.55, deck, -11.77)], height=1.05, material="graphite", toe=False, spacing=0.6)
    foot, head = (CX + 2.1, 0.09, -9.2), (CX + 2.1, deck, -10.65)
    lib.stairs(n, foot, head, width=0.85, rails=False, material="graphite")
    for x in (CX + 1.7, CX + 2.5):
        lib.handrail(n, [(x, 0.09, -9.2), (x, deck, -10.65)], height=0.95, material="graphite", toe=False, mid=False)
    for z, x in ((-10.75, 2.45), (-11.7, 2.45), (-13.5, 1.45)):
        lib.box(n, "graphite", (CX + x, deck / 2 - 0.05, z), (0.08, deck - 0.1, 0.08), bevel=0)
        lib.box(n, "graphite", (CX + x, 0.02, z), (0.2, 0.04, 0.2), bevel=0)


def smt130(a):
    n = a.node("smt130")
    bodies, duct, steps = (lib.Node(k, (0, 0, 0), False, a) for k in ("bodies", "duct", "steps"))
    turbine_trailer(bodies)
    generator_trailer(bodies)
    inlet(bodies)
    for z in JACKS:
        jack(bodies, z)
    exhaust(duct)
    access(steps)

    # dimension contract, measured on the built geometry
    pts = [lib._G(v) for node in (bodies, duct, steps) for v in node.verts]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    body_top = max(lib._G(v)[1] for v in bodies.verts)
    duct_top = max(lib._G(v)[1] for v in duct.verts)
    _dims[:] = [hi[2] - lo[2], hi[0] - lo[0], body_top, duct_top]
    for part in (bodies, duct, steps):
        lib.merge(n, part)


def check(a):
    length, width, height, duct = _dims
    fails = []
    if abs(length - 27.07) > 0.05:
        fails.append(f"operating length {length:.3f}, want 27.07")
    if abs(width - 5.34) > 0.05:
        fails.append(f"operating width {width:.3f}, want 5.34")
    if not 4.22 <= height <= 4.30:
        fails.append(f"body height {height:.3f}, limit 4.22..4.30")
    if duct > DUCT_LIMIT:
        fails.append(f"exhaust duct height {duct:.3f}, limit {DUCT_LIMIT}")
    print(f"ASSET smt130 validation: length {length:.3f} width {width:.3f} body height {height:.3f} duct height {duct:.3f}")
    lib.check_package(a, "smt130", 20, 90, BEACON, fails)


ASSETS = {"smt130": {"fn": smt130, "check": check, "ao": 1024,
                     "node_info": {"smt130": {"beacon": BEACON}}}}

if __name__ == "__main__":
    lib.main(ASSETS)

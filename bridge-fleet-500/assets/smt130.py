"""Solar SMT130 class set, 16 MW, in its operating state: one static node.

The trailer and inlet module geometry is the GridLens gl3 smt130.py, unchanged
apart from compartment internals nobody can see, the end access (a ladder, so
that everything stays inside the published 90 ft) and the livery. Trailers stand
coupled rear to rear, inlet mounted, jacks down; no bogies, tractor or blank.
The merged node is turned so the turbine trailer's tractor end points to +z.
"""

import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math

from mathutils import Vector  # noqa: F401

import lib

PI = math.pi
L_T, L_G = 13.55, 13.52  # trailer body lengths
HALF = 1.525  # half of the 3.05 transport width
WALL = 1.50  # outer face of side panels
FLOOR = 1.60  # enclosure floor
EAVE, ROOF = 4.19, 4.24  # roof panel underside / top
AXIS = 2.55  # shaft centre line
KINGPIN_D = 1.10
AXLES_T = (8.9, 10.45, 12.0)  # d from tractor end
AXLES_G = (L_G - 4.85, L_G - 3.2, L_G - 1.6)
JACKS_T = (3.5, 13.1)
JACKS_G = (L_G - 10.1, L_G - 0.4)
JACK_RISE = 0.55
BOGIE_LEN = 5.05  # mount to rear bumper: 0.17 coupler + 4.88 frame
INLET_L, INLET_D = 4.50, 2.29
INLET_Y = 1.55  # underside of the inlet box
INLET_Z = -L_T + 10.30  # centre of d 8.05 .. 12.55
FLAT_DECK = 1.55
FORK_LIFT = 1.476  # tines inside the pockets of the inlet base frame
GAS_INLET = (-1.52, 0.35, -L_T + 7.0)
TRAY_ENTRY = (0.0, 0.45, 13.49)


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


def axle(n, z):
    """Dual-wheel axle, overall width just inside 3.05."""
    for s in (-1, 1):
        tyre(n, s * 1.36, 0.5, z, s)
        tyre(n, s * 1.04, 0.5, z, s, detail=False)
        lib.box(n, "graphite", (s * 0.62, 0.8, z), (0.12, 0.42, 0.16), bevel=0)
        lib.box(n, "steel_brushed", (s * 0.62, 0.62, z), (0.14, 0.07, 0.9), micro=True)
        lib.cyl(n, "rubber", (s * 0.66, 0.84, z + 0.34), 0.11, 0.22, seg=10, micro=True)
    lib.cyl(n, "graphite", (0, 0.5, z), 0.08, 2.1, axis="x", seg=8, bevel=0)


def chassis(n, zt, length, goose, axles):
    """Frame, gooseneck, deck and rails. zt maps d (from tractor end) to z."""
    a0, a1 = axles[0] - 0.7, axles[-1] + 0.7
    low = [(goose + 0.45, a0, 0.74), (a0, a1, 1.08), (a1, length - 0.03, 0.74)]
    for x in (-0.62, 0.62):
        lib.box(n, "graphite", (x, 1.47, zt((0.03 + goose) / 2)), (0.2, 0.1, goose - 0.03))  # gooseneck rail
        lib.prism(n, "graphite", [(zt(goose - 0.45), 1.45), (zt(goose), 1.45), (zt(goose + 0.45), 0.74), (zt(goose + 0.8), 0.74), (zt(goose + 0.8), 1.52), (zt(goose - 0.45), 1.52)], 0.2, plane="zy", at=x)
        for d0, d1, bottom in low:
            if d1 - d0 < 0.05:
                continue
            d0 = max(d0, goose + 0.8)
            lib.box(n, "graphite", (x, (bottom + 1.52) / 2, zt((d0 + d1) / 2)), (0.05, 1.52 - bottom, d1 - d0), bevel=0)
            lib.box(n, "graphite", (x, bottom + 0.025, zt((d0 + d1) / 2)), (0.2, 0.05, d1 - d0))
    # deck plate, outer rails, cross members
    lib.box(n, "graphite", (0, 1.56, zt(length / 2)), (2.92, 0.075, length - 0.08), bevel=0)
    for s in (-1, 1):
        lib.box(n, "graphite", (s * (HALF - 0.025), 1.53, zt(length / 2)), (0.05, 0.15, length - 0.04))
        d = 0.5
        while d < length - 0.3:
            lib.box(n, "aluminium", (s * (HALF - 0.005), 1.53, zt(d)), (0.01, 0.06, 0.14), micro=True)
            d += 1.7
    d = goose + 1.0
    while d < length - 0.2:
        lib.box(n, "graphite", (0, 1.44, zt(d)), (2.9, 0.12, 0.09), bevel=0, micro=True)
        d += 1.15
    # rub plate over the fifth wheel (fifth wheel top is y 1.41)
    lib.box(n, "steel_brushed", (0, 1.44, zt(KINGPIN_D)), (1.5, 0.04, 1.3))
    # front and rear headers
    lib.box(n, "graphite", (0, 1.50, zt(0.06)), (3.0, 0.16, 0.1))
    lib.box(n, "graphite", (0, 1.15, zt(length - 0.07)), (2.6, 0.7, 0.1))
    for s in (-1, 1):
        lib.box(n, "gold", (s * 0.85, 1.1, zt(length - 0.012)), (0.2, 0.2, 0.014), micro=True)
        lib.box(n, "rubber", (s * 1.16, 0.7, zt(a1 + 0.02)), (0.66, 0.6, 0.025), micro=True)
    for s in (-1, 1):  # side lifting lugs and rear lamps
        for d in (goose + 0.9, length - 0.55):
            lib.box(n, "steel_brushed", (s * (HALF - 0.012), 1.42, zt(d)), (0.024, 0.14, 0.22), bevel=0, micro=True)
        lib.box(n, "gold", (s * 1.33, 1.34, zt(length - 0.012)), (0.14, 0.09, 0.014), bevel=0, micro=True)
    # wheel arches: flat guards above the tyres
    for s in (-1, 1):
        for z in axles:
            lib.box(n, "graphite", (s * 1.2, 1.09, zt(z)), (0.64, 0.035, 0.95), bevel=0)
    for z in axles:
        axle(n, zt(z))


def underbox(n, zt, d0, d1, s, y0=0.78, mat="blue_deep"):
    """Equipment box hung under the deck edge, with door joints."""
    lib.span(n, mat, (s * 0.8, y0, zt(d0)), (s * 1.47, 1.47, zt(d1)), bevel=0.025)
    k = max(1, int((d1 - d0) / 0.7))
    for i in range(k):
        d = d0 + (d1 - d0) * (i + 0.5) / k
        lib.box(n, "graphite", (s * 1.478, (y0 + 1.47) / 2, zt(d)), (0.012, 1.47 - y0 - 0.12, (d1 - d0) / k - 0.08), bevel=0, micro=True)
        lib.box(n, "ivory_dark", (s * 1.488, (y0 + 1.47) / 2, zt(d)), (0.012, 1.47 - y0 - 0.15, (d1 - d0) / k - 0.11), bevel=0, micro=True)
        lib.box(n, "steel_brushed", (s * 1.502, (y0 + 1.47) / 2 + 0.05, zt(d)), (0.016, 0.04, 0.12), bevel=0, micro=True)


def plumbing(n, zt, d0, d1, s):
    """Air tank, hydraulic lines and valve gear slung under one side."""
    z0, z1 = zt(d0), zt(d1)
    lib.cyl(n, "steel_brushed", (s * 1.18, 0.98, (z0 + z1) / 2), 0.2, abs(z1 - z0) - 0.1, axis="z", seg=14, bevel=0.03)
    for z in (z0, z1):
        lib.box(n, "graphite", (s * 1.18, 1.23, z + (0.2 if z == min(z0, z1) else -0.2)), (0.1, 0.45, 0.05), bevel=0)
    for k, y in enumerate((1.3, 1.38)):
        lib.pipe(n, "rubber", [(s * (1.46 - k * 0.05), y, z0), (s * (1.46 - k * 0.05), y, z1)], 0.022, seg=5, micro=True)
    lib.box(n, "ivory_dark", (s * 0.86, 0.95, (z0 + z1) / 2), (0.16, 0.34, 0.5), micro=True)


def jacks(a, prefix, zt, stations):
    s = a.node(prefix + "_static")
    j = a.node(prefix + "_jacks", removable=True)
    for d in stations:
        z = zt(d)
        for side in (-1, 1):
            x = side * 1.25
            lib.cyl(s, "graphite", (x, 1.12, z), 0.12, 0.74, seg=12, bevel=0)
            lib.ring_band(s, "steel_brushed", (x, 0.77, z), 0.08, 0.135, 0.07, axis="y", seg=12, micro=True)
            lib.box(s, "graphite", (side * 0.92, 1.36, z), (0.5, 0.2, 0.24), bevel=0)
            lib.cyl(j, "steel_brushed", (x, 0.48, z), 0.07, 0.8, seg=10, bevel=0)
            round_ = 32 if lib.LO() else 16  # 16 sides on both tiers
            lib.cyl(j, "graphite", (x, 0.04, z), 0.24, 0.08, seg=round_, bevel=0)
            lib.cyl(j, "graphite", (x, 0.12, z), 0.13, 0.08, seg=round_, r2=0.085, bevel=0)


# ---------------------------------------------------------------- enclosures
def panels(n, s, z0, z1, y0=FLOOR, y1=EAVE, pitch=1.1, mat="ivory"):
    """One side wall as separate panels with shadow joints."""
    z0, z1 = min(z0, z1), max(z0, z1)
    k = max(1, round((z1 - z0) / pitch))
    w = (z1 - z0) / k
    for i in range(k):
        lib.span(n, mat, (s * (WALL - 0.05), y0, z0 + i * w + 0.008), (s * WALL, y1, z0 + (i + 1) * w - 0.008), bevel=0.012)
        lib.box(n, "ivory_dark", (s * (WALL - 0.04), (y0 + y1) / 2, z0 + i * w), (0.04, y1 - y0, 0.02), bevel=0)


def hatch(n, s, z, yc, w, h, latch=1):
    """Flush access door with shadow gap, hinges and latch; stays within 3.05."""
    lib.box(n, "graphite", (s * (WALL + 0.002), yc, z), (0.004, h + 0.035, w + 0.035), bevel=0)
    lib.box(n, "ivory", (s * (WALL + 0.009), yc, z), (0.012, h, w), bevel=0)
    for v in (-0.33, 0.33):
        lib.box(n, "steel_brushed", (s * (WALL + 0.018), yc + v * h, z - latch * (w / 2 - 0.02)), (0.012, 0.14, 0.04), bevel=0, micro=True)
    lib.box(n, "graphite", (s * (WALL + 0.019), yc, z + latch * (w / 2 - 0.1)), (0.012, 0.2, 0.05), bevel=0, micro=True)


def roof(n, z0, z1, hole=None):
    """Roof panels with standing seams; hole=(z0, z1, half width) for the outlet."""
    z0, z1 = min(z0, z1), max(z0, z1)
    cuts = [(z0, z1, None)]
    if hole:
        cuts = [(z0, hole[0], None), (hole[0], hole[1], hole[2]), (hole[1], z1, None)]
    for a, b, half in cuts:
        if b - a < 0.02:
            continue
        xs = [(-WALL, WALL)] if half is None else [(-WALL, -half), (half, WALL)]
        for x0, x1 in xs:
            k = max(1, round((b - a) / 1.2))
            for i in range(k):
                lib.span(n, "ivory", (x0, EAVE, a + (b - a) * i / k + 0.006), (x1, ROOF, a + (b - a) * (i + 1) / k - 0.006), bevel=0.012)
    z = z0 + 0.3
    while z < z1 - 0.2:
        if not (hole and hole[0] - 0.08 < z < hole[1] + 0.08):
            lib.box(n, "blue_deep", (0, ROOF + 0.01, z), (2.8, 0.022, 0.05), bevel=0, micro=int(z * 10) % 2 == 0)
        z += 0.52


def eaves(n, z0, z1, y=EAVE - 0.01):
    for s in (-1, 1):
        lib.span(n, "ivory_dark", (s * (WALL - 0.06), y - 0.05, z0), (s * (WALL + 0.012), y + 0.035, z1), bevel=0.012)
        lib.span(n, "ivory_dark", (s * (WALL - 0.06), FLOOR, z0), (s * (WALL + 0.012), FLOOR + 0.09, z1), bevel=0.012)


def lift_points(n, zs):
    for z in zs:
        for s in (-1, 1):
            lib.box(n, "graphite", (s * 1.34, ROOF + 0.02, z), (0.17, 0.04, 0.22), bevel=0)


def posts(n, z, y1=EAVE):
    for s in (-1, 1):
        lib.box(n, "ivory_dark", (s * 1.455, (FLOOR + y1) / 2, z), (0.11, y1 - FLOOR, 0.11), bevel=0.018)


def bulkhead(n, z, y1=EAVE, mat="ivory"):
    lib.span(n, mat, (-1.44, FLOOR, z - 0.03), (1.44, y1, z + 0.03))


def louvre_bank(n, s, z0, z1, y0, y1, pitch=0.13):
    """Open louvre panel in a side wall (nothing behind the blades)."""
    z0, z1 = min(z0, z1), max(z0, z1)
    zc, yc = (z0 + z1) / 2, (y0 + y1) / 2
    for y in (y0 + 0.035, y1 - 0.035):
        lib.box(n, "ivory_dark", (s * (WALL - 0.03), y, zc), (0.08, 0.07, z1 - z0), bevel=0.012)
    for z in (z0 + 0.035, z1 - 0.035, zc):
        lib.box(n, "ivory_dark", (s * (WALL - 0.03), yc, z), (0.08, y1 - y0 - 0.14, 0.06), bevel=0)
    pitch = pitch * (2.3 if lib.LO() else 1)
    k = max(3, int((y1 - y0 - 0.14) / pitch))
    step = (y1 - y0 - 0.14) / k
    for i in range(k):
        lib.box(n, "aluminium", (s * (WALL - 0.035), y0 + 0.07 + step * (i + 0.5), zc), (0.075, 0.016, z1 - z0 - 0.14), bevel=0, rot=(0, 0, -s * math.radians(36)))


def fan_frame(n, x, zc, half, y0, y1, hub, z_wall):
    """Steel frame carrying a vent fan, strutted back to a compartment bulkhead."""
    for z in (zc - half, zc + half):
        lib.box(n, "graphite", (x, (FLOOR + y1) / 2, z), (0.08, y1 - FLOOR, 0.08), bevel=0)
    for y in (y0, hub, y1):
        lib.box(n, "graphite", (x, y, zc), (0.08, 0.08, 2 * half), bevel=0)
    near = min((zc - half, zc + half), key=lambda z: abs(z - z_wall))
    for y in (y0, y1):
        lib.box(n, "graphite", (x, y, (near + z_wall) / 2), (0.08, 0.08, abs(near - z_wall)), bevel=0)


def fan(a, name, c, r, blades=7):
    """Axial vent fan spinning about x; pivot at the hub."""
    n = a.node(name, pivot=c, removable=True)
    x, y, z = c
    lib.cyl(n, "graphite", c, r * 0.22, 0.14, axis="x", seg=12, bevel=0)
    for k in range(blades):
        t = 2 * PI * k / blades
        lib.box(n, "aluminium", (x, y + math.cos(t) * r * 0.56, z + math.sin(t) * r * 0.56), (0.025, r * 0.72, r * 0.3), bevel=0, rot=(t, 0, 0))
    lib.ring_band(n, "graphite", c, r * 0.94, r, 0.07, axis="x", seg=18)


# ------------------------------------------------------------- turbine trailer
def turbine_trailer(a):
    zt = lambda d: -L_T + d
    s = a.node("tt_static")
    sh = a.node("tt_shell", removable=True)
    blank = a.node("tt_inlet_blank", removable=True)
    acc = a.node("tt_access", removable=True)
    st = a.node("tt_status")
    chassis(s, zt, L_T, 3.05, AXLES_T)
    jacks(a, "tt", zt, JACKS_T)
    for side in (-1, 1):
        underbox(s, zt, 4.1, 6.0, side)
        underbox(s, zt, 6.15, 7.9, side, 0.92, "graphite")

    # 1: lube oil compartment over the gooseneck, dark curtain sides
    z0, z1 = zt(0.02), zt(2.9)
    lib.span(s, "rack", (-1.40, FLOOR, z0 + 0.05), (1.40, EAVE, z1 - 0.02), bevel=0.02)
    k = 10 if lib.LO() else 20
    w = (z1 - z0 - 0.2) / k
    for side in (-1, 1):
        for i in range(k):
            proud = 0.022 if i % 2 else 0.0
            lib.box(s, "navy", (side * (1.455 + proud), (FLOOR + EAVE) / 2, z0 + 0.1 + (i + 0.5) * w), (0.045, EAVE - FLOOR - 0.16, w * 0.99), bevel=0)
        for i in range(1, 5):
            lib.box(s, "steel_brushed", (side * 1.505, FLOOR + 0.16, z0 + 0.1 + i * (z1 - z0 - 0.2) / 5), (0.02, 0.16, 0.05), micro=True)
    for i in range(k):
        x = -1.35 + (i + 0.5) * 2.7 / k
        lib.box(s, "navy", (x, (FLOOR + EAVE) / 2, z0 + 0.035 - (0.018 if i % 2 else 0)), (2.7 / k * 0.99, EAVE - FLOOR - 0.16, 0.03), bevel=0)
    eaves(s, z0, z1)
    posts(s, z0 + 0.06)
    posts(s, z1 - 0.06)
    lib.box(s, "ivory_dark", (0, EAVE - 0.03, z0 + 0.06), (2.8, 0.1, 0.1))
    roof(s, z0, z1)

    # 2-9 turbine enclosure: removable panels
    for z in (zt(2.93), zt(12.52)):
        posts(s, z)
    bulkhead(s, zt(2.95))
    za, zb = zt(2.96), zt(12.55)
    # 6: enclosure ventilation, louvred, fans behind
    for i, side in enumerate((-1, 1)):
        panels(sh, side, za, zt(4.5), FLOOR, 2.0)
        louvre_bank(sh, side, zt(3.05), zt(4.45), 2.0, 3.85)
        panels(sh, side, za, zt(4.5), 3.85, EAVE)
        fan(a, f"tt_fan_{i}", (side * 1.28, 2.92, zt(3.75)), 0.6)
        fan_frame(s, side * 1.17, zt(3.75), 0.67, 2.22, 3.62, 2.92, zt(2.95))
    # exhaust bay: closed sides with a tall removable door
    for side in (-1, 1):
        panels(sh, side, zt(4.5), zt(6.0), pitch=1.5)
        hatch(sh, side, zt(5.25), 2.75, 1.0, 2.0)
        panels(sh, side, zt(6.0), zt(8.0), pitch=1.0)
        hatch(sh, side, zt(6.55), 2.72, 0.78, 2.0)
        hatch(sh, side, zt(7.5), 2.72, 0.78, 2.0, -1)
    # +x side continues past the inlet opening
    panels(sh, 1, zt(8.0), zb, pitch=1.15)
    for d in (8.6, 9.75, 10.9):
        hatch(sh, 1, zt(d), 2.75, 0.85, 2.05)
    # -x side: opening for the air inlet module (d 8.05 .. 12.55)
    panels(sh, -1, zt(8.0), zt(8.05))
    lib.span(sh, "ivory_dark", (-WALL, EAVE - 0.09, zt(8.05)), (-1.42, EAVE, zb))
    lib.span(sh, "ivory_dark", (-WALL, FLOOR, zt(8.05)), (-1.42, FLOOR + 0.09, zb))
    zi0, zi1 = INLET_Z - INLET_L / 2, INLET_Z + INLET_L / 2
    lib.span(blank, "ivory", (-1.505, FLOOR + 0.1, zi0 + 0.01), (-1.46, EAVE - 0.1, zi1 - 0.01), bevel=0.012)
    for i in range(1, 4):
        lib.box(blank, "ivory_dark", (-1.51, 2.9, zi0 + i * INLET_L / 4), (0.014, 2.3, 0.06), bevel=0)
    for y in (1.85, 3.95):
        for i in range(8):
            lib.box(blank, "steel_brushed", (-1.514, y, zi0 + 0.28 + i * (INLET_L - 0.56) / 7), (0.01, 0.06, 0.06), bevel=0, micro=True)
    eaves(sh, za, zt(8.0))
    roof(sh, za, zb, hole=(zt(4.5), zt(6.0), 1.2))
    lift_points(sh, (zt(3.3), zt(12.2)))
    lift_points(s, (zt(0.4),))

    # coupling end frame
    z0, z1 = zt(12.55), zt(L_T) - 0.005
    for side in (-1, 1):
        panels(s, side, z0, z1 - 0.12)
        lib.box(s, "graphite", (side * 1.43, (FLOOR + EAVE) / 2, z1 - 0.06), (0.14, EAVE - FLOOR, 0.12))
    lib.span(s, "graphite", (-1.36, EAVE - 0.14, z1 - 0.12), (1.36, EAVE, z1))
    bulkhead(s, z0)
    roof(s, z0, z1)
    lib.ring_band(s, "graphite", (0, AXIS, z1 - 0.06), 0.3, 0.55, 0.11, axis="z", seg=20)

    turbine_internals(a.node("tt_internals", removable=True), zt)

    # operating-only access: end ladder (inside the published 90 ft) and gas connection
    for x in (0.47, 0.93):
        lib.rod(acc, "steel_brushed", (x, 0.0, -L_T - 0.15), (x, 2.7, -L_T - 0.15), 0.022, seg=6)
        for y in (1.5, 2.55):  # stand-offs onto the front header and the bulkhead
            lib.rod(acc, "steel_brushed", (x, y, -L_T - 0.15), (x, y, -L_T + 0.08), 0.016, seg=6, micro=True)
    for i in range(1, 9):
        lib.rod(acc, "steel_brushed", (0.47, i * 0.3, -L_T - 0.15), (0.93, i * 0.3, -L_T - 0.15), 0.013, seg=5, micro=True)
    gx, gy, gz = GAS_INLET
    lib.pipe(acc, "gold", [(-0.75, 1.3, gz), (-1.2, 1.3, gz), (-1.2, gy, gz), (gx + 0.03, gy, gz)], 0.075, seg=10, bend=0.18)
    lib.flange(acc, "steel_brushed", (gx + 0.03, gy, gz), 0.075, axis="x", width=0.05, lip=0.05, bolts_n=8, seg=12)
    lib.cyl(acc, "graphite", (-1.2, 0.85, gz), 0.13, 0.22, seg=10)
    # lamps sit on parts that stay in the cutaway
    for d in (2.82, 12.72):
        for side in (-1, 1):
            lib.box(st, "status", (side * (WALL + 0.012), 4.02, zt(d)), (0.024, 0.07, 0.14), bevel=0)


def turbine_internals(n, zt):
    """Generic industrial gas turbine, cold-end drive: exhaust toward the tractor
    end, compressor inlet at the air inlet module, shaft out through the joint."""
    y = AXIS
    ex = zt(5.25)
    # 7: exhaust collector, then the duct rising to an open outlet at the roof
    lib.lathe(n, "steel_brushed", [(-0.62, 0.5), (-0.55, 0.86), (0.45, 0.86), (0.55, 0.62)], (0, y, ex), axis="z", seg=20, cap0=True, cap1=True)
    lib.rect_loft(n, "aluminium", (0, y + 0.35, ex), (1.5, 1.05), (0, 3.72, ex), (2.2, 1.36))
    lib.box(n, "rubber", (0, 3.735, ex), (2.16, 0.02, 1.32), bevel=0)  # dark throat
    for k in (0.3, 0.8):
        lib.box(n, "steel_brushed", (0, 2.9 + k * 0.82, ex), (1.54 + 0.7 * k, 0.06, 1.09 + 0.31 * k), bevel=0)
    for side in (-1, 1):  # upper duct walls and the bright outlet rim
        lib.box(n, "graphite", (side * 1.13, 3.95, ex), (0.05, 0.46, 1.38), bevel=0)
        lib.box(n, "graphite", (0, 3.95, ex + side * 0.665), (2.21, 0.46, 0.05), bevel=0)
        lib.box(n, "steel_brushed", (side * 1.17, 4.225, ex), (0.13, 0.12, 1.5))
        lib.box(n, "steel_brushed", (0, 4.225, ex + side * 0.705), (2.21, 0.12, 0.09))
    for x in (-0.38, 0.38):  # two splitter vanes set down inside the mouth
        lib.box(n, "steel_brushed", (x, 3.91, ex), (0.05, 0.3, 1.28), bevel=0)


# ----------------------------------------------------------- generator trailer
def generator_trailer(a):
    zt = lambda d: L_G - d
    s = a.node("gt_static")
    sh = a.node("gt_shell", removable=True)
    acc = a.node("gt_access", removable=True)
    st = a.node("gt_status")
    chassis(s, zt, L_G, 3.3, AXLES_G)
    jacks(a, "gt", zt, JACKS_G)
    for side in (-1, 1):
        underbox(s, zt, L_G - 7.7, L_G - 6.0, side)
        underbox(s, zt, L_G - 9.6, L_G - 7.9, side, 0.92, "graphite")
        plumbing(s, zt, L_G - 5.95, L_G - 5.55, side)

    # joint end: posts and low bulkhead
    posts(s, 0.07, 3.45)
    lib.ring_band(s, "graphite", (0, AXIS, 0.065), 0.3, 0.55, 0.11, axis="z", seg=20)
    bulkhead(s, 6.7)
    bulkhead(s, 0.14, 3.45)  # closed joint end behind the coupling ring
    # 10: generator exhaust: square-ended hood flush with the roofline, finely
    # slatted along both sides; its curved turning face is at the far end
    lib.span(s, "rubber", (-1.465, 3.49, 0.07), (1.465, EAVE, 2.25), bevel=0)
    lib.span(s, "ivory", (-WALL, 3.45, 0.02), (WALL, EAVE, 0.08), bevel=0.012)  # joint end
    lib.span(s, "ivory", (-WALL, 3.42, 0.08), (WALL, 3.5, 2.27), bevel=0.012)  # sill
    slats = 4 if lib.LO() else 9
    for side in (-1, 1):
        for i in range(slats):
            y = 3.5 + (i + 0.5) * (EAVE - 3.5) / slats
            lib.box(s, "ivory_dark", (side * (WALL - 0.015), y, 1.165), (0.024, 0.03, 2.17), bevel=0)
        lib.box(s, "ivory", (side * (WALL - 0.02), (3.47 + EAVE) / 2, 2.25), (0.04, EAVE - 3.47, 0.06), bevel=0)
    arc = [(2.25 + 0.45 * math.sin(PI / 2 * i / 6), EAVE - 0.45 + 0.45 * math.cos(PI / 2 * i / 6)) for i in range(7)]
    lib.prism(s, "ivory", [(2.25, 3.45), *arc, (2.7, 3.45)], 2.94, plane="zy")
    roof(s, 0.02, 2.7)
    for side in (-1, 1):  # hood supports at its inboard end
        lib.box(s, "ivory_dark", (side * 1.43, (FLOOR + 3.47) / 2, 2.66), (0.09, 3.47 - FLOOR, 0.09), bevel=0)

    # 3 + 11: generator enclosure, removable panels
    for i, side in enumerate((-1, 1)):
        panels(sh, side, 0.13, 2.7, FLOOR, 3.45)
        hatch(sh, side, 0.9, 2.5, 0.8, 1.6)
        hatch(sh, side, 1.95, 2.5, 0.8, 1.6, -1)
        panels(sh, side, 2.7, 4.5)
        hatch(sh, side, 3.6, 2.75, 1.1, 2.0)
        panels(sh, side, 4.5, 6.66, FLOOR, 3.0)
        hatch(sh, side, 5.05, 2.27, 0.8, 1.1)
        louvre_bank(sh, side, 4.52, 6.68, 3.0, 4.12, pitch=0.11)
        fan(a, f"gt_fan_{i}", (side * 1.24, 3.55, 5.6), 0.45)
        fan_frame(s, side * 1.17, 5.6, 0.55, 3.05, 4.05, 3.55, 6.7)
    for side in (-1, 1):
        lib.span(sh, "ivory", (side * (WALL - 0.02), 3.45, 2.29), (side * WALL, EAVE, 2.69), bevel=0)
    eaves(sh, 2.7, 6.7)
    roof(sh, 2.7, 6.7)
    lift_points(sh, (3.05, 6.3))

    # 4: medium voltage compartment, 5: electrical equipment over the gooseneck
    for side in (-1, 1):
        panels(s, side, 6.7, 9.9, pitch=1.07)
        for z, latch in ((7.25, 1), (8.3, -1), (9.35, 1)):
            hatch(s, side, z, 2.78, 0.82, 2.1, latch)
        panels(s, side, 9.9, 12.6, pitch=0.9)
        hatch(s, side, 10.5, 2.75, 0.75, 2.05)
        hatch(s, side, 11.75, 2.75, 0.75, 2.05, -1)
        for zc, w in ((11.12, 0.42),):  # flush HVAC grille
            lib.box(s, "graphite", (side * (WALL + 0.004), 2.1, zc), (0.008, 0.62, w), bevel=0)
            for i in range(6):
                lib.box(s, "aluminium", (side * (WALL + 0.012), 1.86 + i * 0.096, zc), (0.012, 0.035, w - 0.06), bevel=0, micro=True)
        for z, w in ((7.25, 0.95), (8.3, 0.95), (9.35, 0.95), (10.5, 0.86), (11.75, 0.86)):
            lib.box(s, "ivory_dark", (side * (WALL + 0.012), 3.9, z), (0.024, 0.035, w), bevel=0, micro=True)
    for z in (6.72, 9.9, 12.55):
        posts(s, z)
    bulkhead(s, 12.57)
    eaves(s, 6.7, 12.6)
    roof(s, 6.7, 12.6)
    lift_points(s, (7.1, 12.2))
    # 12: fire suppression cabinet, then the end platform
    lib.span(s, "ivory_dark", (-1.3, FLOOR, 12.6), (1.3, 3.95, 13.0), bevel=0.04)
    for x in (-0.64, 0.64):
        lib.box(s, "graphite", (x, 2.75, 13.001), (1.14, 2.12, 0.004), bevel=0)
        lib.box(s, "ivory", (x, 2.75, 13.008), (1.1, 2.08, 0.012), bevel=0)
        lib.box(s, "graphite", (x - math.copysign(0.42, x), 2.75, 13.022), (0.05, 0.22, 0.016), micro=True)
    lib.grating(s, -1.48, 1.48, 13.0, L_G, FLOOR + 0.02, pitch=0.16)


    lib.handrail(acc, [(-1.45, FLOOR + 0.02, 13.04), (-1.45, FLOOR + 0.02, 13.48), (0.3, FLOOR + 0.02, 13.48)], height=1.05)
    lib.handrail(acc, [(1.45, FLOOR + 0.02, 13.04), (1.45, FLOOR + 0.02, 13.48), (1.05, FLOOR + 0.02, 13.48)], height=1.05)
    for x in (0.42, 0.93):
        lib.rod(acc, "steel_brushed", (x, 0.0, 13.49), (x, 2.55, 13.49), 0.024, seg=6)
    for i in range(1, 6):
        lib.rod(acc, "steel_brushed", (0.42, i * 0.28, 13.49), (0.93, i * 0.28, 13.49), 0.015, seg=5)
    for i in range(9):
        x = -0.3 + i * 0.066 + (i // 3) * 0.036
        lib.pipe(acc, "rubber", [(x, 1.5, 10.6), (x, 0.39, 11.55), (x, 0.39, TRAY_ENTRY[2])], 0.031, seg=6, bend=0.6)
    for z in (11.9, 13.1):
        lib.box(acc, "graphite", (0.03, 0.33, z), (0.86, 0.05, 0.1), bevel=0)
        for x in (-0.34, 0.4):
            lib.box(acc, "graphite", (x, 0.16, z), (0.07, 0.32, 0.07), bevel=0)
    for z in (6.9, 12.4):
        for side in (-1, 1):
            lib.box(st, "status", (side * (WALL + 0.012), 4.02, z), (0.024, 0.07, 0.14), bevel=0)


# ---------------------------------------------------------------- inlet module
def inlet_module(a):
    """Local frame: mating face x = 0, body toward -x, centred on z, on the ground."""
    n = a.node("inlet_module")
    legs = a.node("inlet_legs", removable=True, parent="inlet_module")
    x0, x1 = -INLET_D, -0.004
    xc = (x0 + x1) / 2
    y0, y1 = INLET_Y, 4.27
    zb = 1.82  # filter face recess
    # base frame and roof
    for za, zb_ in ((-INLET_L / 2, -1.08), (-0.72, 0.72), (1.08, INLET_L / 2)):  # gaps are fork pockets
        lib.span(n, "graphite", (x0, y0, za), (x1, y0 + 0.14, zb_), bevel=0.02)
    lib.span(n, "ivory", (x0, y1 - 0.1, -INLET_L / 2), (x1, y1 - 0.025, INLET_L / 2), bevel=0.015)
    for i in range(7):
        z = -1.98 + i * 0.66
        lib.box(n, "ivory_dark", (xc, y1 - 0.0125, z), (INLET_D - 0.2, 0.025, 0.08), bevel=0)
    # outer side and mating side
    k = 4
    w = 2 * zb / k
    for i in range(k):
        lib.span(n, "ivory", (x0 + 0.02, y0 + 0.14, -zb + i * w + 0.008), (x0 + 0.07, y1 - 0.1, -zb + (i + 1) * w - 0.008), bevel=0.012)
    for i in range(k + 1):
        lib.box(n, "ivory_dark", (x0 + 0.02, (y0 + y1) / 2 + 0.02, -zb + i * w), (0.04, y1 - y0 - 0.24, 0.09), bevel=0.012)
    lib.span(n, "ivory_dark", (x1 - 0.08, y0 + 0.14, -zb), (x1 - 0.03, y1 - 0.1, zb))
    for z in (-zb + 0.08, zb - 0.08):
        lib.box(n, "rubber", (x1 - 0.015, 2.9, z), (0.03, 2.3, 0.12), bevel=0)
    for y in (1.82, 3.98):
        lib.box(n, "rubber", (x1 - 0.015, y, 0), (0.03, 0.12, 2 * zb - 0.04), bevel=0)
    # filter faces and weather hoods at both ends, all inside the 4.5 length
    tiers = 3
    th = (y1 - 0.1 - y0 - 0.14) / tiers
    for s in (-1, 1):
        lib.box(n, "rack", (xc, (y0 + y1) / 2 + 0.02, s * (zb - 0.12)), (INLET_D - 0.16, y1 - y0 - 0.24, 0.06), bevel=0)
        for t in range(tiers):
            a0 = y0 + 0.14 + t * th
            mid = a0 + th * 0.55
            hood = [(s * (zb - 0.08), a0 + th - 0.01), (s * (INLET_L / 2), mid + 0.05), (s * (INLET_L / 2), mid - 0.02), (s * (zb - 0.08), a0 + th - 0.09)]
            lib.prism(n, "ivory", hood, INLET_D - 0.06, plane="zy", at=xc, bevel=0 if lib.LO() else 0.008)
            filt = [(s * (zb - 0.08), a0 + 0.06), (s * (INLET_L / 2 - 0.05), mid - 0.03), (s * (INLET_L / 2 - 0.08), mid - 0.05), (s * (zb - 0.08), a0 + 0.02)]
            lib.prism(n, "louver", filt, INLET_D - 0.2, plane="zy", at=xc, bevel=0)
            if not lib.LO():
                for i in range(1, 6):
                    x = x0 + 0.1 + i * (INLET_D - 0.2) / 6
                    lib.rod(n, "graphite", (x, a0 + 0.075, s * (zb - 0.06)), (x, mid - 0.01, s * (INLET_L / 2 - 0.06)), 0.012, seg=4, micro=True)
        cheek = [(s * (zb - 0.1), y0 + 0.14)]
        for t in range(tiers):
            a0 = y0 + 0.14 + t * th
            cheek += [(s * (zb + 0.02), a0 + 0.03), (s * (INLET_L / 2 - 0.01), a0 + th * 0.55), (s * (zb + 0.02), a0 + th - 0.02)]
        cheek += [(s * (zb - 0.1), y1 - 0.1)]
        for x in (x0 + 0.025, x1 - 0.03):
            lib.prism(n, "ivory", cheek, 0.045, plane="zy", at=x, bevel=0)
        lib.box(n, "ivory_dark", (x0 + 0.04, (y0 + y1) / 2, s * (zb - 0.04)), (0.08, y1 - y0 - 0.2, 0.12), bevel=0.018)
    for x in (x0 + 0.2, x1 - 0.2):
        for z in (-1.6, 1.6):
            lib.box(n, "graphite", (x, y0 + 0.08, z), (0.3, 0.14, 0.3))
            lib.box(legs, "steel_brushed", (x, 0.8, z), (0.18, 1.52, 0.18), bevel=0)
            lib.box(legs, "graphite", (x, 0.03, z), (0.36, 0.06, 0.36), bevel=0)


# ------------------------------------------------------------------ package
BEACON = [-1.145, 5.0, -3.0]
# centre of the operating set (bodies plus inlet) after the 180 degree turn
SHIFT = (-INLET_D / 2, 0.0, -0.1)
_dims = []


def roof_grille(n, z, length):
    """Flush roof vent: framed slats, well inside the 4.30 limit."""
    lib.box(n, "graphite", (0, ROOF + 0.014, z), (1.5, 0.028, length), bevel=0)
    k = max(3, int(length / 0.2))
    for i in range(k):
        lib.box(n, "louver", (0, ROOF + 0.032, z - length / 2 + length * (i + 0.5) / k), (1.36, 0.01, length / k * 0.5), bevel=0)


def smt130(a):
    n = a.node("smt130")
    t = lib.Asset("trailers")
    turbine_trailer(t)
    generator_trailer(t)
    inlet = lib.Asset("inlet")
    inlet_module(inlet)

    body = {"ivory": "blue", "ivory_dark": "navy"}
    names = ["tt_static", "tt_shell", "tt_jacks", "tt_internals", "tt_fan_0", "tt_fan_1",
             "gt_static", "gt_shell", "gt_jacks", "gt_fan_0", "gt_fan_1"]
    trailers = lib.Node("trailers", (0, 0, 0), False, a)
    for name in names:
        lib.merge(trailers, t.nodes[name])
    lib.recolor(trailers, body)
    for z, length in ((-12.1, 1.3), (-3.4, 0.9), (3.9, 1.5), (8.4, 1.5), (11.2, 1.0)):
        roof_grille(trailers, z, length)
    lib.band(trailers, 2.18, "blue", "blue_deep")
    lib.band(trailers, 2.24, "blue", "gold", y0=2.18)
    # outlet rim and hatches are untouched; the inlet module is the white filter house
    box = lib.Node("inlet", (0, 0, 0), False, a)
    for node in inlet.nodes.values():
        lib.merge(box, node)
    lib.recolor(box, {"ivory": "white", "ivory_dark": "white_dark"})
    placed = lib.Node("placed", (0, 0, 0), False, a)
    lib.merge(placed, box, offset=(-HALF, 0, INLET_Z))

    access = lib.Node("access", (0, 0, 0), False, a)
    for name in ("tt_access", "gt_access"):
        lib.merge(access, t.nodes[name])

    # dimension contract, measured on the built geometry
    pts = [lib._G(v) for node in (trailers, placed) for v in node.verts]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    _dims[:] = [hi[2] - lo[2], hi[0] - lo[0], hi[1]]
    for part in (trailers, placed, access):
        lib.merge(n, part, turn=True, offset=SHIFT)


def check(a):
    length, width, height = _dims
    fails = []
    if abs(length - 27.07) > 0.05:
        fails.append(f"operating length {length:.3f}, want 27.07")
    if abs(width - 5.34) > 0.05:
        fails.append(f"operating width {width:.3f}, want 5.34")
    top = lib._bounds(a)[1][1]
    if not 4.22 <= top <= 4.30:
        fails.append(f"height {top:.3f}, limit 4.22..4.30")
    print(f"ASSET smt130 validation: length {length:.3f} width {width:.3f} height {top:.3f}")
    lib.check_package(a, "smt130", 20, 90, BEACON, fails)


ASSETS = {"smt130": {"fn": smt130, "check": check, "ao": 1024, "cull_down": ("smt130",),
                     "node_info": {"smt130": {"beacon": BEACON}}}}

if __name__ == "__main__":
    lib.main(ASSETS)

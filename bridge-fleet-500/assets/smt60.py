"""SMT60 class package, 5.7 MW: one trailer, 56 x 8.5 ft including everything.

Shape, equipment order and wrap follow the pictured unit (see ../SOURCES.md);
all sizes are estimates read from that one view. +z is the tractor end. The
picture does not show where the exhaust leaves, so no stack is modelled.
"""

import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from smt130 import tyre

PI = math.pi
BEACON = [0.0, 4.95, -3.0]
WALL = 1.262  # panel face; frames reach the 8.5 ft outline
FRONT, REAR, ROOF = 7.95, -8.44, 4.27
FLOOR, NECK = 1.06, 1.5  # box lower edge behind and over the gooseneck
AXLES = (-2.95, -4.18, -5.41, -6.64, -7.87)
JACK_Z = 2.3


def body(n):
    outline = [(REAR, FLOOR), (4.25, FLOOR), (4.93, NECK), (FRONT, NECK), (FRONT, ROOF - 0.05), (REAR, ROOF - 0.05)]
    lib.prism(n, "wrap", outline, 2 * WALL, plane="zy", bevel=0.012)
    lib.span(n, "wrap", (-WALL + 0.02, ROOF - 0.05, REAR + 0.02), (WALL - 0.02, ROOF, FRONT - 0.02), bevel=0.012)
    for s in (-1, 1):
        lib.span(n, "navy", (s * (WALL - 0.04), ROOF - 0.07, REAR), (s * (WALL + 0.012), ROOF - 0.015, FRONT), bevel=0)
        lib.span(n, "navy", (s * (WALL - 0.04), FLOOR - 0.02, REAR), (s * (WALL + 0.012), FLOOR + 0.04, 4.25), bevel=0)
        lib.span(n, "navy", (s * (WALL - 0.04), NECK - 0.02, 4.93), (s * (WALL + 0.012), NECK + 0.04, FRONT), bevel=0)
        for z in (REAR + 0.03, FRONT - 0.03):
            y0 = NECK if z > 0 else FLOOR
            lib.span(n, "navy", (s * (WALL - 0.05), y0, z - 0.03), (s * (WALL + 0.012), ROOF - 0.04, z + 0.03), bevel=0)


def on_side(n, material, s, z0, z1, y0, y1, d0=0.0, d1=0.02, micro=False):
    """Plate on a side wall, from depth d0 to d1 off the panel face."""
    lib.span(n, material, (s * (WALL + d0), y0, z0), (s * (WALL + d1), y1, z1), bevel=0, micro=micro)


def frame(n, material, s, z0, z1, y0, y1, t=0.05, d=0.028):
    for a, b, c, e in ((z0, z1, y1 - t, y1), (z0, z1, y0, y0 + t), (z0, z0 + t, y0 + t, y1 - t), (z1 - t, z1, y0 + t, y1 - t)):
        on_side(n, material, s, a, b, c, e, 0, d)


def handle(n, s, z, y, h=0.26):
    """Black oval recessed handle."""
    on_side(n, "rubber", s, z - 0.045, z + 0.045, y - h / 2, y + h / 2, 0.012, 0.026, micro=True)
    for e in (-h / 2, h / 2):
        lib.cyl(n, "rubber", (s * (WALL + 0.019), y + e, z), 0.045, 0.014, axis="x", seg=10, bevel=0, micro=True)
    on_side(n, "aluminium", s, z - 0.012, z + 0.012, y - h / 3, y + h / 3, 0.026, 0.031, micro=True)


def access_door(n, s, z0, z1, y0, y1, handles=(0.55,), latch=1):
    frame(n, "white_dark", s, z0, z1, y0, y1, t=0.04, d=0.024)
    on_side(n, "wrap", s, z0 + 0.04, z1 - 0.04, y0 + 0.04, y1 - 0.04, 0, 0.012)
    for f in handles:
        handle(n, s, (z0 + 0.16) if latch > 0 else (z1 - 0.16), y0 + (y1 - y0) * f)
    a = z1 - 0.05 if latch > 0 else z0
    for f in (0.12, 0.5, 0.88):
        y = y0 + (y1 - y0) * f
        on_side(n, "white", s, a, a + 0.05, y - 0.07, y + 0.07, 0.024, 0.032, micro=True)


def vent_plate(n, s, z0, z1, y0, y1):
    """Small pressed louvre plate: two columns of slots."""
    on_side(n, "white", s, z0, z1, y0, y1, 0, 0.022)
    rows = 3 if lib.LO() else 9
    w = (z1 - z0 - 0.08) / 2
    for c in range(2):
        a = z0 + 0.03 + c * (w + 0.02)
        for i in range(rows):
            y = y0 + 0.04 + (y1 - y0 - 0.08) * (i + 0.5) / rows
            on_side(n, "graphite", s, a, a + w, y - 0.009, y + 0.009, 0.022, 0.027)


def latch(n, s, z, y):
    on_side(n, "white", s, z - 0.085, z + 0.085, y - 0.055, y + 0.055, 0, 0.018, micro=True)
    on_side(n, "rubber", s, z - 0.05, z + 0.05, y - 0.022, y + 0.022, 0.018, 0.022, micro=True)


def mesh_intake(n, s, z0, z1, y0, y1):
    frame(n, "white", s, z0, z1, y0, y1)
    on_side(n, "louver", s, z0 + 0.05, z1 - 0.05, y0 + 0.05, y1 - 0.05, 0, 0.008)
    if lib.LO():
        return
    k = int((z1 - z0 - 0.1) / 0.09)
    for i in range(1, k):
        z = z0 + 0.05 + (z1 - z0 - 0.1) * i / k
        on_side(n, "graphite", s, z - 0.006, z + 0.006, y0 + 0.05, y1 - 0.05, 0.008, 0.014)
    for i in range(1, 8):
        y = y0 + 0.05 + (y1 - y0 - 0.1) * i / 8
        on_side(n, "graphite", s, z0 + 0.05, z1 - 0.05, y - 0.004, y + 0.004, 0.012, 0.018)


def bank(n, s, z0, z1, y0, y1, pitch=0.11):
    """Pale louvre bank: white blades with narrow dark gaps."""
    frame(n, "white", s, z0, z1, y0, y1, t=0.045)
    on_side(n, "graphite", s, z0 + 0.045, z1 - 0.045, y0 + 0.045, y1 - 0.045, 0, 0.006)
    if lib.LO():
        pitch *= 2.2
    k = max(2, int((y1 - y0 - 0.09) / pitch))
    step = (y1 - y0 - 0.09) / k
    for i in range(k):
        y = y0 + 0.045 + step * (i + 0.5)
        on_side(n, "white_dark", s, z0 + 0.045, z1 - 0.045, y - step * 0.33, y + step * 0.33, 0.006, 0.02)


def side(n, s):
    # front third: small louvre plates in pairs with their latches
    for z0, z1, y0 in ((4.95, 5.22, 2.73), (4.49, 4.77, 2.73), (4.95, 5.21, 2.14), (4.47, 4.74, 2.15), (3.91, 4.17, 2.43), (3.45, 3.71, 2.43)):
        vent_plate(n, s, z0, z1, y0, y0 + 0.47)
    for z, y in ((5.09, 3.34), (5.06, 2.0), (4.06, 3.03), (3.99, 1.68), (3.53, 1.68)):
        latch(n, s, z, y)
    on_side(n, "white", s, 4.71, 4.95, 2.0, 2.16, 0, 0.012, micro=True)
    on_side(n, "gold", s, 4.73, 4.93, 2.105, 2.145, 0.012, 0.015, micro=True)
    bank(n, s, 2.49, 2.76, 3.54, 4.01, 0.08)
    access_door(n, s, 1.69, 2.61, 1.24, 3.54, handles=(0.77, 0.15))
    # high open louvre box
    frame(n, "white", s, 0.89, 1.71, 3.22, 4.16, t=0.07)
    on_side(n, "rubber", s, 0.96, 1.64, 3.29, 4.09, 0, 0.006)
    for i in range(5):
        lib.box(n, "aluminium", (s * (WALL + 0.012), 3.36 + i * 0.16, 1.3), (0.012, 0.075, 0.66), bevel=0, rot=(0, 0, s * 0.3))
    mesh_intake(n, s, -1.28, 0.14, 3.42, 4.17)
    access_door(n, s, 0.41, 1.15, 1.24, 1.85, handles=(0.5,))
    on_side(n, "white_dark", s, 0.76, 0.8, 1.28, 1.81, 0.012, 0.024, micro=True)
    access_door(n, s, -0.2, 0.55, 1.22, 3.35, latch=-1)
    for y0, y1 in ((1.28, 1.95), (1.97, 2.64), (2.66, 3.33)):
        bank(n, s, -1.62, -0.26, y0, y1, 0.085)
    access_door(n, s, -2.94, -2.09, 1.22, 3.27, latch=-1)
    access_door(n, s, -4.66, -3.85, 1.22, 3.27, latch=-1)
    frame(n, "white_dark", s, -3.82, -3.0, 1.23, 1.78, t=0.04)
    on_side(n, "graphite", s, -3.6, -3.22, 1.34, 1.66, 0, 0.012, micro=True)
    for z0, z1 in ((-3.86, -2.5), (-5.22, -3.89), (-6.63, -5.25)):
        mesh_intake(n, s, z0, z1, 3.34, 4.14)
    bank(n, s, -7.54, -6.72, 3.16, 4.08, 0.09)
    bank(n, s, -8.43, -7.6, 3.17, 4.05, 0.09)
    bank(n, s, -8.0, -6.47, 1.18, 2.15, 0.09)
    # fixings along the panel joints
    for z in (5.38, 4.32, 2.82):
        for i in range(7):
            lib.cyl(n, "aluminium", (s * (WALL + 0.006), 1.7 + i * 0.38, z + 0.05), 0.016, 0.014, axis="x", seg=6, bevel=0, micro=True)


def front_end(n):
    z = FRONT

    def face(material, x0, x1, y0, y1, d0=0.0, d1=0.03, **kw):
        lib.span(n, material, (x0, y0, z + d0), (x1, y1, z + d1), bevel=0, **kw)

    # door with white frame and half-moon handle
    for x0, x1, y0, y1 in ((-0.45, 0.42, 3.86, 3.93), (-0.45, 0.42, 1.6, 1.67), (-0.45, -0.38, 1.67, 3.86), (0.35, 0.42, 1.67, 3.86)):
        face("white", x0, x1, y0, y1, d1=0.045)
    face("wrap", -0.38, 0.35, 1.67, 3.86, d1=0.022)
    half = [(0.3, 2.6), (0.3, 2.9)] + [(0.3 - 0.14 * math.sin(PI * i / 8), 2.75 + 0.15 * math.cos(PI * i / 8)) for i in range(1, 8)]
    lib.prism(n, "white", half, 0.02, plane="xy", at=z + 0.035, bevel=0)
    lib.box(n, "rubber", (0.235, 2.75, z + 0.05), (0.07, 0.17, 0.016), bevel=0)
    for y in (1.95, 2.75, 3.55):
        face("white_dark", -0.47, -0.43, y - 0.07, y + 0.07, 0.045, 0.05, micro=True)
    # control panel with its button column, and the junction box beside it
    face("aluminium", 0.44, 1.22, 1.62, 2.26, d1=0.12)
    face("white_dark", 0.48, 0.7, 1.67, 2.21, 0.12, 0.13)
    for i in range(5):
        lib.cyl(n, "graphite" if i else "red", (0.59, 1.74 + i * 0.1, z + 0.145), 0.028, 0.03, axis="z", seg=10, bevel=0, micro=True)
    face("white_dark", 0.74, 1.14, 1.72, 2.13, 0.12, 0.21)
    face("graphite", 0.9, 0.98, 1.86, 1.99, 0.21, 0.23, micro=True)
    # plate and warning sticker
    face("aluminium", 1.06, 1.22, 2.36, 2.54, d1=0.012, micro=True)
    face("gold", 0.5, 0.67, 3.42, 3.55, d1=0.008, micro=True)
    # floodlight over the door
    face("aluminium", -0.62, 0.02, 3.98, 4.2, 0.03, 0.16)
    face("glass", -0.57, -0.03, 4.01, 4.17, 0.16, 0.175)
    face("graphite", -0.34, -0.26, 4.2, 4.3, 0.0, 0.05)
    # beacon: orange-red cone on top, wire cage hanging below, on a pale bracket
    bx, bz = 0.88, z + 0.17
    face("aluminium", bx + 0.11, bx + 0.29, 3.9, 4.2, d1=0.025)
    face("aluminium", bx, bx + 0.15, 4.0, 4.08, 0.025, 0.17)
    lib.lathe(n, "red", [(0, 0.02), (0.05, 0.05), (0.2, 0.088)], (bx, 3.78, bz), axis="y", seg=14, cap0=True, cap1=True)
    lib.cyl(n, "red", (bx, 4.08, bz), 0.1, 0.2, seg=16, bevel=0)
    face("white_dark", bx - 0.06, bx + 0.02, 4.02, 4.14, 0.262, 0.274, micro=True)
    lib.cyl(n, "graphite", (bx, 4.2, bz), 0.115, 0.045, seg=16, bevel=0)
    lib.lathe(n, "red", [(0, 0.108), (0.07, 0.096), (0.15, 0.066), (0.2, 0.03), (0.215, 0.006)], (bx, 4.222, bz), axis="y", seg=16, cap1=True)
    for i in range(8):
        a = 2 * PI * i / 8
        dx, dz = math.cos(a), math.sin(a)
        lib.pipe(n, "steel_brushed", [(bx + 0.108 * dx, 3.98, bz + 0.108 * dz), (bx + 0.092 * dx, 3.86, bz + 0.092 * dz), (bx + 0.035 * dx, 3.76, bz + 0.035 * dz)], 0.007, seg=5, bend=0.05, micro=True)
    for y, r in ((3.93, 0.102), (3.85, 0.09), (3.78, 0.05)):
        lib.ring_band(n, "steel_brushed", (bx, y, bz), r - 0.006, r + 0.008, 0.012, axis="y", seg=16, micro=True)
    # junction box on the door head
    face("white_dark", 0.43, 0.57, 3.72, 3.92, d1=0.09, micro=True)
    # whip antennas at the top edge and their cables
    for x, lean in ((-1.16, -0.05), (-0.86, 0.02), (0.36, 0.0), (1.1, 0.04)):
        lib.cyl(n, "graphite", (x, 4.22, z + 0.05), 0.03, 0.1, seg=8, bevel=0, micro=True)
        lib.rod(n, "white", (x, 4.26, z + 0.05), (x + lean, 4.66, z + 0.07), 0.014, seg=5)
    # cables stay above the lettering: antenna to floodlight, beacon to the door head
    lib.pipe(n, "rubber", [(-1.16, 4.2, z + 0.05), (-0.95, 4.02, z + 0.035), (-0.72, 4.0, z + 0.035), (-0.6, 4.08, z + 0.05)], 0.012, seg=5, micro=True)
    lib.pipe(n, "rubber", [(bx, 3.76, bz), (0.7, 3.74, z + 0.035), (0.56, 3.84, z + 0.05)], 0.012, seg=5, micro=True)
    # aluminium ladder leaning out from the sill to the ground
    for x in (-0.3, 0.26):
        lib.rod(n, "aluminium", (x, 0.04, 8.48), (x, 1.66, 7.98), 0.028, seg=6)
        lib.box(n, "rubber", (x, 0.02, 8.48), (0.09, 0.04, 0.08), bevel=0)
    for i in range(1, 8):
        f = i / 8
        lib.box(n, "aluminium", (-0.02, 0.03 + 1.63 * f, 8.48 - 0.5 * f), (0.56, 0.03, 0.08), bevel=0)


def underframe(n):
    # gooseneck: black channels, cross members and slanted braces
    for x in (-0.72, 0.72):
        lib.span(n, "rubber", (x - 0.08, NECK - 0.17, 4.6), (x + 0.08, NECK, FRONT - 0.05))
        lib.prism(n, "rubber", [(3.7, 0.55), (4.2, 0.55), (5.5, NECK - 0.16), (4.9, NECK - 0.16)], 0.14, plane="zy", at=x)
        for a, b in (((5.2, NECK - 0.15), (6.0, 1.0)), ((6.0, 1.0), (6.8, NECK - 0.15))):
            lib.rod(n, "rubber", (x, a[1], a[0]), (x, b[1], b[0]), 0.05, seg=6)
        lib.rod(n, "rubber", (x, 1.0, 4.4), (x, 1.0, 6.0), 0.055, seg=6)
    for z in (5.3, 6.2, 7.1, 7.82):
        lib.box(n, "graphite", (0, NECK - 0.09, z), (2.2, 0.12, 0.1), bevel=0)
    for s in (-1, 1):
        lib.span(n, "rubber", (s * (WALL - 0.1), NECK - 0.14, 4.9), (s * (WALL - 0.02), NECK - 0.02, FRONT - 0.05))
        # angled box with a round fan grille
        lib.prism(n, "rubber", [(3.55, 0.38), (4.75, 0.38), (5.02, 0.66), (5.02, 1.06), (3.55, 1.06)], 0.56, plane="zy", at=s * 0.95)
        fz, fy, r = 4.4, 0.72, 0.3
        lib.cyl(n, "graphite", (s * 1.235, fy, fz), r, 0.012, axis="x", seg=24, bevel=0)
        for k in (1.0, 0.76, 0.52, 0.28):
            lib.ring_band(n, "white_dark", (s * 1.248, fy, fz), r * k - 0.012, r * k, 0.012, axis="x", seg=24, micro=k < 0.9)
        for i in range(4):
            a = PI * i / 4
            dy, dz = r * math.sin(a), r * math.cos(a)
            lib.rod(n, "white_dark", (s * 1.256, fy - dy, fz - dz), (s * 1.256, fy + dy, fz + dz), 0.007, seg=4)
        # trapezoid bracket and heavy jack on a wide square plate
        x = s * 0.93
        lib.prism(n, "rubber", [(JACK_Z - 0.42, FLOOR), (JACK_Z + 0.42, FLOOR), (JACK_Z + 0.2, 0.66), (JACK_Z - 0.2, 0.66)], 0.34, plane="zy", at=x)
        lib.box(n, "rubber", (x, 0.45, JACK_Z), (0.22, 0.56, 0.22))
        lib.cyl(n, "graphite", (x, 0.13, JACK_Z), 0.085, 0.14, seg=10, bevel=0)
        lib.box(n, "rubber", (x, 0.035, JACK_Z), (0.66, 0.07, 0.66), bevel=0.012)
        lib.cyl(n, "steel_brushed", (s * 1.05, 0.55, JACK_Z), 0.05, 0.06, axis="x", seg=10, bevel=0, micro=True)
        # black skirt with latches
        lib.span(n, "rubber", (s * 0.98, 0.34, -1.82), (s * 1.24, FLOOR, 1.72), bevel=0.025)
        for z in (-1.2, -0.3, 0.6, 1.4):
            lib.box(n, "aluminium", (s * 1.247, 0.8, z), (0.014, 0.1, 0.1), bevel=0, micro=True)
        lib.box(n, "graphite", (s * 1.247, 0.66, 0.15), (0.012, 0.5, 0.02), bevel=0, micro=True)
        lib.box(n, "aluminium", (s * 1.255, 0.92, 1.3), (0.03, 0.12, 0.4), bevel=0, micro=True)
    lib.pipe(n, "steel_brushed", [(0.95, 1.0, 3.45), (0.95, 0.72, 3.3), (0.95, 0.72, 2.9)], 0.07, seg=8, micro=True)


def running_gear(n):
    for x in (-0.55, 0.55):
        lib.span(n, "graphite", (x - 0.07, 0.62, REAR + 0.1), (x + 0.07, FLOOR, 3.7))
    lib.span(n, "graphite", (-1.2, FLOOR - 0.06, REAR + 0.05), (1.2, FLOOR, 4.2), bevel=0)
    for z in AXLES:
        for s in (-1, 1):
            if lib.LO():
                lib.cyl(n, "rubber", (s * 0.95, 0.5, z), 0.5, 0.62, axis="x", seg=24, bevel=0)
                lib.cyl(n, "aluminium", (s * 1.265, 0.5, z), 0.29, 0.01, axis="x", seg=20, bevel=0)
            else:
                tyre(n, s * 1.115, 0.5, z, s, seg=16)
                tyre(n, s * 0.79, 0.5, z, s, detail=False, seg=16)
            lib.box(n, "graphite", (s * 0.55, 0.62, z), (0.12, 0.3, 0.16), bevel=0, micro=True)
        lib.cyl(n, "graphite", (0, 0.5, z), 0.08, 1.9, axis="x", seg=8, bevel=0)
    lib.box(n, "rubber", (0, 0.8, REAR + 0.08), (2.3, 0.28, 0.14))
    for s in (-1, 1):
        lib.box(n, "red", (s * 0.95, 0.82, REAR + 0.008), (0.2, 0.09, 0.012), bevel=0, micro=True)
        lib.box(n, "gold", (s * (WALL + 0.014), FLOOR - 0.07, -2.0), (0.014, 0.09, 0.13), bevel=0, micro=True)


def smt60(a):
    n = a.node("smt60")
    body(n)
    for s in (-1, 1):
        side(n, s)
    front_end(n)
    lib.door(n, (0.0, 2.35, REAR), "-z", 1.0, 2.1, panel="wrap", trim="white_dark")
    underframe(n)
    running_gear(n)


def check(a):
    lib.check_package(a, "smt60", 8.5, 56, BEACON)


ASSETS = {"smt60": {"fn": smt60, "check": check, "ao": 1024,
                    "node_info": {"smt60": {"beacon": BEACON}}}}

if __name__ == "__main__":
    lib.main(ASSETS)

"""Hand-drawn capitals for the wraps, so that no font file or font licence is
involved: a heavy condensed sans for the slogans and a Roman serif for the
wordmark, plus the emblem. Cap height is 100 units, y down.

Every shape is a list of (polygon, ink) steps: ink 0 cuts a counter."""

import math


def rect(x0, y0, x1, y1, ink=1):
    return ([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], ink)


def poly(*pts, ink=1):
    return (list(pts), ink)


def rbox(x0, y0, x1, y1, r, left=True, right=True, ink=1):
    """Rounded rectangle; left or right corners may stay square."""
    pts = []
    for cx, cy, a0, on, corner in (
        (x1 - r, y0 + r, -90, right, (x1, y0)), (x1 - r, y1 - r, 0, right, (x1, y1)),
        (x0 + r, y1 - r, 90, left, (x0, y1)), (x0 + r, y0 + r, 180, left, (x0, y0)),
    ):  # fmt: skip
        if on:
            pts += [(cx + r * math.cos(math.radians(a0 + i * 15)), cy + r * math.sin(math.radians(a0 + i * 15))) for i in range(7)]
        else:
            pts.append(corner)
    return (pts, ink)


# ------------------------------------------------------------ condensed sans
def _sans():
    S = 17
    o = [rbox(0, 0, 50, 100, 21), rbox(S, 16, 50 - S, 84, 8, ink=0)]
    p = [rect(0, 0, S, 100), rbox(0, 0, 48, 61, 17, left=False), rbox(S, 16, 48 - S, 45, 6, left=False, ink=0)]
    g = {
        "I": (18, [rect(0, 0, 18, 100)]),
        "L": (40, [rect(0, 0, S, 100), rect(0, 83, 40, 100)]),
        "E": (42, [rect(0, 0, S, 100), rect(0, 0, 42, 17), rect(0, 41, 39, 58), rect(0, 83, 42, 100)]),
        "F": (41, [rect(0, 0, S, 100), rect(0, 0, 41, 17), rect(0, 42, 38, 59)]),
        "T": (48, [rect(0, 0, 48, 17), rect(15.5, 0, 32.5, 100)]),
        "H": (50, [rect(0, 0, S, 100), rect(33, 0, 50, 100), rect(0, 41, 50, 58)]),
        "N": (51, [rect(0, 0, S, 100), rect(34, 0, 51, 100), poly((0, 0), (18, 0), (51, 100), (33, 100))]),
        "M": (68, [rect(0, 0, S, 100), rect(51, 0, 68, 100), poly((0, 0), (20, 0), (34, 48), (48, 0), (68, 0), (41, 76), (27, 76))]),
        "V": (52, [poly((0, 0), (18, 0), (26, 70), (34, 0), (52, 0), (36, 100), (16, 100))]),
        "W": (76, [poly((0, 0), (16, 0), (23, 68), (31, 0), (45, 0), (53, 68), (60, 0), (76, 0), (64, 100), (45, 100), (38, 36), (31, 100), (12, 100))]),
        "Y": (52, [poly((0, 0), (19, 0), (26, 34), (33, 0), (52, 0), (34.5, 62), (34.5, 100), (17.5, 100), (17.5, 62))]),
        "O": (50, o),
        "C": (49, [rbox(0, 0, 49, 100, 21), rbox(S, 16, 32, 84, 8, ink=0), rect(30, 34, 50, 66, ink=0)]),
        "D": (50, [rbox(0, 0, 50, 100, 21, left=False), rbox(S, 16, 33, 84, 8, left=False, ink=0)]),
        "P": (48, p),
        "R": (50, p + [poly((17, 52), (35, 52), (50, 100), (32, 100))]),
        "?": (46, [rbox(0, 0, 46, 62, 18), rbox(S, 16, 29, 46, 6, ink=0), rect(-1, 27, S, 63, ink=0), rect(15, 55, 32, 74), rect(15, 83, 32, 100)]),
        ".": (17, [rect(0, 83, 17, 100)]),
        " ": (22, []),
    }  # fmt: skip
    return g


SANS = _sans()


# ------------------------------------------------------------ Roman serif
def _serif(x0, x1, y, up):
    """Bracketed serif for a stem spanning x0..x1, foot (up) or head."""
    d = -1 if up else 1
    return poly((x0 - 9, y), (x1 + 9, y), (x1 + 9, y + 3 * d), (x1 + 1.5, y + 5.5 * d), (x1, y + 11 * d),
                (x0, y + 11 * d), (x0 - 1.5, y + 5.5 * d), (x0 - 9, y + 3 * d))  # fmt: skip


def _arc(cx, cy, rx, ry, a0, a1, thick_side, thick_end, shift=0.0, k=48):
    """Ring arc with vertical-stress contrast: thick at the sides, thin top and bottom.
    Angles in degrees, y down."""
    outer, inner = [], []
    for i in range(k + 1):
        a = math.radians(a0 + (a1 - a0) * i / k)
        c, s = math.cos(a), math.sin(a)
        outer.append((cx + rx * c, cy + ry * s))
        inner.append((cx + shift * s * s + (rx - thick_side) * c, cy + (ry - thick_end) * s))
    return poly(*outer, *reversed(inner))


def _roman():
    T, t = 14, 7  # thick and thin strokes

    def stem(x):
        return [rect(x, 0, x + T, 100), _serif(x, x + T, 100, True), _serif(x, x + T, 0, False)]

    def arm(y0, y1, x1, spur):
        out = [rect(9 + T - 1, y0, x1, y1)]
        if spur > 0:  # spur hanging from a top arm, or rising from a bottom arm
            out.append(poly((x1 - 9, y1), (x1, y0), (x1 + 3, y0 + spur)) if y0 < 50 else poly((x1 - 9, y0), (x1, y1), (x1 + 3, y1 - spur)))
        return out

    bowl = [rect(22, 0, 34, t), rect(22, 50, 34, 50 + t), _arc(33, 28.5, 29, 28.5, -90, 90, 14, t)]
    return {
        "L": (60, stem(9) + arm(100 - t, 100, 56, 27)),
        "I": (32, stem(9)),
        "F": (56, stem(9) + arm(0, t, 52, 27) + [rect(22, 46, 43, 46 + t), poly((43, 34), (45, 34), (45, 66), (43, 66), (38, 49.5))]),
        "E": (62, stem(9) + arm(0, t, 53, 26) + [rect(22, 46, 43, 46 + t), poly((43, 34), (45, 34), (45, 66), (43, 66), (38, 49.5))] + arm(100 - t, 100, 57, 27)),
        "C": (74, [_arc(40, 50, 39, 51, 42, 318, 15, 8), poly((60, 9), (71, 0), (73, 29), (68, 29)), poly((64, 89), (72, 73), (69, 84))]),
        "O": (82, [_arc(41, 50, 40, 51, 0, 180, 15, 7.5), _arc(41, 50, 40, 51, 180, 360, 15, 7.5)]),
        "Y": (70, [poly((3, 0), (19, 0), (43, 50), (33, 56)), poly((57, 0), (65, 0), (40, 52), (35, 46)), rect(29, 50, 43, 100),
                   _serif(29, 43, 100, True), rect(0, 0, 25, 5), rect(50, 0, 71, 5)]),
        "P": (64, stem(9) + bowl),
        "R": (72, stem(9) + bowl + [poly((28, 55), (44, 55), (68, 95), (74, 97), (74, 100), (54, 100))]),
        "W": (110, [poly((3, 0), (19, 0), (35, 76), (31, 101)), poly((31, 101), (35, 76), (55, 16), (58, 26)),
                    poly((46, 0), (63, 0), (80, 76), (76, 101)), poly((76, 101), (80, 76), (100, 0), (107, 0)),
                    rect(0, 0, 25, 5), rect(43, 0, 66, 5), rect(91, 0, 112, 5)]),
        " ": (30, []),
    }  # fmt: skip


ROMAN = _roman()


# ------------------------------------------------------------ emblem
def emblem():
    """Unit emblem (radius 1, y down): a ring broken by six jagged notches round
    a disc that a lightning bolt splits from the top."""

    def circle(r, ink, k=96):
        return poly(*[(r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for i in range(k)], ink=ink)

    def at(deg, r):  # degrees counterclockwise from three o'clock
        a = math.radians(deg)
        return (r * math.cos(a), -r * math.sin(a))

    steps = [circle(1.0, 1), circle(0.775, 0), circle(0.715, 1)]
    for deg in (84, 26, 326, 268, 207, 148):
        # a zigzag slit: in from the rim, a sideways barb, in to the inner edge
        line = [(deg + 5, 1.08), (deg - 6, 0.885), (deg + 4, 0.915), (deg - 3, 0.74)]
        half = 2.6
        steps.append(poly(*[at(d + half / r, r) for d, r in line], *[at(d - half / r, r) for d, r in reversed(line)], ink=0))
    bolt = [(-0.17, -1.0), (0.09, -0.9), (-0.01, -0.34), (0.30, -0.34), (-0.20, 0.64), (-0.01, -0.07), (-0.33, -0.07)]
    steps.append(poly(*bolt, ink=0))
    return steps

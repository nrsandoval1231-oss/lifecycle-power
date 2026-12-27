"""Where each wrapped face of a package lands in its wrap image.

Shared by the Blender build (UV1) and wrap_art.py (the artwork), so it is plain
Python with no imports. glTF coordinates, metres.

A view is a rectangle of the wrap image showing one side of one body as seen from
outside: s runs screen-left to screen-right, t screen-up. Painting in view space
is what keeps lettering readable, never mirrored, on both sides.
"""

# how far outside its view (metres) a face may reach before the build fails
TOLERANCE = 0.06

# s and t for each view kind, from a point (x, y, z)
AXES = {
    "px": lambda p: (-p[2], p[1]),  # side seen from +x
    "mx": lambda p: (p[2], p[1]),  # side seen from -x
    "front": lambda p: (p[0], p[1]),  # end seen from +z
    "rear": lambda p: (-p[0], p[1]),  # end seen from -z
    "top+x": lambda p: (p[2], p[0]),  # roof from above, top of the art toward +x
    "top-x": lambda p: (-p[2], -p[0]),
}


def view(kind, rect, s, t):
    return {"kind": kind, "rect": rect, "s": s, "t": t}


def body(x0, x1, z0, z1, views):
    return {"box": (x0, x1, z0, z1), "cx": (x0 + x1) / 2, "views": views}


def sides(z0, z1, t0, t1, px, mx):
    """The two side views of a body that runs from z0 to z1."""
    return {"px": view("px", px, (-z1, -z0), (t0, t1)), "mx": view("mx", mx, (z0, z1), (t0, t1))}


LAYOUT = {
    "smt60": {
        "size": (2048, 1152),
        "bodies": [
            body(-1.3, 1.3, -8.55, 7.95, {
                "px": view("px", (0, 0, 2048, 392), (-7.95, 8.5), (1.0, 4.3)),
                "mx": view("mx", (0, 392, 2048, 392), (-8.5, 7.95), (1.0, 4.3)),
                "front": view("front", (0, 784, 300, 368), (-1.3, 1.3), (1.0, 4.3)),
                "rear": view("rear", (300, 784, 300, 368), (-1.3, 1.3), (1.0, 4.3)),
            }),
        ],
    },
    "smt130": {
        "size": (2048, 2048),
        "bodies": [
            # turbine trailer, then generator trailer
            body(-2.67, 0.38, -0.05, 13.46, {
                "px": view("px", (0, 0, 2048, 400), (-13.46, 0.05), (1.5, 4.3)),
                "mx": view("mx", (0, 400, 2048, 400), (-0.05, 13.46), (1.5, 4.3)),
            }),
            body(-2.67, 0.38, -13.1, -0.05, {
                "px": view("px", (0, 800, 2048, 400), (0.05, 13.1), (1.5, 4.3)),
                "mx": view("mx", (0, 1200, 2048, 400), (-13.1, -0.05), (1.5, 4.3)),
                "top": view("top+x", (0, 1600, 2048, 448), (-13.1, -0.05), (-2.67, 0.38)),
            }),
        ],
    },
    "m35": {
        "size": (2048, 1408),
        "bodies": [
            # turbine enclosure, generator enclosure, control house
            body(-4.07, -0.73, -0.6, 8.2, sides(-0.6, 8.2, 1.6, 4.9, (0, 768, 1024, 376), (1024, 768, 1024, 376))),
            body(-4.05, -0.75, -15.0, -1.7, sides(-15.0, -1.7, 1.6, 4.65, (0, 0, 2048, 384), (0, 384, 2048, 384))),
            body(2.4, 5.3, 1.2, 15.6, sides(1.2, 15.6, 1.4, 4.5, (0, 1144, 1024, 264), (1024, 1144, 1024, 264))),
        ],
    },
}


def view_for(name, centre, normal):
    """(view, pinned t or None) for a wrapped face."""
    bodies = LAYOUT[name]["bodies"]

    def away(b):
        x0, x1, z0, z1 = b["box"]
        return max(x0 - centre[0], centre[0] - x1, 0) + max(z0 - centre[2], centre[2] - z1, 0)

    b = min(bodies, key=away)
    v = b["views"]
    side = v["px" if centre[0] >= b["cx"] else "mx"]
    ax, ay, az = (abs(c) for c in normal)
    if ay >= max(ax, az):
        if "top" in v:
            return v["top"], None
        # a roof without its own art repeats the colour just under the eaves
        return side, side["t"][1] - 0.04
    if az > ax:
        x0, x1, z0, z1 = b["box"]
        end = "front" if normal[2] > 0 else "rear"
        if end in v and abs(centre[2] - (z1 if normal[2] > 0 else z0)) < 0.7:
            return v[end], None
    return side, None


def uv(name, view_, pin, p):
    """glTF texture coordinates (v down) of point p in the wrap image."""
    W, H = LAYOUT[name]["size"]
    s, t = AXES[view_["kind"]](p)
    if pin is not None:
        t = pin
    x, y, w, h = view_["rect"]
    s0, s1 = view_["s"]
    t0, t1 = view_["t"]
    # a pinned t samples a strip on purpose; anything else off the art is a layout error
    over = max(s0 - s, s - s1, 0 if pin is not None else max(t0 - t, t - t1))
    if over > TOLERANCE:
        raise ValueError(f"{name}: point {tuple(round(c, 3) for c in p)} is {over:.3f} m outside its {view_['kind']} wrap view")
    a = min(max((s - s0) / (s1 - s0), 0.0), 1.0)
    b = min(max((t1 - t) / (t1 - t0), 0.0), 1.0)
    return ((x + 1 + a * (w - 2)) / W, (y + 1 + b * (h - 2)) / H)

"""Model the studio furniture and save StudioInterior.blend plus public/interior.glb.

blender --background --factory-startup --python-exit-code 1 --python assets/build_interior.py

Helpers take the game's axes (x right, y up, z toward the viewer) and convert to
Blender's. Every prop is one object whose origin matches the group that
app/room.ts mounts it on. Materials named "Paint #rrggbb" are swapped at load
time for the game's own finishes, so timber and cloth share one grain.
Options after "--": --preview <folder> --no-export
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ROOT = Path(__file__).resolve().parents[1]
pi = math.pi
rng = np.random.default_rng(11)

OAK, ASH, WALNUT = "Paint #d0aa80", "Paint #e3bd91", "Paint #795337"
INK, CREAM, BRASS = "Paint #292130", "Paint #ffe4ae", "Paint #d49543"
LINEN, HEM = "Paint #e4d6c6", "Paint #b59980"

# name: colour, roughness, metalness
SURFACES = {
    "Leather": ("#7b3f26", 0.42, 0),
    "Leather seam": ("#4d2415", 0.6, 0),
    "Steel": ("#c9c6c1", 0.24, 0.9),
    "Black steel": ("#24211f", 0.42, 0.5),
    "Graphite": ("#2f2d30", 0.5, 0.1),
    "Keycap": ("#efe3cd", 0.55, 0),
    "Keycap accent": ("#c98b4e", 0.55, 0),
    "Ceramic": ("#f4ead9", 0.28, 0),
    "Glaze": ("#2f6a66", 0.25, 0),
    "Coffee": ("#3a1d10", 0.3, 0),
    "Cabinet": ("#efe4d6", 0.5, 0),
    "Cabinet gap": ("#5b4a3e", 0.9, 0),
    "Curtain": ("#d9c6ab", 0.95, 0),
    "Lampshade": ("#f3dcb4", 0.9, 0),
    "Bed bolster": ("#a9573d", 0.95, 0),
    "Bed cushion": ("#e9bd8c", 0.95, 0),
    "Desk mat": ("#3a3435", 0.9, 0),
    "Paper": ("#f3e7d2", 0.9, 0),
    "Cover": ("#ffffff", 0.7, 0),
    "Print teal": ("#3f6f6b", 0.9, 0),
    "Print clay": ("#c0694a", 0.9, 0),
    "Print sand": ("#ead9bd", 0.9, 0),
    "Beans": ("#4a2a1a", 0.7, 0),
    "Smoked glass": ("#6d5648", 0.12, 0.1),
    "Travertine": ("#d6c3a9", 0.7, 0),
    "Slate": ("#4b4744", 0.6, 0),
    "Soot": ("#2b2320", 0.95, 0),
    "Bark": ("#6a4a33", 0.95, 0),
    "Cut wood": ("#dcb27c", 0.85, 0),
    "Briar": ("#6e2f1a", 0.25, 0),
    "Tobacco": ("#2a160c", 0.95, 0),
}


def linear(value):
    c = [int(value[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def surface(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    color, rough, metal = SURFACES.get(name, (name[-7:], 0.55, 0))
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*linear(color), 1)
    mat.diffuse_color = (*linear(color), 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    return mat


def frame(x=0, y=0, z=0, rx=0, ry=0, rz=0):
    return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), "XYZ").to_matrix().to_4x4()


class Prop:
    def __init__(self, name):
        self.name, self.bm, self.slots = name, bmesh.new(), []
        self.base = Matrix.Identity(4)

    def add(self, paint, points, faces, at=None):
        if paint not in self.slots:
            self.slots.append(paint)
        slot = self.slots.index(paint)
        m = self.base @ (at or Matrix.Identity(4))
        verts = [self.bm.verts.new(m @ Vector(p)) for p in points]
        for f in faces:
            try:
                face = self.bm.faces.new([verts[i] for i in f])
            except ValueError:
                continue
            face.material_index, face.smooth = slot, True

    def solid(self, paint, bm, at=None):
        bm.verts.index_update()
        self.add(paint, [v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], at)
        bm.free()

    def box(self, paint, x, y, z, w, h, d, r=0.01, at=None, segments=2, turn=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
        if r:
            r = min(r, 0.49 * min(w, h, d))
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=segments, profile=0.5, affect="EDGES")
        self.solid(paint, bm, (at or Matrix.Identity(4)) @ frame(x, y, z, *turn))

    def cushion(self, paint, x, y, z, w, h, d, at=None, puff=0.35, n=14, buttons=0, turn=(0, 0, 0)):
        """An upholstered pad with soft corners, a crown and optional button dimples."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
        for v in bm.verts:
            p = np.array(v.co)
            # A superellipsoid keeps the sides full while rounding every edge.
            size = (abs(p) ** 7).sum() ** (1 / 7)
            p = p / size
            crown = 1 + puff * (1 - p[0] ** 2) * (1 - p[2] ** 2)
            dent = 0
            for i in range(buttons):
                bx = (i - (buttons - 1) / 2) * 2 / max(1, buttons)
                dent += 0.5 * math.exp(-(((p[0] - bx) / 0.17) ** 2 + (p[2] / 0.2) ** 2))
            v.co = (p[0] * w / 2, p[1] * h / 2 * (crown - dent), p[2] * d / 2)
        self.solid(paint, bm, (at or Matrix.Identity(4)) @ frame(x, y, z, *turn))

    def lathe(self, paint, x, y, z, profile, seg=32, at=None, sx=1, sz=1):
        points, faces = [], []
        for r, h in profile:
            for j in range(seg):
                a = 2 * pi * j / seg
                points.append((r * math.sin(a) * sx, h, r * math.cos(a) * sz))
        for i in range(len(profile) - 1):
            for j in range(seg):
                k = (j + 1) % seg
                faces.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
        if profile[0][0] > 1e-4:
            faces.append(list(range(seg))[::-1])
        if profile[-1][0] > 1e-4:
            faces.append([(len(profile) - 1) * seg + j for j in range(seg)])
        self.add(paint, points, faces, (at or Matrix.Identity(4)) @ frame(x, y, z))

    def tube(self, paint, path, r, seg=10, at=None, steps=8, closed=False):
        pts = [Vector(p) for p in path]
        line = []
        if len(pts) == 2:
            line = pts
        else:
            last = len(pts) if closed else len(pts) - 1
            for i in range(last):
                ring = lambda k: pts[k % len(pts)] if closed else pts[max(0, min(len(pts) - 1, k))]
                a, b, c, d = (ring(i + k) for k in (-1, 0, 1, 2))
                for s in range(steps):
                    t = s / steps
                    line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
            if not closed:
                line.append(pts[-1])
        points, faces, n = [], [], len(line)
        side = None
        for i, p in enumerate(line):
            t = (line[(i + 1) % n] if closed or i < n - 1 else p) - (line[i - 1] if closed or i else p)
            t.normalize()
            if side is None:
                side = t.orthogonal().normalized()
            side = (side - t * side.dot(t)).normalized()
            up = t.cross(side)
            for j in range(seg):
                a = 2 * pi * j / seg
                points.append(p + (side * math.cos(a) + up * math.sin(a)) * r)
        for i in range(n if closed else n - 1):
            for j in range(seg):
                k, m = (j + 1) % seg, (i + 1) % n
                faces.append((i * seg + j, i * seg + k, m * seg + k, m * seg + j))
        if not closed:
            faces += [list(range(seg))[::-1], [(n - 1) * seg + j for j in range(seg)]]
        self.add(paint, points, faces, at)

    def sheet(self, paint, func, nu, nv, thick, at=None):
        """A bent panel from func(u, v) with u and v in 0..1, given real thickness."""
        bm = bmesh.new()
        grid = [[bm.verts.new(func(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
        bm.normal_update()
        if thick:
            bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        self.solid(paint, bm, at)

    def finish(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.transform(Matrix.Rotation(pi / 2, 4, "X"))
        self.bm.to_mesh(mesh)
        self.bm.free()
        for paint in self.slots:
            mesh.materials.append(surface(paint))
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        # Hard edges stay crisp while curved panels shade smoothly.
        mesh.set_sharp_from_angle(angle=math.radians(38))
        return obj


for item in list(bpy.data.objects):
    bpy.data.objects.remove(item)
props = []


# ------------------------------------------------------------ lounge chair
def ply(width, depth, curl, lip):
    """A moulded plywood shell, curling up at the sides and both ends."""

    def point(u, v):
        s, t = 2 * u - 1, 2 * v - 1
        corner = 1 - 0.09 * abs(s) ** 4 - 0.07 * abs(t) ** 6
        return Vector((s * width / 2 * (1 - 0.08 * abs(t) ** 4), curl * abs(s) ** 2.6 + lip * abs(t) ** 4, t * depth / 2 * corner))

    return point


def shell(p, at, w, d, buttons=2):
    p.sheet(WALNUT, ply(w, d, 0.13, 0.035), 18, 12, 0.035, at)
    p.cushion("Leather", 0, 0.105, 0, w * 0.86, 0.17, d * 0.9, at, 0.32, 14, buttons)
    outline = []
    for i in range(24):
        a = 2 * pi * i / 24
        c, s = math.cos(a), math.sin(a)
        outline.append((w * 0.425 * math.copysign(abs(c) ** 0.42, c), 0.105, d * 0.445 * math.copysign(abs(s) ** 0.42, s)))
    p.tube("Leather seam", outline, 0.009, 6, at, 2, True)


p = Prop("Lounge")
shell(p, frame(0, 0.50, 0.05, -0.12), 1.06, 0.92)
shell(p, frame(0, 0.94, -0.46, 1.20), 1.04, 0.60)
shell(p, frame(0, 1.44, -0.68, 1.12), 0.98, 0.50)
for s in (-1, 1):
    p.cushion("Leather", s * 0.565, 0.79, -0.02, 0.15, 0.09, 0.60, None, 0.3, 8, turn=(0.14, 0, 0))
    p.tube("Black steel", [(s * 0.55, 0.75, -0.22), (s * 0.52, 0.60, -0.30), (s * 0.40, 0.50, -0.30)], 0.02)
    p.tube("Black steel", [(s * 0.24, 0.47, -0.22), (s * 0.24, 0.66, -0.42), (s * 0.24, 1.08, -0.565), (s * 0.24, 1.52, -0.765)], 0.022)
p.lathe("Black steel", 0, 0, 0, [(0.10, 0.10), (0.06, 0.16), (0.05, 0.36), (0.17, 0.43), (0.17, 0.455)], 24)
for i in range(5):
    a = 2 * pi * i / 5 + 0.3
    c, s = math.sin(a), math.cos(a)
    p.tube("Steel", [(0, 0.15, 0), (c * 0.28, 0.10, s * 0.28), (c * 0.52, 0.035, s * 0.52)], 0.027)
    p.lathe("Black steel", c * 0.52, 0, s * 0.52, [(0.04, 0), (0.04, 0.03)], 14)
props.append(p.finish())

p = Prop("Ottoman")
shell(p, frame(0, 0.42, 0, 0.05), 0.86, 0.66)
p.lathe("Black steel", 0, 0, 0, [(0.08, 0.09), (0.05, 0.14), (0.045, 0.32), (0.13, 0.385), (0.13, 0.40)], 24)
for i in range(4):
    a = 2 * pi * i / 4 + pi / 4
    c, s = math.sin(a), math.cos(a)
    p.tube("Steel", [(0, 0.13, 0), (c * 0.22, 0.09, s * 0.22), (c * 0.40, 0.03, s * 0.40)], 0.024)
    p.lathe("Black steel", c * 0.40, 0, s * 0.40, [(0.036, 0), (0.036, 0.026)], 14)
props.append(p.finish())

# ------------------------------------------------- side table and floor lamp
def round_table(name, top):
    p = Prop(name)
    p.lathe(WALNUT, 0, top, 0, [(0.0, 0), (0.30, 0), (0.345, 0.018), (0.35, 0.034), (0.338, 0.05), (0, 0.05)], 48)
    for i in range(3):
        a = 2 * pi * i / 3
        c, s = math.sin(a), math.cos(a)
        p.tube(WALNUT, [(c * 0.20, top, s * 0.20), (c * 0.33, 0.0, s * 0.33)], 0.021)
    p.tube(BRASS, [(0.255 * math.sin(2 * pi * i / 24), top * 0.55, 0.255 * math.cos(2 * pi * i / 24)) for i in range(24)], 0.009, 8, None, 2, True)
    return p


p = round_table("SideTable", 0.66)
for i, (c, w) in enumerate([("Print teal", 0.34), ("Print clay", 0.30)]):
    p.box(c, -0.07, 0.735 + i * 0.052, 0.03, w, 0.05, 0.24, 0.008, turn=(0, 0.3 - i * 0.35, 0))
p.lathe("Ceramic", 0.17, 0.71, -0.07, [(0.045, 0), (0.062, 0.02), (0.068, 0.13), (0.062, 0.13), (0.056, 0.03), (0, 0.03)], 24)
p.lathe("Coffee", 0.17, 0.71, -0.07, [(0, 0.11), (0.06, 0.11)], 24)
props.append(p.finish())
props.append(round_table("FireTable", 0.79).finish())

p = Prop("FloorLamp")
p.lathe("Black steel", 0, 0, 0, [(0.0, 0), (0.25, 0), (0.255, 0.018), (0.24, 0.034), (0.03, 0.05), (0.02, 0.09)], 40)
p.tube(BRASS, [(0, 0.05, 0), (0, 2.06, 0)], 0.019, 14)
p.lathe(BRASS, 0, 1.18, 0, [(0.019, 0), (0.034, 0.012), (0.034, 0.05), (0.019, 0.062)], 18)
p.lathe(BRASS, 0, 2.0, 0, [(0.02, 0), (0.05, 0.03), (0.05, 0.1), (0.02, 0.13)], 18)
rows = []
for i in range(9):
    t = i / 8
    rows.append((0.40 - 0.10 * t, 1.92 + 0.52 * t))
p.lathe("Lampshade", 0, 0, 0, rows + [(r - 0.012, h) for r, h in rows[::-1]] + [rows[0]], 48)
for r, h in ((0.402, 1.92), (0.302, 2.44)):
    p.tube(HEM, [(r * math.sin(2 * pi * i / 28), h, r * math.cos(2 * pi * i / 28)) for i in range(28)], 0.011, 8, None, 2, True)
props.append(p.finish())

# ------------------------------------------------------------- coffee corner
p = Prop("CoffeeBar")
W, D, H = 1.62, 0.62, 1.0
p.box(ASH, 0, H - 0.03, 0, W + 0.05, 0.06, D + 0.04, 0.012)
p.box(OAK, 0, 0.55, -0.01, W, 0.82, D - 0.05, 0.012)
for s in (-1, 1):
    # Tambour doors: rounded slats with a shadow line between them.
    p.box("Cabinet gap", s * 0.395, 0.55, D / 2 - 0.045, 0.76, 0.74, 0.03, 0)
    for i in range(16):
        x = s * 0.395 + (i - 7.5) * 0.0475
        p.box(OAK, x, 0.55, D / 2 - 0.024, 0.040, 0.74, 0.034, 0.012)
    p.tube(BRASS, [(s * 0.055, 0.43, D / 2 + 0.03), (s * 0.055, 0.67, D / 2 + 0.03)], 0.011)
    for z in (-1, 1):
        p.lathe("Black steel", s * (W / 2 - 0.12), 0, z * (D / 2 - 0.12), [(0.02, 0), (0.03, 0.15)], 14)
# Espresso machine with a group head, portafilter and drip tray.
at = frame(-0.30, H, -0.02)
p.box("Steel", 0, 0.045, 0.02, 0.60, 0.07, 0.46, 0.018, at)
p.box("Graphite", 0, 0.086, 0.09, 0.50, 0.016, 0.27, 0.004, at)
for i in range(9):
    p.box("Steel", (i - 4) * 0.054, 0.096, 0.09, 0.012, 0.01, 0.26, 0.003, at)
p.box("Glaze", 0, 0.25, -0.13, 0.60, 0.36, 0.19, 0.03, at)
p.box("Glaze", 0, 0.45, 0.0, 0.62, 0.17, 0.44, 0.035, at)
p.box("Steel", 0, 0.545, 0.0, 0.58, 0.022, 0.40, 0.008, at)
p.lathe("Steel", 0, 0.315, 0.09, [(0.055, 0), (0.062, 0.02), (0.062, 0.07)], 24, at)
p.lathe("Steel", 0, 0.275, 0.09, [(0.03, 0), (0.05, 0.012), (0.05, 0.045)], 24, at)
p.tube(WALNUT, [(0, 0.30, 0.13), (0, 0.29, 0.31)], 0.018, 12, at)
p.tube("Steel", [(0.23, 0.38, 0.14), (0.25, 0.28, 0.2), (0.25, 0.13, 0.22)], 0.009, 8, at)
p.lathe("Ceramic", 0, 0, 0, [(0.0, 0), (0.048, 0), (0.048, 0.012), (0.04, 0.018), (0, 0.018)], 24, at @ frame(-0.19, 0.455, 0.215, pi / 2))
for i in (0, 1):
    p.lathe("Steel", 0, 0, 0, [(0.022, 0), (0.02, 0.026), (0, 0.026)], 16, at @ frame(0.10 + i * 0.1, 0.455, 0.215, pi / 2))
p.lathe("Ceramic", 0, 0.105, 0.09, [(0.026, 0), (0.044, 0.03), (0.048, 0.075), (0.042, 0.075), (0.036, 0.03), (0, 0.02)], 20, at)
for i in range(4):
    p.lathe("Ceramic", -0.21 + i * 0.13, 0.557, -0.04, [(0.032, 0), (0.05, 0.03), (0.053, 0.085), (0.047, 0.085), (0.04, 0.03), (0, 0.02)], 18, at)
# Grinder with a hopper of beans.
at = frame(0.27, H, -0.05)
p.box("Graphite", 0, 0.02, 0.03, 0.18, 0.04, 0.27, 0.014, at)
p.box("Graphite", 0, 0.20, -0.03, 0.155, 0.36, 0.17, 0.03, at)
p.lathe("Beans", 0, 0.385, -0.02, [(0.045, 0), (0.088, 0.10), (0, 0.112)], 24, at)
p.lathe("Smoked glass", 0, 0.38, -0.02, [(0.05, 0), (0.10, 0.12), (0.10, 0.20), (0.092, 0.20), (0.092, 0.115)], 24, at)
p.lathe("Graphite", 0, 0.58, -0.02, [(0.104, 0), (0.104, 0.02), (0.02, 0.03), (0.018, 0.055), (0, 0.055)], 24, at)
p.tube("Steel", [(0, 0.24, 0.05), (0, 0.22, 0.12)], 0.022, 12, at)
# Canister, mugs and a folded towel.
p.lathe("Ceramic", 0.55, H, -0.08, [(0.09, 0), (0.098, 0.02), (0.098, 0.22), (0, 0.22)], 28)
p.lathe(WALNUT, 0.55, H + 0.22, -0.08, [(0.102, 0), (0.102, 0.028), (0.02, 0.034), (0.024, 0.062), (0, 0.066)], 28)
for x, z, c in ((0.46, 0.15, "Glaze"), (0.64, 0.13, "Print clay")):
    p.lathe(c, x, H, z, [(0.045, 0), (0.06, 0.02), (0.062, 0.125), (0.055, 0.125), (0.05, 0.03), (0, 0.025)], 24)
    p.tube(c, [(x + 0.056, H + 0.10, z), (x + 0.108, H + 0.085, z), (x + 0.1, H + 0.04, z), (x + 0.054, H + 0.03, z)], 0.010, 8)
# Wall shelf with a row of cups on hooks.
p.box(ASH, 0, 2.18, -0.17, 1.42, 0.06, 0.28, 0.012)
for s in (-1, 1):
    p.tube(BRASS, [(s * 0.55, 2.15, -0.07), (s * 0.55, 2.02, -0.18), (s * 0.55, 1.94, -0.295)], 0.012)
for i in range(4):
    x, c = -0.36 + i * 0.24, ("Ceramic", "Glaze", "Print clay", "Ceramic")[i]
    p.tube(BRASS, [(x, 2.15, -0.10), (x, 2.10, -0.10), (x, 2.075, -0.085), (x, 2.09, -0.065)], 0.006, 6)
    p.lathe(c, x, 1.915, -0.10, [(0.04, 0), (0.057, 0.02), (0.06, 0.12), (0.053, 0.12), (0.047, 0.03), (0, 0.025)], 22)
    p.tube(c, [(x, 2.02, -0.045), (x, 2.075, -0.03), (x, 2.075, -0.075), (x, 2.035, -0.09)], 0.009, 6)
for i, (x, h, c) in enumerate(((-0.52, 0.22, "Ceramic"), (-0.30, 0.17, "Glaze"), (0.46, 0.24, "Print sand"))):
    p.lathe(c, x, 2.21, -0.17, [(0.07, 0), (0.078, 0.015), (0.078, h), (0, h)], 24)
    p.lathe(WALNUT, x, 2.21 + h, -0.17, [(0.08, 0), (0.08, 0.024), (0, 0.03)], 24)
props.append(p.finish())

# ---------------------------------------------------------------------- desk
p = Prop("DeskSet")
p.box(ASH, 0, 1.105, 0, 3.53, 0.09, 1.36, 0.022, None, 3)
p.box("Black steel", 0, 1.03, -0.05, 2.9, 0.06, 0.09, 0.008)
for s in (-1, 1):
    x = s * 1.46
    for z in (-0.52, 0.52):
        p.box("Black steel", x, 0.53, z, 0.075, 1.04, 0.075, 0.012)
    p.box("Black steel", x, 1.03, 0, 0.075, 0.06, 1.10, 0.01)
    p.box("Black steel", x, 0.04, 0, 0.075, 0.06, 1.10, 0.01)
# Drawer pedestal on castors.
p.box("Cabinet", 1.02, 0.50, -0.05, 0.62, 0.86, 0.98, 0.018)
for i, h in enumerate((0.20, 0.20, 0.38)):
    y = 0.80 - i * 0.215 - (0.085 if i == 2 else 0)
    p.box("Cabinet gap", 1.02, y, 0.441, 0.585, h + 0.012, 0.012, 0)
    p.box("Cabinet", 1.02, y, 0.455, 0.575, h, 0.028, 0.009)
    p.tube(BRASS, [(0.93, y + h * 0.18, 0.475), (0.93, y + h * 0.18, 0.505), (1.11, y + h * 0.18, 0.505), (1.11, y + h * 0.18, 0.475)], 0.009, 8, None, 3)
# Slim displays. The glass planes stay in room.ts, where the camera docks.
for s in (-1, 1):
    at = frame(s * 0.714, 1.156, -0.253, 0, -s * 0.19)
    p.box("Graphite", 0, 0.768, 0.034, 1.352, 0.868, 0.042, 0.014, at, 3)
    p.box("Graphite", 0, 0.75, -0.012, 0.9, 0.52, 0.06, 0.028, at, 3)
    p.box("Steel", 0, 0.335, -0.042, 0.10, 0.66, 0.026, 0.01, at)
    p.box("Steel", 0, 0.004, 0.0, 0.44, 0.02, 0.29, 0.009, at, 3)
p.box("Desk mat", 0, 1.156, 0.33, 1.95, 0.012, 0.60, 0.005)
p.box("Leather", 0, 1.163, 0.33, 1.90, 0.006, 0.55, 0.002)
# Keyboard with staggered, dished caps.
at = frame(-0.08, 1.166, 0.34, 0.055)
p.box("Graphite", 0, 0.03, 0, 1.14, 0.05, 0.42, 0.018, at, 3)
layout = [[1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]
unit = 1.08 / 15
for j, row in enumerate(layout):
    x = -0.54
    for i, w in enumerate(row):
        cx, w = x + w * unit / 2, w * unit
        x += w
        accent = (j, i) in ((0, 0), (2, 12), (4, 3))
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            top = v.co.y > 0
            v.co = (v.co.x * (w - (0.022 if top else 0.007)), v.co.y * 0.036, v.co.z * (0.052 if top else 0.066) - (0.004 if top else 0))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.004, segments=1, affect="EDGES")
        p.solid("Keycap accent" if accent else "Keycap", bm, at @ frame(cx, 0.072, (j - 2) * 0.0745))
# Sculpted mouse with a wheel and split buttons.
at = frame(0.74, 1.166, 0.36, 0, -0.08)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1)
for v in bm.verts:
    x, y, z = v.co
    x, z = math.copysign(abs(x) ** 0.8, x), math.copysign(abs(z) ** 0.85, z)
    v.co = (x * 0.085 * (1 - 0.08 * math.cos(z * 3)), max(0, y * 0.07 * (1 + 0.18 * z)) if y > -0.1 else 0, z * 0.135)
p.solid("Keycap", bm, at)
p.lathe("Glaze", -1.18, 1.15, 0.36, [(0.075, 0), (0.098, 0.02), (0.102, 0.22), (0.092, 0.225), (0.086, 0.04), (0, 0.035)], 32)
p.lathe("Coffee", -1.18, 1.15, 0.36, [(0, 0.19), (0.09, 0.19)], 28)
p.tube("Glaze", [(-1.275, 1.33, 0.37), (-1.36, 1.315, 0.375), (-1.355, 1.225, 0.375), (-1.27, 1.195, 0.37)], 0.015, 10)
# Notebook, pen and phone.
at = frame(1.17, 1.152, 0.40, 0, 0.16)
p.box("Print teal", 0, 0.013, 0, 0.30, 0.026, 0.40, 0.006, at)
p.box("Paper", 0.004, 0.014, 0, 0.292, 0.018, 0.388, 0, at)
p.box("Print clay", 0.105, 0.0265, 0, 0.014, 0.003, 0.40, 0, at)
p.tube(BRASS, [(-0.09, 0.036, 0.13), (0.03, 0.036, -0.12)], 0.009, 8, at)
props.append(p.finish())

# --------------------------------- cabinets either side of the fireplace
DOOR = 0.455


def cabinet(name, doors):
    """Low storage with its origin at the left end, against the wall."""
    w = doors * DOOR + 0.02
    p = Prop(name)
    p.box("Cabinet gap", w / 2, 0.06, -0.03, w - 0.1, 0.12, 0.56, 0)
    p.box("Cabinet", w / 2, 0.51, -0.01, w, 0.80, 0.66, 0.012)
    p.box(ASH, w / 2, 0.965, 0.01, w + 0.02, 0.075, 0.74, 0.018, None, 3)
    for i in range(doors):
        x = 0.01 + (i + 0.5) * DOOR
        p.box("Cabinet gap", x, 0.51, 0.318, DOOR, 0.785, 0.01, 0)
        p.box("Cabinet", x, 0.51, 0.332, DOOR - 0.018, 0.765, 0.026, 0.006)
        # A slim vertical pull beside each pair's meeting edge.
        k = x + (DOOR / 2 - 0.055) * (1 if i % 2 == 0 else -1)
        p.tube(BRASS, [(k, 0.56, 0.345), (k, 0.56, 0.372), (k, 0.80, 0.372), (k, 0.80, 0.345)], 0.008, 8, None, 3)
    return p.finish()


props += [cabinet("CabinetL", 2), cabinet("CabinetR", 4)]

# ---------------------------------------------------------------- fireplace
# Fluted stone around a black steel firebox. The mantel lines up with the cabinets.
p = Prop("Fireplace")
FW, OPEN, LOW, HIGH, FRONT = 2.06, 1.30, 0.17, 0.77, 0.50
side = (FW - OPEN) / 2
for s in (-1, 1):
    x = s * (OPEN + side) / 2
    p.box("Travertine", x, 0.465, 0.09, side, 0.93, 0.78, 0.008)
    for i in range(6):
        p.lathe("Travertine", x + (i - 2.5) * side / 6.2, 0.05, FRONT - 0.022, [(0.028, 0), (0.028, 0.88)], 14)
p.box("Travertine", 0, (HIGH + 0.93) / 2, 0.09, OPEN, 0.93 - HIGH, 0.78, 0.004)
p.box("Travertine", 0, LOW / 2, 0.09, OPEN, LOW, 0.78, 0.004)
p.box(ASH, 0, 0.965, 0.10, FW + 0.06, 0.075, 0.92, 0.018, None, 3)
# Firebox lining: staggered dark brick on three sides.
p.box("Soot", 0, (LOW + HIGH) / 2, -0.27, OPEN, HIGH - LOW, 0.04, 0)
for row in range(5):
    y = LOW + 0.06 + row * 0.12
    for i in range(6):
        a, b = [max(-OPEN / 2, min(OPEN / 2, -OPEN / 2 + (i - 0.5 * (row % 2)) * 0.26 + e)) for e in (0.006, 0.254)]
        if b - a > 0.03:
            p.box("Slate", (a + b) / 2, y, -0.244, b - a, 0.106, 0.02, 0.004)
for s in (-1, 1):
    p.box("Soot", s * (OPEN / 2 - 0.012), (LOW + HIGH) / 2, 0.09, 0.024, HIGH - LOW, 0.74, 0)
    p.box("Black steel", s * (OPEN / 2 - 0.005), (LOW + HIGH) / 2, FRONT - 0.015, 0.035, HIGH - LOW + 0.035, 0.05, 0.005)
p.box("Soot", 0, HIGH - 0.012, 0.09, OPEN, 0.024, 0.74, 0)
p.box("Soot", 0, LOW + 0.008, 0.09, OPEN, 0.016, 0.74, 0)
for y in (LOW, HIGH):
    p.box("Black steel", 0, y, FRONT - 0.015, OPEN + 0.02, 0.035, 0.05, 0.005)
# Grate.
for i in range(7):
    p.tube("Black steel", [((i - 3) * 0.12, LOW + 0.10, -0.12), ((i - 3) * 0.12, LOW + 0.075, 0.12), ((i - 3) * 0.12, LOW + 0.14, 0.30)], 0.011, 8)
for z in (-0.08, 0.20):
    p.tube("Black steel", [(-0.42, LOW + 0.07, z), (0.42, LOW + 0.07, z)], 0.013, 8)
    for s in (-1, 1):
        p.tube("Black steel", [(s * 0.40, LOW + 0.07, z), (s * 0.42, LOW, z)], 0.013, 8)
p.box("Slate", 0, 0.025, 0.70, FW + 0.06, 0.05, 0.42, 0.008)
props.append(p.finish())


def log(p, at, r=0.062, long=0.56, bend=0.0):
    points, faces, seg, rows = [], [], 14, 9
    phase = rng.uniform(0, 6)
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(seg):
            a = 2 * pi * j / seg
            k = r * (1 + 0.07 * math.sin(a * 3 + phase) + 0.045 * math.sin(a * 7 + t * 5 + phase) + 0.05 * math.sin(t * 8 + phase))
            points.append(((t - 0.5) * long, k * math.cos(a) + bend * math.sin(pi * t), k * math.sin(a)))
    for i in range(rows - 1):
        for j in range(seg):
            k = (j + 1) % seg
            faces.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    p.add("Bark", points, faces, at)
    for s in (-1, 1):
        p.lathe("Cut wood", 0, 0, 0, [(0, 0), (r * 0.93, 0), (r * 0.90, 0.006), (0, 0.006)], 16, at @ frame(s * (long / 2 - 0.002), 0, 0, 0, 0, -s * pi / 2))
        p.lathe("Bark", 0, 0.006, 0, [(r * 0.45, 0), (r * 0.52, 0.001)], 16, at @ frame(s * (long / 2 - 0.002), 0, 0, 0, 0, -s * pi / 2))


p = Prop("Log")
log(p, frame(), bend=0.01)
props.append(p.finish())

# Firewood stands on end-grain towards the room, in a black steel hoop.
p = Prop("LogRack")
for z in (-0.14, 0.14):
    p.tube("Black steel", [(-0.27, 0.03, z), (-0.27, 0.62, z), (0.27, 0.62, z), (0.27, 0.03, z)], 0.013, 8, None, 1, True)
for x in (-0.27, 0.27):
    for y in (0.05, 0.62):
        p.tube("Black steel", [(x, y, -0.14), (x, y, 0.14)], 0.012, 8)
for row in range(4):
    for i in range(4 - row % 2):
        r = 0.060 + 0.004 * float(rng.uniform(-1, 1))
        log(p, frame((i - (3 - row % 2) / 2) * 0.126, 0.115 + row * 0.110, 0, 0, pi / 2, 0) @ frame(float(rng.uniform(-0.015, 0.015)), 0, 0, float(rng.uniform(0, 6))), r, 0.42)
props.append(p.finish())

# ------------------------------------------------- things to use by the fire
# A long-stemmed pipe. The origin is the grip and the mouthpiece points to -z.
p = Prop("Pipe")
p.lathe("Briar", 0, -0.035, 0.05, [(0, 0), (0.022, 0.002), (0.036, 0.02), (0.040, 0.05), (0.037, 0.085), (0.029, 0.087), (0.027, 0.06), (0, 0.055)], 24)
p.lathe("Tobacco", 0, 0.032, 0.05, [(0, 0), (0.028, 0)], 20)
p.tube("Briar", [(0, -0.008, 0.03), (0, 0.005, -0.03), (0, 0.022, -0.09)], 0.011, 10)
p.tube(BRASS, [(0, 0.022, -0.088), (0, 0.027, -0.104)], 0.0125, 12)
p.tube("Graphite", [(0, 0.026, -0.10), (0, 0.05, -0.19), (0, 0.062, -0.27)], 0.0075, 10)
props.append(p.finish())

# An open book. Its spine is the origin, with the pages facing up and the top at -z.
p = Prop("OpenBook")
for s in (-1, 1):
    p.sheet("Print teal", lambda u, v, s=s: Vector((s * (0.008 + u * 0.185), -0.012 + 0.012 * u, (v - 0.5) * 0.275)), 6, 1, 0.007)

    def leaf(u, v, s=s):
        return Vector((s * (0.002 + u * 0.172), 0.004 + 0.030 * math.sin(min(1, u * 2.2) * pi / 2) * (1 - 0.45 * u), (v - 0.5) * 0.255))

    p.sheet("Paper", leaf, 14, 1, 0.012)
    for i in range(9):
        z = -0.095 + i * 0.022
        end = 0.92 if i % 4 != 3 else 0.6
        p.sheet("Graphite", lambda u, v, s=s, z=z, end=end: leaf((0.14 + u * (end - 0.14)) if s > 0 else (0.92 - u * (end - 0.14)), 0.5) + Vector((0, 0.0075, z + v * 0.006)), 8, 1, 0)
props.append(p.finish())

# ------------------------------------------------------------------ curtains
for side in (-1, 1):
    p = Prop("CurtainL" if side < 0 else "CurtainR")

    def drape(u, v, side=side):
        # Gathered by a tie one third of the way up, then falling open again.
        y = 1.66 - 3.36 * v
        tie = math.exp(-(((v - 0.66) / 0.17) ** 2))
        width = 0.86 * (1 - 0.60 * tie) - 0.10 * max(0, v - 0.8)
        outer = side * (1.92 + 0.02 * math.sin(v * 5))
        x = outer - side * u * width
        folds = 9 * 2 * pi * u + 0.7 * math.sin(v * 4 + u * 3)
        depth = 0.062 * (1 - 0.35 * tie) * (0.55 + 0.45 * min(1, v * 6))
        z = depth * math.sin(folds) + 0.018 * math.sin(3 * u + 5 * v) + 0.03 * tie
        return Vector((x, y + 0.02 * math.sin(folds * 0.5) * v, z))

    p.sheet("Curtain", drape, 90, 26, 0.012)
    y, x = 1.66 - 3.36 * 0.66, side * (1.92 - 0.17)
    p.tube(BRASS, [(x + 0.20 * math.cos(a), y + 0.02 * math.sin(a * 2), 0.02 + 0.105 * math.sin(a)) for a in np.linspace(0, 2 * pi, 20, endpoint=False)], 0.017, 8, None, 3, True)
    props.append(p.finish())

# ------------------------------------------- one book, scaled for each volume
p = Prop("Book")
spine = []
for i in range(9):
    a = pi * i / 8
    spine.append((-0.5 * math.cos(a), 0.40 + 0.10 * math.sin(a)))
points, faces = [], []
section = [(-0.5, -0.5), *spine, (0.5, -0.5)]
for y in (-0.5, 0.5):
    points += [(x, y, z) for x, z in section]
n = len(section)
faces += [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
inner = [(x * 0.80, z * 0.96 if z < 0.45 else 0.44) for x, z in section]
bm = bmesh.new()
rings = [[bm.verts.new((x, y, z)) for x, z in line] for line, y in ((section, -0.5), (section, 0.5), (inner, 0.5), (inner, -0.5))]
for k in range(4):
    a, b = rings[k], rings[(k + 1) % 4]
    for i in range(n - 1):
        bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
for e in (0, n - 1):
    bm.faces.new([rings[k][e] for k in range(4)])
p.solid("Cover", bm)
p.box("Paper", 0, 0, -0.045, 0.80, 0.955, 0.86, 0)
props.append(p.finish())

# ------------------------------------------------------------------- cat bed
p = Prop("CatBed")


def bolster(u, v):
    a, b = 2 * pi * u, 2 * pi * v
    dip = 1 - 0.10 * math.exp(-((math.sin((a - 0.5) / 2) / 0.3) ** 2))
    crease = 1 + 0.035 * math.sin(a * 13 + math.sin(b) * 1.5) + 0.02 * math.sin(a * 29)
    r = 0.17 * crease
    ring = 1 + r * math.cos(b) / 0.62
    return Vector((0.60 * ring * math.sin(a), 0.155 * dip + 0.165 * dip * crease * math.sin(b), 0.46 * (1 + r * math.cos(b) / 0.46) * math.cos(a)))


bm = bmesh.new()
nu, nv = 120, 20
verts = [[bm.verts.new(bolster(i / nu, j / nv)) for j in range(nv)] for i in range(nu)]
for i in range(nu):
    for j in range(nv):
        bm.faces.new((verts[i][j], verts[(i + 1) % nu][j], verts[(i + 1) % nu][(j + 1) % nv], verts[i][(j + 1) % nv]))
p.solid("Bed bolster", bm)
p.cushion("Bed cushion", 0, 0.165, 0, 1.16, 0.20, 0.90, None, 0.2, 16)
props.append(p.finish())

# ----------------------------------------------------------------------- rug
p = Prop("Rug")
RW, RD = 5.7, 4.1


def pile(u, v):
    x, z = (u - 0.5) * RW, (v - 0.5) * RD
    edge = max(abs(2 * u - 1), abs(2 * v - 1)) ** 10
    return Vector((x, 0.050 + 0.003 * math.sin(x * 7 + z * 3) * edge, z))


p.sheet(LINEN, pile, 40, 30, -0.03)
for s in (-1, 1):
    for inset, w in ((0.20, 0.045), (0.31, 0.018)):
        p.box(HEM, s * (RW / 2 - inset), 0.049, 0, w, 0.008, RD - 2 * inset + w, 0)
        p.box(HEM, 0, 0.049, s * (RD / 2 - inset), RW - 2 * inset - w, 0.008, w, 0)
    for i in range(82):
        z = (i + 0.5) / 82 * RD - RD / 2
        lean, long = rng.normal(0, 0.012), rng.uniform(0.10, 0.135)
        p.tube(LINEN, [(s * RW / 2, 0.026, z), (s * (RW / 2 + long), 0.016, z + lean)], 0.009, 5)
props.append(p.finish())

# ------------------------------------------------------------ framed artwork
p = Prop("Frames")
for x, y, w, h, kind in ((-0.44, 0.10, 0.72, 0.98, 0), (0.42, 0.28, 0.62, 0.62, 1), (0.42, -0.40, 0.62, 0.50, 2)):
    at = frame(x, y, 0)
    for s in (-1, 1):
        p.box(WALNUT, s * (w / 2 - 0.02), 0, 0.03, 0.04, h, 0.06, 0.006, at)
        p.box(WALNUT, 0, s * (h / 2 - 0.02), 0.03, w - 0.08, 0.04, 0.06, 0.006, at)
    p.box("Paper", 0, 0, 0.012, w - 0.07, h - 0.07, 0.016, 0, at)
    a = at @ frame(0, 0, 0.022, pi / 2)
    if kind == 0:
        p.lathe("Print clay", 0.05, 0, -0.16, [(0.15, 0), (0.15, 0.004)], 36, a)
        for i, c in enumerate(("Print sand", "Print teal", "Print clay")):
            p.lathe(c, -0.05 + i * 0.05, 0.004 + i * 0.004, 0.10 + i * 0.085, [(0.25 - 0.02 * i, 0), (0.25 - 0.02 * i, 0.003)], 36, a, 1, 0.42)
    elif kind == 1:
        for i, c in enumerate(("Print teal", "Print sand", "Print clay")):
            p.lathe(c, 0, 0.004 * i, 0, [(0.21 - i * 0.065, 0), (0.21 - i * 0.065, 0.004)], 36, a)
    else:
        for i, c in enumerate(("Print clay", "Print teal", "Print sand", "Print teal")):
            p.box(c, -0.165 + i * 0.11, 0.02 * (i % 2), 0.024, 0.075, 0.20 + 0.04 * i, 0.008, 0, at)
props.append(p.finish())

print("TRIS", {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in props})

if "--no-export" not in argv:
    bpy.ops.object.select_all(action="DESELECT")
    for o in props:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(ROOT / "public" / "interior.glb"),
        export_format="GLB",
        use_selection=True,
        export_texcoords=False,
        export_animations=False,
        export_draco_mesh_compression_enable=True,
    )

# Lay the collection out for browsing and for the contact sheet.
spots = {
    "Lounge": (0, 0), "Ottoman": (0.2, 1.3), "SideTable": (1.2, 0), "FloorLamp": (1.9, -0.4),
    "CoffeeBar": (-2.0, 0), "DeskSet": (-6.3, 0), "CabinetL": (-9.0, -7.0), "Fireplace": (-6.99, -7.0), "CabinetR": (-5.94, -7.0), "Log": (-4.6, -5.6), "LogRack": (-5.55, -6.4),
    "FireTable": (-8.2, -5.3), "Pipe": (-7.4, -5.2), "OpenBook": (-6.8, -5.2), "CurtainL": (1.0, -3), "CurtainR": (-0.8, -3),
    "Book": (3.2, 0.5), "CatBed": (3.3, 2), "Rug": (-1.0, 4.6), "Frames": (3.8, -3),
}
for o in props:
    x, z = spots[o.name]
    o.location = (x, -z, {"CurtainL": 1.8, "CurtainR": 1.8, "Frames": 1.6, "Book": 0.5, "Pipe": 0.5, "OpenBook": 0.5, "Log": 0.1}.get(o.name, 0))
if "--no-export" not in argv:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "assets" / "StudioInterior.blend"), compress=True)

if "--preview" in argv:
    out = Path(argv[argv.index("--preview") + 1])
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.8, 0.75, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 2.6
    sun.rotation_euler = (math.radians(45), 0, math.radians(40))
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type = "ORTHO"
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    views = {"lounge": ((0.9, 0.4, 1.0), 3.9), "coffee": ((-2.0, 0, 1.2), 3.0), "desk": ((-6.3, 0, 1.0), 4.2), "fire": ((-6.7, 6.4, 0.6), 5.4), "wall": ((-1.0, 3, 1.3), 12), "rug": ((1.0, -3.2, 0.3), 8)}
    for name, (focus, scale) in views.items():
        yaw, pitch = math.radians(35), math.radians(25)
        way = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
        cam.location = Vector(focus) + way * 20
        cam.rotation_euler = (pi / 2 - pitch, 0, yaw)
        cam.data.ortho_scale = scale
        scene.render.filepath = str(out / f"{name}.png")
        bpy.ops.render.render(write_still=True)

"""Model the avatar's high-top sneaker and save public/sneaker.glb.

blender --background --factory-startup --python-exit-code 1 --python assets/build_sneaker.py

The shoe is one unit long: s runs from the toe (0) to the heel (1) and h is the
height off the floor. Its colour panels are drawn in that side view, painted
into a texture and raised slightly from the surface. Both feet share one mesh.
Options after "--": --preview <folder>
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ROOT = Path(__file__).resolve().parents[1]
LENGTH, ANKLE = 0.40, 0.79
TOP, W, H = 0.66, 1024, 676
WHITE, BLACK = (0.93, 0.915, 0.89), (0.085, 0.085, 0.095)


def curve(points, x):
    """A smooth monotone reading of (x, value) pairs."""
    xs, ys = np.array(points, float).T
    x = np.clip(x, xs[0], xs[-1])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    slope = np.diff(ys) / np.diff(xs)
    m = np.concatenate([[slope[0]], np.where(slope[1:] * slope[:-1] > 0, 2 * slope[1:] * slope[:-1] / (slope[1:] + slope[:-1] + 1e-12), 0), [slope[-1]]])
    d = xs[i + 1] - xs[i]
    t = (x - xs[i]) / d
    return (2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * d * m[i] + (3 * t**2 - 2 * t**3) * ys[i + 1] + (t**3 - t**2) * d * m[i + 1]


FRONT = [(0.05, 0.012), (0.10, 0.004), (0.14, 0.015), (0.175, 0.055), (0.205, 0.125), (0.235, 0.215), (0.27, 0.305), (0.33, 0.40), (0.41, 0.49), (0.50, 0.555), (0.60, 0.60)]
BACK = [(0.05, 0.985), (0.12, 0.985), (0.22, 0.965), (0.35, 0.935), (0.46, 0.94), (0.60, 0.965)]
PLAN = [(0.0, 0.13), (0.12, 0.165), (0.28, 0.192), (0.45, 0.178), (0.62, 0.155), (0.82, 0.158), (1.0, 0.145)]


def half_width(s, h):
    front, back = curve(FRONT, h), curve(BACK, h)
    lean = curve([(0.05, 1.0), (0.12, 1.02), (0.25, 0.93), (0.38, 0.80), (0.60, 0.83)], h)
    nose = curve([(0.05, 0.22), (0.14, 0.24), (0.27, 0.22), (0.60, 0.17)], h)
    a = 1 - np.clip((s - front) / nose, 0, 1)
    b = 1 - np.clip((back - s) / 0.15, 0, 1)
    return curve(PLAN, s) * lean * np.sqrt(np.clip(1 - a**2.2, 0, 1)) * np.sqrt(np.clip(1 - b**2.2, 0, 1))


# ------------------------------------------------------------ painted panels
def rounded(points, passes=3):
    p = np.array(points, float)
    for _ in range(passes):
        q = np.roll(p, -1, 0)
        p = np.stack([0.8 * p + 0.2 * q, 0.2 * p + 0.8 * q], 1).reshape(-1, 2)
    return p


PANELS = [
    # Toe guard
    [(-0.1, 0.0), (-0.1, 0.165), (0.03, 0.165), (0.12, 0.15), (0.24, 0.128), (0.40, 0.125), (0.42, 0.0)],
    # Lace stay, running down to the sole
    [(0.345, 0.0), (0.35, 0.15), (0.345, 0.205), (0.30, 0.235), (0.22, 0.30), (0.40, 0.70), (0.70, 0.70), (0.685, 0.50), (0.655, 0.37), (0.59, 0.285), (0.515, 0.245), (0.50, 0.18), (0.525, 0.0)],
    # Heel counter
    [(0.80, 0.0), (0.825, 0.16), (0.875, 0.235), (0.93, 0.285), (1.1, 0.30), (1.1, 0.0)],
    # Ankle wrap
    [(0.64, 0.375), (0.78, 0.375), (0.90, 0.345), (1.1, 0.35), (1.1, 0.455), (0.88, 0.47), (0.76, 0.515), (0.64, 0.56)],
    # Side stripe
    [(0.572, 0.275), (0.548, 0.225), (0.553, 0.165), (0.60, 0.135), (0.67, 0.145), (0.80, 0.215), (1.0, 0.335), (1.0, 0.345), (0.80, 0.262), (0.68, 0.212), (0.625, 0.202), (0.592, 0.225)],
]


def cover(poly, s, h):
    inside = np.zeros(s.shape, bool)
    for (x0, y0), (x1, y1) in zip(poly, np.roll(poly, -1, 0)):
        if y0 == y1:
            continue
        crosses = (y0 > h) != (y1 > h)
        inside ^= crosses & (s < (x1 - x0) * (h - y0) / (y1 - y0) + x0)
    return inside


grid_s, grid_h = np.meshgrid((np.arange(W * 2) + 0.5) / (W * 2), (np.arange(H * 2) + 0.5) / (H * 2) * TOP)
mask = np.zeros(grid_s.shape, bool)
for panel in PANELS:
    mask |= cover(rounded(panel), grid_s, grid_h)
mask = mask.reshape(H, 2, W, 2).mean((1, 3))


def blur(a, r):
    k = np.ones(2 * r + 1) / (2 * r + 1)
    for axis in (0, 1, 0, 1):
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, "edge"), k, "valid"), axis, a)
    return a


raised = blur(mask, 3)
# Overlays drop a soft line of shade on the white leather beside them.
shade = 1 - 0.30 * blur(mask, 6) * (1 - mask)
color = np.array(WHITE) * (1 - mask[..., None]) * shade[..., None] + np.array(BLACK) * mask[..., None]
image = bpy.data.images.new("Panels", W, H)
image.pixels.foreach_set(np.concatenate([color, np.ones((H, W, 1))], 2).astype(np.float32).ravel())
image.update()
image.pack()


def height(s, h):
    x = np.clip((np.asarray(s) * W).astype(int), 0, W - 1)
    y = np.clip((np.asarray(h) / TOP * H).astype(int), 0, H - 1)
    return raised[y, x]


# ------------------------------------------------------------ geometry
for item in list(bpy.data.objects):
    bpy.data.objects.remove(item)
bm = bmesh.new()
uv = bm.loops.layers.uv.new("UVMap")


def material(name, color, rough, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*[c**2.2 for c in color], 1)
    shader.inputs["Roughness"].default_value = rough
    if texture:
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = texture
        mat.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
    return mat


MATERIALS = [
    material("Sneaker leather", WHITE, 0.42, image),
    material("Sneaker sole", (0.94, 0.925, 0.90), 0.6),
    material("Sneaker black", BLACK, 0.7),
    material("Sneaker lace", (0.2, 0.2, 0.21), 0.85),
]


def face(verts, slot):
    f = bm.faces.new(verts)
    f.material_index, f.smooth = slot, True
    for loop in f.loops:
        c = loop.vert.co
        loop[uv].uv = (min(0.998, max(0.002, c.x)), min(0.998, max(0.002, c.z / TOP)))


def rings(rows, slot, cap_low=False, cap_high=False):
    made = [[bm.verts.new(p) for p in row] for row in rows]
    n = len(made[0])
    for lo, hi in zip(made, made[1:]):
        for i in range(n):
            j = (i + 1) % n
            face((lo[i], lo[j], hi[j], hi[i]), slot)
    if cap_low:
        face(made[0][::-1], slot)
    if cap_high:
        face(made[-1], slot)


def outline(h, n, grow=0.0, raise_by=0.0):
    front, back = float(curve(FRONT, h)), float(curve(BACK, h))
    t = (1 - np.cos(np.linspace(0, math.pi, n + 1))) / 2
    s = front + (back - front) * t
    w = half_width(s, np.full_like(s, h))
    side = np.stack([s, w], 1)
    loop = np.concatenate([side, side[-2:0:-1] * [1, -1]])
    out = loop - np.roll(loop, 1, 0)
    ahead = np.roll(loop, -1, 0) - loop
    tangent = out / (np.linalg.norm(out, axis=1)[:, None] + 1e-9) + ahead / (np.linalg.norm(ahead, axis=1)[:, None] + 1e-9)
    normal = np.stack([-tangent[:, 1], tangent[:, 0]], 1)
    normal /= np.linalg.norm(normal, axis=1)[:, None] + 1e-9
    lift = grow + raise_by * height(loop[:, 0], np.full(len(loop), h))
    return loop + normal * lift[:, None] if np.ndim(lift) else loop + normal * lift


# Rows bunch up where the toe box and throat lie nearly flat.
levels = np.concatenate([np.linspace(0.07, 0.17, 9)[:-1], np.linspace(0.17, 0.29, 22)[:-1], np.linspace(0.29, 0.575, 22)])
upper = [[(x, y, h) for x, y in outline(h, 64, 0, 0.003)] for h in levels]
rings(upper, 0)
# Padded collar, dropping into a dark lining.
top = 0.575
lip = [(top, 0.002), (top + 0.018, 0.004), (top + 0.028, -0.006), (top + 0.022, -0.020), (top - 0.02, -0.030)]
rings([[(x, y, z) for x, y in outline(top, 40, g)] for z, g in lip], 2, cap_high=True)

# Cup sole with a soft foxing edge over a thin black outsole.
def sole(z, grow):
    loop = outline(0.10, 40, grow)
    spring = 0.022 * np.clip((0.22 - loop[:, 0]) / 0.22, 0, 1) ** 2
    return [(x, y, z + k * (1 if z < 0.05 else 0.5)) for (x, y), k in zip(loop, spring)]


rings([sole(0.0, 0.004), sole(0.004, 0.012), sole(0.018, 0.013)], 2, cap_low=True)
rings([sole(0.018, 0.013), sole(0.022, 0.020), sole(0.05, 0.022), sole(0.080, 0.020), sole(0.090, 0.012), sole(0.088, -0.01)], 1)


def tube(points, r, slot, seg=8, flat=1.0):
    pts = [Vector(p) for p in points]
    line = []
    for i in range(len(pts) - 1):
        a, b, c, d = (pts[max(0, min(len(pts) - 1, i + k))] for k in (-1, 0, 1, 2))
        for step in range(6):
            t = step / 6
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    line.append(pts[-1])
    rows = []
    for i, p in enumerate(line):
        t = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = t.cross(Vector((0.3, 0.05, 1))).normalized()
        up = side.cross(t)
        rows.append([p + side * math.cos(a) * r + up * math.sin(a) * r * flat for a in np.linspace(0, 2 * math.pi, seg, endpoint=False)])
    rings(rows, slot, True, True)


def throat(h, y, off=0.012):
    """A point on the front of the shoe, y to one side of its centre line."""
    s = np.linspace(float(curve(FRONT, h)), float(curve(FRONT, h)) + 0.16, 60)
    w = half_width(s, np.full_like(s, h))
    return Vector((float(np.interp(abs(y), w, s)) - off * 0.75, y, h + off * 0.65))


holes = np.linspace(0.262, 0.485, 6)
for i, h in enumerate(holes):
    span = 0.066 - 0.012 * i / 5
    rise = (holes[min(i + 1, 5)] - h) if i < 5 else 0
    for sign in (-1, 1):
        tube([throat(h + rise * (k + 1) / 2, sign * k * span, 0.010 + 0.006 * (sign > 0) * (1 - abs(k))) for k in (-1, -0.5, 0, 0.5, 1)], 0.0105, 3, flat=0.6)
# Tongue and bow
rings([[(x + float(curve(FRONT, h)) - 0.012 - lean, y * 0.082, h + 0.0) for x, y in [(0.035 * math.sin(a), math.cos(a)) for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)]] for h, lean in ((0.46, -0.03), (0.53, 0.0), (0.60, 0.012), (0.632, 0.018), (0.645, 0.012))], 2, cap_high=True)
knot = throat(0.50, 0, 0.022)
for sign in (-1, 1):
    tube([knot, knot + Vector((-0.02, sign * 0.045, 0.028)), knot + Vector((-0.035, sign * 0.088, 0.010)), knot + Vector((-0.026, sign * 0.060, -0.018)), knot], 0.0085, 3)
    end = knot + Vector((-0.055, sign * 0.050, -0.115))
    tube([knot, knot + Vector((-0.03, sign * 0.022, -0.02)), knot + Vector((-0.048, sign * 0.040, -0.070)), end], 0.0080, 3)
    tube([end, end + Vector((-0.004, sign * 0.004, -0.028))], 0.0095, 1)

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# Toe toward -Y in Blender, which is the game's +Z, with the ankle at the origin.
bm.transform(Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Scale(LENGTH, 4) @ Matrix.Translation((-ANKLE, 0, 0)))
mesh = bpy.data.meshes.new("Sneaker")
bm.to_mesh(mesh)
bm.free()
for mat in MATERIALS:
    mesh.materials.append(mat)
shoe = bpy.data.objects.new("Sneaker", mesh)
bpy.context.collection.objects.link(shoe)
print("TRIS", sum(len(f.vertices) - 2 for f in mesh.polygons), [round(v, 3) for v in shoe.dimensions])
bpy.ops.object.select_all(action="DESELECT")
shoe.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / "public" / "sneaker.glb"),
    export_format="GLB",
    use_selection=True,
    export_animations=False,
    export_image_format="WEBP",
    export_draco_mesh_compression_enable=True,
)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "assets" / "StudioSneaker.blend"), compress=True, copy=True)

if "--preview" in argv:
    pair = shoe.copy()
    pair.location = (0.19, 0.03, 0)
    bpy.context.collection.objects.link(pair)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.82, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 2.4, (0.8, 0, -0.7)
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type, cam.data.ortho_scale = "ORTHO", 0.56
    scene.render.resolution_x, scene.render.resolution_y = 720, 480
    for name, (yaw, pitch) in {"side": (-80, 8), "game": (-35, 30), "front": (0, 20), "back": (-140, 20)}.items():
        a, b = math.radians(yaw), math.radians(pitch)
        way = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        cam.location = way * 5 + Vector((0.06, -0.11, 0.11))
        cam.rotation_euler = (math.pi / 2 - b, 0, a)
        scene.render.filepath = str(Path(argv[argv.index("--preview") + 1]) / f"{name}.png")
        bpy.ops.render.render(write_still=True)

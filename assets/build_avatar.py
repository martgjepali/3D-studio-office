"""Turn the generated portrait bust into the game's head.

blender --background --factory-startup --python-exit-code 1 --python assets/build_avatar.py -- "F:/avatar_portfolio.glb"

The bust (5M triangles, 4K maps) lives outside the project. The first run
reduces it, which takes about two minutes. Pass --cache <file.blend> to keep
that step between runs. Saves StudioAvatar.blend and public/avatar.glb.
Output units are decimetres: chin at z=0, crown at z=2.5, facing -Y.
Options: --preview <folder>
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(argv[argv.index("--cache") + 1]) if "--cache" in argv else None
TRIANGLES = 36000
MAP = 1536
CHIN, SCALE, BACK = 0.385, 5.0, 0.10
# Rows are height, centre y, half width and half depth.
NECK = np.array([(0.80, 0.10, 0.36, 0.36), (0.40, 0.10, 0.41, 0.43), (0.0, 0.07, 0.43, 0.44), (-0.75, 0.0, 0.45, 0.46)])


def reduce(obj, target):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new("Reduce", "DECIMATE")
    mod.ratio = min(1, target / len(obj.data.polygons))
    bpy.ops.object.modifier_apply(modifier=mod.name)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def points(mesh):
    v = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


if CACHE and CACHE.exists():
    bpy.ops.wm.open_mainfile(filepath=str(CACHE))
else:
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item)
    bpy.ops.import_scene.gltf(filepath=argv[0])
    reduce(next(o for o in bpy.context.scene.objects if o.type == "MESH"), 600000)
    if CACHE:
        bpy.ops.wm.save_as_mainfile(filepath=str(CACHE))
bust = next(o for o in bpy.context.scene.objects if o.type == "MESH")
mesh = bust.data
mesh.transform(bust.matrix_world)
bust.parent = None
bust.matrix_world.identity()
for item in list(bpy.data.objects):
    if item != bust:
        bpy.data.objects.remove(item)

v = (points(mesh) - [0, 0, CHIN]) * SCALE + [0, BACK, 0]
mesh.vertices.foreach_set("co", v.ravel())
mesh.update()

# Keep the head and the top of the neck. The game's T-shirt replaces the bust's.
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.12), plane_no=(0, 0.10, 1), clear_inner=False)
bmesh.ops.delete(bm, geom=[p for p in bm.verts if p.co.z + 0.10 * p.co.y < 0.119 and p.co.y > -0.50], context="VERTS")
bmesh.ops.delete(bm, geom=[p for p in bm.verts if p.co.z < -0.08], context="VERTS")
bm.verts.ensure_lookup_table()
seen, islands = set(), []
for start in bm.verts:
    if start in seen:
        continue
    seen.add(start)
    stack, island = [start], []
    while stack:
        a = stack.pop()
        island.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen:
                seen.add(b)
                stack.append(b)
    islands.append(island)
# Beard and hair tufts are islands of their own, so drop only scraps of neck.
for island in islands:
    if max(p.co.z for p in island) < 0.3 and min(p.co.y for p in island) > -0.45:
        bmesh.ops.delete(bm, geom=island, context="VERTS")
bm.to_mesh(mesh)
bm.free()
reduce(bust, TRIANGLES)
mesh = bust.data

image = next(i for i in bpy.data.images if "basecolor" in i.name)
image.scale(MAP, MAP)
pixels = np.empty(MAP * MAP * 4, np.float32)
image.pixels.foreach_get(pixels)
pixels = pixels.reshape(MAP, MAP, 4)
# Spread each painted island past its edge, or the seams sparkle at small sizes.
mesh.calc_loop_triangles()
corners = np.empty(len(mesh.loop_triangles) * 3, np.int64)
mesh.loop_triangles.foreach_get("loops", corners)
uvs = np.empty(len(mesh.loops) * 2)
mesh.uv_layers.active.data.foreach_get("uv", uvs)
flat = uvs.reshape(-1, 2)[corners].reshape(-1, 3, 2) * MAP - 0.5
filled = np.zeros((MAP, MAP), bool)
for a, b, c in flat:
    x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0)
    x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), MAP - 1)
    area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    # Triangles stretched across islands by the reduction would mark the gaps as paint.
    if abs(area) < 1e-9 or max(x1 - x0, y1 - y0) > 30:
        continue
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    p = ((b[0] - gx) * (c[1] - gy) - (b[1] - gy) * (c[0] - gx)) / area
    q = ((c[0] - gx) * (a[1] - gy) - (c[1] - gy) * (a[0] - gx)) / area
    filled[y0 : y1 + 1, x0 : x1 + 1] |= (p >= 0) & (q >= 0) & (p + q <= 1)
# The outermost texels already mix with the background, so repaint those too.
core = filled.copy()
for axis in (0, 1):
    core &= np.roll(filled, 1, axis) & np.roll(filled, -1, axis)
filled = core
for _ in range(10):
    total, count = np.zeros((MAP, MAP, 3)), np.zeros((MAP, MAP, 1))
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
        near = np.roll(filled, step, axis)[..., None]
        total += np.roll(pixels[..., :3], step, axis) * near
        count += near
    grow = ~filled & (count[..., 0] > 0)
    pixels[grow, :3] = (total / np.maximum(count, 1))[grow]
    filled |= grow

# A slim neck carries on into the collar. Draw the bust's thick one in to meet it.
v = points(mesh)
cy, rx, ry = (np.interp(v[:, 2], NECK[::-1, 0], NECK[::-1, k]) for k in (1, 2, 3))
reach = np.hypot(v[:, 0] / rx, (v[:, 1] - cy) / ry) + 1e-6
pull = smooth(0.74, 0.34, v[:, 2]) * smooth(-0.55, -0.25, v[:, 1]) * (reach > 1)
v[:, 0] += v[:, 0] * (1.015 / reach - 1) * pull
v[:, 1] += (v[:, 1] - cy) * (1.015 / reach - 1) * pull
mesh.vertices.foreach_set("co", v.ravel())
mesh.update()

bm = bmesh.new()
bm.from_mesh(mesh)
uv = bm.loops.layers.uv.active


def tint(loop):
    x, y = loop[uv].uv
    return pixels[min(MAP - 1, max(0, int(y * MAP))), min(MAP - 1, max(0, int(x * MAP))), :3]


rim = [p.link_loops[0] for p in bm.verts if p.is_boundary and p.co.y > -0.30 and p.co.z < 0.3]
shades = np.array([tint(loop) for loop in rim])
middle = np.median(shades, 0)
tone = rim[int(np.argmin(((shades - middle) ** 2).sum(1)))][uv].uv.copy()
print("SKIN", "#" + "".join(f"{int(c * 255):02x}" for c in middle), len(rim))
rings = []
for z, y, w, d in NECK:
    rings.append([bm.verts.new((w * math.sin(i * math.pi / 16), y + d * math.cos(i * math.pi / 16), z)) for i in range(32)])
for lo, hi in zip(rings[1:], rings):
    for i in range(32):
        j = (i + 1) % 32
        for loop in bm.faces.new((lo[j], lo[i], hi[i], hi[j])).loops:
            loop[uv].uv = tone
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(mesh)
bm.free()
mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
if mesh.has_custom_normals:
    bpy.context.view_layer.objects.active = bust
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
bust.name = mesh.name = "Face"

# Colour only: the painted light carries the relief at this size.
image.pixels.foreach_set(pixels.ravel())
image.update()
image.pack()
mat = bpy.data.materials.new("Portrait")
mat.use_nodes = True
shader = mat.node_tree.nodes["Principled BSDF"]
shader.inputs["Roughness"].default_value = 0.72
shader.inputs["Specular IOR Level"].default_value = 0.2
texture = mat.node_tree.nodes.new("ShaderNodeTexImage")
texture.image = image
mat.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
mesh.materials.clear()
mesh.materials.append(mat)
for old in [m for m in bpy.data.materials if m != mat]:
    bpy.data.materials.remove(old)
for old in [i for i in bpy.data.images if i != image]:
    bpy.data.images.remove(old)

root = bpy.data.objects.new("Portrait", None)
bpy.context.collection.objects.link(root)
bust.parent = root
bpy.ops.object.select_all(action="DESELECT")
root.select_set(True)
bust.select_set(True)
v = points(mesh)
print("TRIS", sum(len(f.vertices) - 2 for f in mesh.polygons), "SIZE", v.min(0), v.max(0))
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / "public" / "avatar.glb"),
    export_format="GLB",
    use_selection=True,
    export_animations=False,
    export_image_format="WEBP",
    export_image_quality=84,
    export_draco_mesh_compression_enable=True,
    export_draco_texcoord_quantization=14,
)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "assets" / "StudioAvatar.blend"), compress=True, copy=True)

if "--preview" in argv:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"]
    sky.inputs[0].default_value, sky.inputs[1].default_value = (0.8, 0.82, 0.9, 1), 0.7
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 2, (0.87, 0, 0.66)
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type, cam.data.ortho_scale = "ORTHO", 3.6
    scene.render.resolution_x = scene.render.resolution_y = 560
    for name, (yaw, pitch) in {"front": (0, 0), "side": (-90, 0), "game": (38, 25), "back": (150, 20)}.items():
        a, b = math.radians(yaw), math.radians(pitch)
        way = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        cam.location = way * 9 + Vector((0, 0, 1.0))
        cam.rotation_euler = (math.pi / 2 - b, 0, a)
        scene.render.filepath = str(Path(argv[argv.index("--preview") + 1]) / f"{name}.png")
        bpy.ops.render.render(write_still=True)

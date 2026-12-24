"""Reduce the downloaded gaming chair to the game's desk chair.

blender --background --factory-startup --python-exit-code 1 --python assets/build_chair.py -- "path/to/gaming_chair.glb"

"Gaming chair" by snjvsngh_negi, CC BY 4.0, modified here (joined, decimated,
smaller textures). The credit in the Controls panel is part of that licence.
https://sketchfab.com/3d-models/gaming-chair-601afdea98f14c488ee0be0ffb4b92dd
Options after the path: --preview <folder>
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
ROOT = Path(__file__).resolve().parents[1]
HEIGHT = 1.66

for item in list(bpy.data.objects):
    bpy.data.objects.remove(item)
bpy.ops.import_scene.gltf(filepath=argv[0])
parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in parts:
    bpy.context.view_layer.objects.active = o
    world = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = world
    count = len(o.data.polygons)
    if count > 800:
        # Casters are tiny on screen, the backrest is not.
        keep = 0.12 if o.name.startswith("wheel") else 0.55
        mod = o.modifiers.new("Reduce", "DECIMATE")
        mod.ratio = keep
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
chair = bpy.context.view_layer.objects.active
chair.name = chair.data.name = "DeskChair"
mesh = chair.data
mesh.transform(chair.matrix_world)
chair.matrix_world = Matrix.Identity(4)
for o in list(bpy.data.objects):
    if o != chair:
        bpy.data.objects.remove(o)

# Stand it on the floor with the gas column over the origin.
low = min(v.co.z for v in mesh.vertices)
high = max(v.co.z for v in mesh.vertices)
scale = HEIGHT / (high - low)
mesh.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((0.479, -0.796, -low)))
for image in bpy.data.images:
    if image.size[0] > 1024:
        size = 1024 if image.colorspace_settings.name == "sRGB" else 512
        image.scale(size, size)
        image.pack()
print("TRIS", sum(len(f.vertices) - 2 for f in mesh.polygons), [round(v, 3) for v in chair.dimensions])

chair.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / "public" / "chair.glb"),
    export_format="GLB",
    use_selection=True,
    export_animations=False,
    export_image_format="WEBP",
    export_image_quality=80,
    export_draco_mesh_compression_enable=True,
)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "assets" / "StudioChair.blend"), compress=True, copy=True)

if "--preview" in argv:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.8, 1)
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 2, (0.8, 0, 0.6)
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type, cam.data.ortho_scale = "ORTHO", 2.0
    scene.render.resolution_x = scene.render.resolution_y = 640
    a, b = math.radians(35), math.radians(25)
    way = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
    cam.location, cam.rotation_euler = way * 6 + Vector((0, 0, 0.8)), (math.pi / 2 - b, 0, a)
    scene.render.filepath = str(Path(argv[argv.index("--preview") + 1]) / "small.png")
    bpy.ops.render.render(write_still=True)

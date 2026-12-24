"""Run in Blender with StudioProps.blend open, or use the command in README.md."""
from pathlib import Path
import sys

import bpy

output = Path(bpy.data.filepath).resolve().parents[1] / "public" / "studio.glb"
if "--" in sys.argv:
    output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()

props = [bpy.data.objects[name] for name in ("Botanical", "Maple")]
transforms = [prop.matrix_world.copy() for prop in props]
selection = list(bpy.context.selected_objects)

try:
    bpy.ops.object.select_all(action="DESELECT")
    for prop in props:
        # The app positions each part relative to its moving parent.
        prop.select_set(True)
        prop.location = (0, 0, 0)
        prop.rotation_euler = (0, 0, 0)
        prop.scale = (1, 1, 1)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        use_selection=True,
        export_texcoords=False,
        export_animations=False,
        export_draco_mesh_compression_enable=True,
    )
finally:
    bpy.ops.object.select_all(action="DESELECT")
    for prop, transform in zip(props, transforms):
        prop.matrix_world = transform
    for obj in selection:
        obj.select_set(True)
    bpy.context.view_layer.update()

# Studio models

Open **Studio.blend** in Blender 4.3 or later for the assembled scene with Mart, the cat, furniture, an orthographic camera and Cycles lighting. This is a snapshot for editing and rendering. The game adds animation, weather, collectibles and interactive lighting at runtime.

**StudioProps.blend** contains the five models loaded by the game. Edit the meshes in Edit Mode to preserve their origins. Keep the object names Chair, Quiff, TaskLight, Botanical and Maple. The three Maple materials change color with the seasons.

From the project root, export the browser asset with Blender on your PATH.

```sh
blender --background assets/StudioProps.blend --python-exit-code 1 --python assets/export_props.py
```

The script writes `public/studio.glb`. Reload the game to pick up changes. Placement, room structure and character joints live in `app/room.ts` and `app/actors.ts`. Changes to the assembled Blender snapshot do not automatically propagate to the game.

# Studio models

Open **Studio.blend** in Blender 4.3 or later for the assembled scene with Mart, the cat, furniture, an orthographic camera and Cycles lighting. This is a snapshot for editing and rendering. The game adds animation, weather, collectibles and interactive lighting at runtime.

It predates the wider room and the current avatar.

**StudioProps.blend** holds the plant and tree. Edit the meshes in Edit Mode to preserve their origins. Keep the object names Botanical and Maple. Chair, Quiff and TaskLight remain in the file but are no longer exported. The three Maple materials change color with the seasons.

From the project root, export the browser asset with Blender on your PATH.

```sh
blender --background assets/StudioProps.blend --python-exit-code 1 --python assets/export_props.py
```

The script writes `public/studio.glb`.

**StudioInterior.blend** holds the lounge chair, desk set, coffee bar, fireplace, cabinets, curtains, firewood, pipe, book and other furniture. `build_interior.py` models all of it, so change the script and rerun it. It overwrites the .blend and `public/interior.glb`.

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/build_interior.py
```

**StudioAvatar.blend** holds the head. `build_avatar.py` trims the generated bust to a head and neck, reduces it, then writes the .blend and `public/avatar.glb`. The bust itself is not in the project. Pass its path. The first run takes a few minutes, and `--cache bust.blend` makes later runs quick.

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/build_avatar.py -- "path/to/avatar_portfolio.glb"
```

**StudioSneaker.blend** holds the high-top. `build_sneaker.py` models it and paints its panels, then writes the .blend and `public/sneaker.glb`. The T-shirt, shorts and limbs are outlines at the top of `app/actors.ts`.

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/build_sneaker.py
```

**StudioChair.blend** holds the desk chair, reduced from "Gaming chair" by snjvsngh_negi (CC BY 4.0). `build_chair.py` writes it and `public/chair.glb`. Keep the credit in the Controls panel while the chair is in use.

```sh
blender --background --factory-startup --python-exit-code 1 --python assets/build_chair.py -- "path/to/gaming_chair.glb"
```

The five GLB files use Draco compression. The decoder in `public/draco` is copied from the `three` package, so refresh it when upgrading three.

Reload the game to pick up changes. Room size and walking obstacles live in `app/plan.ts`. Placement, room structure and character joints live in `app/room.ts` and `app/actors.ts`. The fire, smoke and the things on the fireside table live in `app/fireside.ts`.

`public/monitor` holds the sample page on the monitor: `dawn.webp`, a mountain landscape generated with Higgsfield (an invented view, not a photograph of a real place), `ridge.webp`, its skyline cut out so the name can stand behind it, and the National Park typeface (SIL Open Font License) from Google Fonts. Changes to the assembled Blender snapshot do not automatically propagate to the game.

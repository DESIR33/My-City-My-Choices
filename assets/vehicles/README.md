# Detailed vehicle assets

These browser assets are derived from the project owner's supplied files:

- `uploads_files_2815692_Mclaren+Senna.blend`
- `uploads_files_2787791_Mercedes+Benz+GLS+580.blend`

The source files referenced unavailable external textures. Their image references,
studio props, cameras, and Blender shaders are omitted. Runtime PBR materials
provide clear-coated paint, tinted glass, chrome, alloy, rubber, carbon, and cabin
surfaces. The model names describe the supplied geometry; provenance remains with
the original supplied assets.

Each asset contains `near`, `mid`, and `far` bodies and four independent wheels.
Near GLS geometry preserves the authored surface normals and original detail;
medium and far geometry are simplified. The Senna is reduced at all three levels.
The conversion preserves wheel centers as extras so geometry compression cannot
move the steering pivots. The cars fit the existing collision footprint. Paint
color, ownership IDs, saved poses, disabled states, lights, and wheel travel stay
under the existing game systems. Police cars retain their existing rig and livery.

The two compressed assets total 2.8 MB. The civilian fleet now retains the supplied
Ford Mustang alongside the Mercedes-Benz GLS and McLaren Senna: 20 Mustangs, 20 SUVs,
and 10 McLarens across the 50 civilian slots. `vehicle-fleet.js` assigns 12 body-paint
options deterministically and separately from the police roster. Every model has
multiple colors, and all three districts contain all three models. The owned coupe is
a Mustang; purchasing or restoring it preserves its offer paint. Police livery is
unchanged. Premium near detail is limited to eight cars within 32 m on desktop, and
medium detail to sixteen within 115 m. Touch devices have four near places and eight
medium places within 62 m, but no near model: loading it crashed phones, so their near
places use medium detail. Remaining cars use the distant model. Geometry is shared
between instances. Limits live in `VEHICLE_DETAIL` (`assets/premium-vehicles.js`).

Every level keeps separate paint, dark glass, tire, hub and lamp materials. The distant
model is dressed at load time (`farLevel`): the authored distant files lost their tires
and wore pale metal as trim. The Mustang has a single level of detail.

A single 128px desktop / 64px mobile cube-map capture supplies real neighborhood
reflections. This is a static capture near the player when the assets finish
loading. It is not ray tracing or a reflection updated for every car. The sky
environment remains available if capture fails. Model-loading failures preserve
the existing shaped cars. If a premium download fails, the available premium
model and existing Ford remain mixed instead of replacing every car with one SUV.
All three brands share the city reflection environment. No additional model
downloads or runtime dependencies are needed for this fleet update.

## Rebuild

Run Blender 3.6.23 with automatic scripts disabled. Source files stay outside the
repository; only the optimized browser artifacts are committed.

```sh
blender --factory-startup --disable-autoexec -b --python tools/prepare-premium-vehicles.py -- /path/to/source-files /tmp/vehicle-build
npx --yes @gltf-transform/cli@4.2.1 meshopt /tmp/vehicle-build/senna-raw.glb /tmp/vehicle-build/senna.glb --level high
npx --yes @gltf-transform/cli@4.2.1 meshopt /tmp/vehicle-build/gls-raw.glb /tmp/vehicle-build/gls.glb --level high
python3 - <<'PY'
import gzip
from pathlib import Path
for model in ('senna', 'gls'):
    data = Path('/tmp/vehicle-build', model + '.glb').read_bytes()
    Path('assets/vehicles', model + '.glb.gz').write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
PY
npm test
```

Meshopt decoding uses the decoder bundled with the existing Three.js version.
Gzip is decoded with `DecompressionStream`, as with the existing Mustang asset.
There are no texture downloads or new runtime packages for these two cars.

## Compact mobile derivatives

`gls-mobile.glb.gz` (313,463 bytes) and `senna-mobile.glb.gz` (824,062 bytes)
contain only the original medium/far bodies and all four wheel rigs. No maximum
detail nodes, source images or texture downloads are included. Runtime uses
standard metallic paint/glass materials and shares geometry across cars. The
mobile fleet uses the available GLS/Senna shapes in the saved civilian slots;
Ford labels/ownership IDs remain stable through the existing visual fallback.
Desktop keeps the original three-model fleet and physical materials.

Rebuild these derivatives using the pinned Three package:

```sh
node tools/prepare-mobile-vehicles.mjs
```

Only active play starts loading; files are fetched/parsed serially, once. One
nearby civilian is upgraded per frame. The driven car uses authored medium detail
and phones never expose a maximum-detail level. Police retain their existing rig.
These changes restore authored shapes without claiming measured device stability.

## Prepared desktop Mustang

`mustang-template.bin.gz` is generated with `node tools/prepare-mustang.mjs` from the existing owner-supplied `assets/maple-mustang.obj.gz` and `assets/MapleStreetMustang.mtl`. It preserves the exact existing prepared body (including welded normals/material groups), wheel centers and fourteen projected rear panels. The version-1 packed file has a little-endian JSON-header length, a UTF-8 header padded to four bytes, and aligned Float32/Uint16/Uint32 geometry arrays. The header stores attribute descriptors, material names/groups, bounds and wheel centers. Runtime reads shared buffer views; no OBJ parse, welding or rear-panel projection occurs in gameplay. Keep the original sources and run the native source-equivalence regression after regeneration. This desktop-only download does not change the compact mobile pipeline.

## Ready premium models

Run `node tools/prepare-ready-vehicles.mjs` to derive `gls-ready`, `senna-ready`, `gls-mobile-ready` and `senna-mobile-ready` GLBs (all `.glb.gz`) from their original counterparts. Retain the originals. The builder preserves existing compressed mesh buffers, positions, indices, UVs and wheel extras. Desktop Senna gets appended Float32 normals matching the old welded result, mapped to original vertex slots; triangle order remains. Scene extras contain version/model/device metadata and the existing projected reverse/hazard lamp geometries. Runtime requires that preparation metadata and performs neither welding nor lamp raycasts. Both device loaders request these assets serially with a frame opportunity between jobs. A bad/missing file leaves the current fleet available.

The desktop Senna download grows by 337,878 bytes to remove runtime normal preparation. Combined phone overhead is 2,199 bytes; phones retain only medium/far nodes. Native tests compare rendered triangle attributes, wheel transforms, material roles and lamp placement, and prohibit normal generation/raycasting on the runtime path. GPU/device smoothness still needs a playtest.
